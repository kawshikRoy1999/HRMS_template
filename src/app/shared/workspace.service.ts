import { Injectable, computed, inject, signal } from '@angular/core';
import { ModuleKey, moduleByKey } from '../platform/platform-catalog';
import { Client, ClientCompany, CompanySubscription, TenantStore } from '../platform/tenant.store';

/** A company workspace. Company ids key all HR data (employees, masters) for that legal entity. */
export type Company = ClientCompany;

const clientKey = 'hr-xpert.selected-client';
const companyKey = 'hr-xpert.selected-company';
const supportKey = 'hr-xpert.support-access';

/** Where to return when a platform user or Superadmin company-access session ends. */
interface SupportSession { clientId: string; companyId?: string; returnClientId: string; returnCompanyId: string }

function readSupport(): SupportSession | null {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(supportKey) ?? 'null');
    if (!parsed || typeof parsed !== 'object') return null;
    const session = parsed as Partial<SupportSession>;
    return typeof session.clientId === 'string' && typeof session.returnClientId === 'string'
      && typeof session.returnCompanyId === 'string' && (session.companyId === undefined || typeof session.companyId === 'string')
      ? session as SupportSession : null;
  } catch {
    return null;
  }
}

function readKey(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeKey(key: string, value: string | null): void {
  try {
    if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, value);
  } catch {
    // Selection remains available in memory when storage is disabled.
  }
}

/**
 * The signed-in customer account and the company being worked on. Only the current account's companies are
 * ever listed, so one account's users never see another account's data. Billing and modules come from the
 * selected company, never from a pooled account subscription.
 */
@Injectable({ providedIn: 'root' })
export class WorkspaceService {
  private readonly tenants = inject(TenantStore);
  private readonly clientId = signal(readKey(clientKey));
  private readonly companyId = signal(readKey(companyKey));
  private readonly support = signal(readSupport());
  /** Companies the signed-in administrator may open (null: every company of the client). Not applied during support access. */
  private readonly allowed = signal<readonly string[] | null>(null);

  readonly client = computed<Client>(() => this.tenants.client(this.clientId())
    ?? this.tenants.clientForCompany(this.companyId() ?? '')
    ?? this.tenants.clients()[0]);
  /** True while a platform user or Superadmin is viewing a company workspace through the portal. */
  readonly supportAccess = computed(() => this.support()?.clientId === this.client().id);
  readonly companies = computed(() => {
    const supportCompany = this.supportAccess() ? this.support()?.companyId : undefined;
    const allowed = this.supportAccess() ? (supportCompany ? [supportCompany] : null) : this.allowed();
    return allowed ? this.client().companies.filter(company => allowed.includes(company.id)) : this.client().companies;
  });
  readonly company = computed<Company>(() => this.companies().find(company => company.id === this.companyId()) ?? this.companies()[0]);
  readonly subscription = computed<CompanySubscription>(() => this.company().subscription);
  private readonly modules = computed(() => new Set<string>(this.subscription().modules));

  /** Limits the workspace to the administrator's companies (null: all). Moves off a company that is no longer allowed. */
  restrict(companyIds: readonly string[] | null): void {
    if (JSON.stringify(companyIds) !== JSON.stringify(this.allowed())) this.allowed.set(companyIds);
    const current = this.companyId();
    if (!this.companies().some(company => company.id === current) && this.companies()[0]) this.select(this.companies()[0]);
  }

  /** Whether the selected company's subscription includes a module. Core HR is always on. */
  entitled(key: ModuleKey | undefined): boolean {
    if (!key) return true;
    const module = moduleByKey(key);
    // Roadmap modules stay hidden even if an older subscription lists them.
    return !!module?.locked || (!!module?.available && this.modules().has(key));
  }

  select(company: Company): void {
    if (!this.companies().some(item => item.id === company.id)) return;
    this.companyId.set(company.id);
    writeKey(companyKey, company.id);
  }

  /** A company user signed in: open their own client's workspace (keeping the last company they used there). */
  signIn(clientId: string, companyIds: readonly string[] | null = null): void {
    const client = this.tenants.client(clientId);
    if (!client) return;
    this.support.set(null);
    writeKey(supportKey, null);
    this.setClient(client.id);
    this.restrict(companyIds);
  }

  /** Portal company access: opens a company workspace and remembers the workspace to return to. */
  openClient(clientId: string, companyId?: string): boolean {
    const client = this.tenants.client(clientId);
    const company = companyId === undefined ? client?.companies[0] : client?.companies.find(item => item.id === companyId);
    if (!client || !company) return false;
    const previous = this.support();
    const session: SupportSession = {
      clientId: client.id,
      companyId,
      returnClientId: previous?.returnClientId ?? this.client().id,
      returnCompanyId: previous?.returnCompanyId ?? this.company()?.id ?? '',
    };
    this.support.set(session);
    writeKey(supportKey, JSON.stringify(session));
    this.setClient(client.id);
    this.select(company);
    return true;
  }

  /** Ends support access and restores the workspace that was open before it. Returns the client that was viewed. */
  endSupport(): string | null {
    const session = this.support();
    if (!session) return null;
    this.support.set(null);
    writeKey(supportKey, null);
    const client = this.tenants.client(session.returnClientId);
    if (client) {
      this.setClient(client.id);
      const company = client.companies.find(item => item.id === session.returnCompanyId) ?? client.companies[0];
      if (company) this.select(company);
    }
    return session.clientId;
  }

  private setClient(id: string): void {
    this.clientId.set(id);
    writeKey(clientKey, id);
  }
}
