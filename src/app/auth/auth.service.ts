import { Injectable, computed, inject, signal } from '@angular/core';
import { brand } from '../shared/brand';
import { Client, ClientAdmin, ClientCompany, TenantStore, adminCompanyIds, canCreateCompany as policyAllowsCompany, daysUntil } from '../platform/tenant.store';
import { PlatformAdminStore } from '../platform/platform-admin.store';
import { WorkspaceService } from '../shared/workspace.service';
import { DEMO_CLIENT_PASSWORD, DEMO_PLATFORM_OWNER, DEMO_SUPER_ADMIN } from './demo-accounts';

/** Each area has its own persisted session so the three portals never authenticate each other. */
export type SessionKind = 'client' | 'platform' | 'superadmin';

export interface Session {
  kind: SessionKind;
  email: string;
  name: string;
  role: string;
  /** Required for tenant Superadmins and workspace users; absent for platform users. */
  clientId?: string;
  signedInAt: string;
}

/** Why a company user can't (or can no longer) use their selected company workspace. */
export type AccessProblem = 'suspended' | 'cancelled' | 'trial-ended' | 'disabled' | 'invited' | 'removed' | 'no-company';

export const accessMessages: Record<AccessProblem | 'signed-out' | 'expired', string> = {
  suspended: `This company’s subscription is suspended. Contact your ${brand.name} account manager.`,
  cancelled: `This company’s subscription is cancelled. Contact your ${brand.name} account manager.`,
  'trial-ended': `This company’s trial has ended. Contact your ${brand.name} account manager to subscribe.`,
  disabled: 'Your account has been disabled. Contact your organisation’s Superadmin.',
  invited: 'Your demo account is awaiting activation. Ask your company administrator to activate it.',
  removed: 'Your account no longer has access to this company.',
  'no-company': 'Your organisation does not have a company workspace yet. Contact your Superadmin.',
  'signed-out': 'You have signed out.',
  expired: 'Your session has ended. Sign in again to continue.',
};

const keys: Record<SessionKind, string> = {
  client: 'hr-xpert.session.client',
  platform: 'hr-xpert.session.platform',
  superadmin: 'hr-xpert.session.superadmin',
};
const MAX_ATTEMPTS = 5;
const LOCK_SECONDS = 60;

function readSession(kind: SessionKind): Session | null {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(keys[kind]) ?? 'null');
    if (!parsed || typeof parsed !== 'object') return null;
    const candidate = parsed as Partial<Session>;
    const needsAccount = kind === 'client' || kind === 'superadmin';
    if (candidate.kind !== kind || typeof candidate.email !== 'string' || !candidate.email.trim()
      || typeof candidate.name !== 'string' || typeof candidate.role !== 'string' || typeof candidate.signedInAt !== 'string'
      || (needsAccount && (typeof candidate.clientId !== 'string' || !candidate.clientId.trim()))) return null;
    return candidate as Session;
  } catch {
    return null;
  }
}

export type SignInResult = { ok: true } | { ok: false; message: string; field?: 'email' | 'password' };

