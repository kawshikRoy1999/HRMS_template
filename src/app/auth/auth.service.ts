import { Injectable, computed, inject, signal } from '@angular/core';
import { brand } from '../shared/brand';
import { Client, ClientAdmin, ClientCompany, TenantStore, adminCompanyIds, daysUntil } from '../platform/tenant.store';
import { PlatformAdminStore } from '../platform/platform-admin.store';
import { WorkspaceService } from '../shared/workspace.service';
import { DEMO_CLIENT_PASSWORD, DEMO_SUPER_ADMIN } from './demo-accounts';

export type SessionKind = 'client' | 'superadmin';

export interface Session {
  kind: SessionKind;
  email: string;
  name: string;
  role: string;
  clientId?: string;
  signedInAt: string;
}

/** Why a company user can't (or can no longer) use their workspace. Used as the login page's `reason`. */
export type AccessProblem = 'suspended' | 'cancelled' | 'trial-ended' | 'disabled' | 'invited' | 'removed';

export const accessMessages: Record<AccessProblem | 'signed-out' | 'expired', string> = {
  'suspended': `Your organisation’s subscription is suspended. Contact your ${brand.name} account manager.`,
  'cancelled': `Your organisation’s subscription has been cancelled. Contact your ${brand.name} account manager.`,
  'trial-ended': `Your organisation’s trial has ended. Contact your ${brand.name} account manager to subscribe.`,
  'disabled': 'Your account has been disabled. Contact your organisation’s client owner.',
  'invited': 'Your account isn’t set up yet. Use the link in your invitation email to set a password.',
  'removed': 'Your account no longer has access to this organisation.',
  'signed-out': 'You have signed out.',
  'expired': 'Your session has ended. Sign in again to continue.',
};

const keys: Record<SessionKind, string> = { client: 'hr-xpert.session.client', superadmin: 'hr-xpert.session.superadmin' };
const MAX_ATTEMPTS = 5;
const LOCK_SECONDS = 60;

function readSession(kind: SessionKind): Session | null {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(keys[kind]) ?? 'null');
    return parsed && typeof parsed === 'object' && (parsed as Session).kind === kind ? parsed as Session : null;
  } catch {
    return null;
  }
}

export type SignInResult = { ok: true } | { ok: false; message: string; field?: 'email' | 'password' };