/**
 * Separate sign-ins for the platform operator, tenant Superadmins and company workspace users.
 * This front-end template validates demo credentials locally; production must verify them on the server.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly tenants = inject(TenantStore);
  private readonly platformAdmins = inject(PlatformAdminStore);
  private readonly workspace = inject(WorkspaceService);
  private readonly sessions = signal<Record<SessionKind, Session | null>>({
    client: readSession('client'), platform: readSession('platform'), superadmin: readSession('superadmin'),
  });
  private readonly failures = signal<Record<SessionKind, { count: number; lockedUntil: number }>>({
    client: { count: 0, lockedUntil: 0 }, platform: { count: 0, lockedUntil: 0 }, superadmin: { count: 0, lockedUntil: 0 },
  });

  readonly clientSession = computed(() => this.sessions().client);
  /** Authenticated platform operator. `adminSession` remains as a compatibility alias for platform pages. */
  readonly platformSession = computed<Session | null>(() => {
    const session = this.sessions().platform;
    if (!session) return null;
    if (session.email === DEMO_PLATFORM_OWNER.email) return { ...session, role: 'Platform owner' };
    return this.platformAdmins.find(session.email) ? { ...session, role: 'Platform administrator' } : null;
  });
  readonly adminSession = this.platformSession;
  /** Account-level Superadmin authenticated at /superadmin/login. */
  readonly superAdminSession = computed<Session | null>(() => {
    const session = this.sessions().superadmin;
    if (!session?.clientId) return null;
    const account = this.tenants.client(session.clientId);
    const person = account?.superAdmins.find(admin => admin.email.toLowerCase() === session.email.toLowerCase());
    return person && person.status === 'Active' ? { ...session, name: person.name, role: 'Superadmin' } : null;
  });
  readonly isPlatformOwner = computed(() => this.platformSession()?.email === DEMO_PLATFORM_OWNER.email);
  readonly isTenantSuperAdmin = computed(() => !!this.superAdminSession());

  constructor() {
    const session = this.sessions().client;
    if (session) this.workspace.restrict(this.companyAccess(session));
  }

  /** Checks whether a company user may use their workspace right now. */
  accessProblem(session: Session, companyId?: string): AccessProblem | null {
    const client = this.tenants.client(session.clientId);
    const admin = client?.admins.find(item => item.email.toLowerCase() === session.email.toLowerCase());
    return this.problemFor(client, admin, companyId);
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

  /** Platform Owner and delegated platform staff only; tenant Superadmins can never use this portal. */
  async signInPlatform(email: string, password: string): Promise<SignInResult> {
    const locked = this.locked('platform');
    if (locked) return locked;
    const address = email.trim().toLowerCase();
    const isOwner = address === DEMO_PLATFORM_OWNER.email;
    const admin = isOwner
      ? (password === DEMO_PLATFORM_OWNER.password ? DEMO_PLATFORM_OWNER : undefined)
      : await this.platformAdmins.verify(address, password);
    if (!admin) return this.fail('platform');
    this.succeed('platform', { kind: 'platform', email: admin.email, name: admin.name, role: isOwner ? 'Platform owner' : 'Platform administrator', signedInAt: new Date().toISOString() });
    return { ok: true };
  }

  /** Tenant Superadmin only; the account id is carried in the session and scopes every portal page. */
  signInSuperAdmin(email: string, password: string): SignInResult {
    const locked = this.locked('superadmin');
    if (locked) return locked;
    const address = email.trim().toLowerCase();
    const match = this.tenants.clients().flatMap(client => client.superAdmins.map(admin => ({ client, admin })))
      .find(item => item.admin.email.toLowerCase() === address);
    if (!match || password !== DEMO_SUPER_ADMIN.password || match.admin.status !== 'Active') return this.fail('superadmin');
    this.succeed('superadmin', {
      kind: 'superadmin', email: match.admin.email, name: match.admin.name, role: 'Superadmin', clientId: match.client.id, signedInAt: new Date().toISOString(),
    });
    return { ok: true };
  }

  /** A platform operator may support any company; a tenant Superadmin may manage only its own account. */
  canManageCompany(company: ClientCompany | undefined): boolean {
    if (!company) return false;
    if (this.platformSession()) return true;
    const tenant = this.superAdminSession();
    return !!tenant?.clientId && this.tenants.clientForCompany(company.id)?.id === tenant.clientId;
  }

  canCreateCompany(client: Client | undefined): boolean {
    const session = this.superAdminSession();
    return !!client && !!session?.clientId && session.clientId === client.id && policyAllowsCompany(client);
  }

  companyCreationProblem(client: Client | undefined): string {
    if (!client) return 'Your customer account could not be found.';
    if (!client.companyPolicy.canCreateCompanies) return 'Company creation is disabled for this customer account. Contact the Platform Owner.';
    if (!policyAllowsCompany(client)) return `This customer account has reached its ${client.companyPolicy.maxCompanies}-company limit. Contact the Platform Owner to increase it.`;
    return '';
  }

  /** Adds delegated platform staff. These are distinct from a customer account's Superadmins. */
  async addSuperAdmin(name: string, email: string): Promise<string | undefined> {
    if (!this.isPlatformOwner()) return undefined;
    const address = email.trim().toLowerCase();
    if (address === DEMO_PLATFORM_OWNER.email) return undefined;
    return this.platformAdmins.add(name.trim(), address);
  }

  signOut(kind: SessionKind): void {
    if (kind === 'platform' || kind === 'superadmin') this.workspace.endSupport();
    this.store(kind, null);
  }

  private problemFor(client: Client | undefined, admin: ClientAdmin | undefined, companyId?: string): AccessProblem | null {
    if (!client || !admin) return 'removed';
    if (admin.status === 'Disabled') return 'disabled';
    if (admin.status === 'Invited') return 'invited';
    const accessible = adminCompanyIds(admin);
    const candidates = companyId
      ? client.companies.filter(company => company.id === companyId && (!accessible || accessible.includes(company.id)))
      : client.companies.filter(company => !accessible || accessible.includes(company.id));
    if (!candidates.length) return companyId ? 'removed' : 'no-company';
    const problems = candidates.map(company => this.subscriptionProblem(company));
    if (problems.some(problem => problem === null)) return null;
    return problems.find(problem => problem === 'suspended')
      ?? problems.find(problem => problem === 'cancelled')
      ?? problems.find(problem => problem === 'trial-ended')
      ?? 'no-company';
  }

  private subscriptionProblem(company: ClientCompany): AccessProblem | null {
    const subscription = company.subscription;
    if (subscription.status === 'Suspended') return 'suspended';
    if (subscription.status === 'Cancelled') return 'cancelled';
    if (subscription.status === 'Trial' && daysUntil(subscription.trialEndsOn) < 0) return 'trial-ended';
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