/**
 * Two separate sign-ins, as in the deployed product: company users sign in to their client's workspace
 * (/login) and the platform operator signs in to the super admin console (/superadmin/login).
 * Front-end demo only: credentials come from demo-accounts.ts; production verifies them on the server.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly tenants = inject(TenantStore);
  private readonly platformAdmins = inject(PlatformAdminStore);
  private readonly workspace = inject(WorkspaceService);
  private readonly sessions = signal<Record<SessionKind, Session | null>>({ client: readSession('client'), superadmin: readSession('superadmin') });
  private readonly failures = signal<Record<SessionKind, { count: number; lockedUntil: number }>>({ client: { count: 0, lockedUntil: 0 }, superadmin: { count: 0, lockedUntil: 0 } });

  readonly clientSession = computed(() => this.sessions().client);
  readonly adminSession = computed(() => {
    const session = this.sessions().superadmin;
    if (!session) return null;
    if (session.email === DEMO_SUPER_ADMIN.email) return { ...session, role: 'Platform owner' };
    return this.platformAdmins.find(session.email) ? { ...session, role: 'Super admin' } : null;
  });
  readonly isPlatformOwner = computed(() => this.adminSession()?.email === DEMO_SUPER_ADMIN.email);

  constructor() {
    const session = this.sessions().client;
    if (session) this.workspace.restrict(this.companyAccess(session));
  }

  /** Checks whether a company user may use their workspace right now. */
  accessProblem(session: Session): AccessProblem | null {
    const client = this.tenants.client(session.clientId);
    const admin = client?.admins.find(item => item.email.toLowerCase() === session.email.toLowerCase());
    return this.problemFor(client, admin);
  }

  /** The companies a company user may open, read fresh so access changes apply on the next page. Null: all. */
  companyAccess(session: Session): string[] | null {
    const client = this.tenants.client(session.clientId);
    const admin = client?.admins.find(item => item.email.toLowerCase() === session.email.toLowerCase());
    return admin ? adminCompanyIds(admin) : null;
  }

  signInClient(email: string, password: string): SignInResult {
    const locked = this.locked('client');
    if (locked) return locked;
    const address = email.trim().toLowerCase();
    const match = this.tenants.clients().flatMap(client => client.admins.map(admin => ({ client, admin })))
      .find(item => item.admin.email.toLowerCase() === address);
    if (!match || password !== DEMO_CLIENT_PASSWORD) return this.fail('client');
    const problem = this.problemFor(match.client, match.admin);
    if (problem) return { ok: false, message: accessMessages[problem] };
    this.succeed('client', { kind: 'client', email: match.admin.email, name: match.admin.name, role: match.admin.role, clientId: match.client.id, signedInAt: new Date().toISOString() });
    this.workspace.signIn(match.client.id, adminCompanyIds(match.admin));
    return { ok: true };
  }

  async signInSuperAdmin(email: string, password: string): Promise<SignInResult> {
    const locked = this.locked('superadmin');
    if (locked) return locked;
    const address = email.trim().toLowerCase();
    const isOwner = address === DEMO_SUPER_ADMIN.email;
    const admin = isOwner
      ? (password === DEMO_SUPER_ADMIN.password ? DEMO_SUPER_ADMIN : undefined)
      : await this.platformAdmins.verify(address, password);
    if (!admin) return this.fail('superadmin');
    this.succeed('superadmin', { kind: 'superadmin', email: admin.email, name: admin.name, role: isOwner ? 'Platform owner' : 'Super admin', signedInAt: new Date().toISOString() });
    return { ok: true };
  }

  canManageCompany(company: ClientCompany): boolean {
    const session = this.adminSession();
    return !!session && (this.isPlatformOwner() || company.onboardedBy === session.email);
  }

  async addSuperAdmin(name: string, email: string): Promise<string | undefined> {
    if (!this.isPlatformOwner()) return undefined;
    const address = email.trim().toLowerCase();
    if (address === DEMO_SUPER_ADMIN.email) return undefined;
    return this.platformAdmins.add(name.trim(), address);
  }

  signOut(kind: SessionKind): void {
    if (kind === 'superadmin') this.workspace.endSupport();
    this.store(kind, null);
  }

  private problemFor(client: Client | undefined, admin: ClientAdmin | undefined): AccessProblem | null {
    const status = admin?.status;
    if (!client || !admin) return 'removed';
    const ids = adminCompanyIds(admin);
    if (ids && !client.companies.some(company => ids.includes(company.id))) return 'removed';
    if (client.status === 'Suspended') return 'suspended';
    if (client.status === 'Cancelled') return 'cancelled';
    if (client.status === 'Trial' && daysUntil(client.trialEndsOn) < 0) return 'trial-ended';
    if (status === 'Disabled') return 'disabled';
    if (status === 'Invited') return 'invited';
    return null;
  }

  private locked(kind: SessionKind): SignInResult | null {
    const seconds = Math.ceil((this.failures()[kind].lockedUntil - Date.now()) / 1000);
    return seconds > 0 ? { ok: false, message: `Too many unsuccessful attempts. Try again in ${seconds} seconds.` } : null;
  }

  private fail(kind: SessionKind): SignInResult {
    const current = this.failures()[kind];
    const count = current.count + 1;
    const lockedUntil = count >= MAX_ATTEMPTS ? Date.now() + LOCK_SECONDS * 1000 : 0;
    this.failures.update(all => ({ ...all, [kind]: { count: lockedUntil ? 0 : count, lockedUntil } }));
    if (lockedUntil) return { ok: false, message: `Too many unsuccessful attempts. Try again in ${LOCK_SECONDS} seconds.` };
    return { ok: false, field: 'password', message: `The email or password is incorrect. ${MAX_ATTEMPTS - count} ${MAX_ATTEMPTS - count === 1 ? 'attempt' : 'attempts'} left before sign-in is paused.` };
  }

  private succeed(kind: SessionKind, session: Session): void {
    this.failures.update(all => ({ ...all, [kind]: { count: 0, lockedUntil: 0 } }));
    this.store(kind, session);
  }

  private store(kind: SessionKind, session: Session | null): void {
    this.sessions.update(all => ({ ...all, [kind]: session }));
    try {
      if (session) localStorage.setItem(keys[kind], JSON.stringify(session)); else localStorage.removeItem(keys[kind]);
    } catch {
      // The session still works for this tab when storage is unavailable.
    }
  }
}
