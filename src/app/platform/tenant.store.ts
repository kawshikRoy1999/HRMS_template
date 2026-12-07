import { Injectable, computed, signal } from '@angular/core';
import { AdminRole, AdminStatus, BillingCycle, ClientStatus, ModuleKey, planById, platformModules } from './platform-catalog';

/** A billable subscription. Each legal company owns one; subscriptions are never pooled at account level. */
export interface CompanySubscription {
  status: ClientStatus;
  statusReason: string;
  planId: string;
  billingCycle: BillingCycle;
  seats: number;
  startDate: string;
  trialEndsOn: string;
  renewalDate: string;
  autoRenew: boolean;
  paymentMethod: string;
  modules: ModuleKey[];
}

/** Controls whether a customer account's Superadmin may add more legal companies. */
export interface CompanyCreationPolicy {
  canCreateCompanies: boolean;
  /** null means unlimited. This is a company-count entitlement, not a pooled user limit. */
  maxCompanies: number | null;
}

/** The account-level operator who can create and manage this account's companies. */
export interface TenantSuperAdmin {
  id: string;
  name: string;
  email: string;
  status: AdminStatus;
  mfaEnrolled: boolean;
  lastSignIn: string;
}

/** A company (legal entity) inside a customer's workspace. Its id keys all of that company's HR data. */
export interface ClientCompany {
  id: string;
  name: string;
  shortName: string;
  initials: string;
  code: string;
  accent: 'brand' | 'info' | 'warm';
  createdOn: string;
  onboardedBy?: string;
  subscription: CompanySubscription;
}

export interface ClientAdmin {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  status: AdminStatus;
  mfaEnrolled: boolean;
  lastSignIn: string;
  /** Companies this administrator can open. Empty means every company of the client (client owners always). */
  companyIds?: string[];
}

/** Companies an administrator may open; `null` means all of the client's companies. */
export function adminCompanyIds(admin: ClientAdmin): string[] | null {
  return admin.role === 'Client owner' || !admin.companyIds?.length ? null : admin.companyIds;
}

export function adminCanOpen(admin: ClientAdmin, companyId: string): boolean {
  const ids = adminCompanyIds(admin);
  return !ids || ids.includes(companyId);
}

export interface ClientActivity {
  id: string;
  at: string;
  actor: string;
  text: string;
}

export interface ClientSecurity {
  isolation: string;
  region: string;
  backupFrequency: string;
  retentionDays: number;
  lastBackup: string;
  mfaRequired: boolean;
  sso: string;
  sessionTimeout: number;
  ipAllowlist: string;
  mobileApp: boolean;
  apiAccess: boolean;
  apiRateLimit: number;
}

/** A customer account / tenant. It owns companies and its Superadmins, but has no pooled subscription. */
export interface Client {
  id: string;
  code: string;
  name: string;
  legalName: string;
  industry: string;
  size: string;
  country: string;
  timeZone: string;
  subdomain: string;
  gstin: string;
  address: string;
  billingContact: string;
  billingEmail: string;
  billingPhone: string;
  accountManager: string;
  notes: string;
  companyPolicy: CompanyCreationPolicy;
  superAdmins: TenantSuperAdmin[];
  /**
   * Legacy account-level subscription fields retained only to hydrate browsers that used an older
   * template build. New code must use `company.subscription`.
   */
  status: ClientStatus;
  statusReason: string;
  planId: string;
  billingCycle: BillingCycle;
  seats: number;
  startDate: string;
  trialEndsOn: string;
  renewalDate: string;
  autoRenew: boolean;
  paymentMethod: string;
  modules: ModuleKey[];
  companies: ClientCompany[];
  admins: ClientAdmin[];
  security: ClientSecurity;
  activity: ClientActivity[];
  createdOn: string;
}

export const PLATFORM_ACTOR = 'Platform administrator';
const storageKey = 'hr-xpert.platform.v1.clients';

export function today(): string {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function addDays(date: string, days: number): string {
  const value = new Date(`${date}T00:00:00`);
  value.setDate(value.getDate() + days);
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`;
}

/** Renewal date for a term starting on `date`: the day before the same date `months` later. */
export function addMonths(date: string, months: number): string {
  const value = new Date(`${date}T00:00:00`);
  value.setMonth(value.getMonth() + months);
  value.setDate(value.getDate() - 1);
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`;
}

export function daysUntil(date: string): number {
  if (!date) return Number.NaN;
  return Math.round((new Date(`${date}T00:00:00`).getTime() - new Date(`${today()}T00:00:00`).getTime()) / 86_400_000);
}

export function initialsOf(name: string): string {
  return name.trim().split(/\s+/).slice(0, 2).map(word => word.charAt(0).toUpperCase()).join('') || '?';
}

export function slugOf(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export function defaultSecurity(): ClientSecurity {
  return {
    isolation: 'Shared database', region: 'India (Mumbai)', backupFrequency: 'Daily', retentionDays: 30, lastBackup: '',
    mfaRequired: true, sso: 'None (password + MFA)', sessionTimeout: 30, ipAllowlist: '', mobileApp: true, apiAccess: false, apiRateLimit: 600,
  };
}

/** Modules switched on for a plan (roadmap modules stay off until they ship). */
export function planModules(planId: string): ModuleKey[] {
  const included = new Set(planById(planId)?.modules ?? ['core-hr']);
  return platformModules.filter(module => module.locked || (module.available && included.has(module.key))).map(module => module.key);
}

/** Creates a company's independent billing terms. The caller may override any generated default. */
export function companySubscription(input: Partial<CompanySubscription> = {}): CompanySubscription {
  const startDate = input.startDate ?? today();
  const billingCycle = input.billingCycle ?? 'Monthly';
  const planId = input.planId ?? 'starter';
  const status = input.status ?? 'Trial';
  const months = billingCycle === 'Annual' ? 12 : billingCycle === 'Quarterly' ? 3 : 1;
  const trialEndsOn = input.trialEndsOn ?? (status === 'Trial' ? addDays(startDate, 30) : '');
  return {
    status,
    statusReason: input.statusReason ?? '',
    planId,
    billingCycle,
    seats: input.seats ?? planById(planId)?.minimumSeats ?? 1,
    startDate,
    trialEndsOn,
    renewalDate: input.renewalDate ?? (trialEndsOn || addMonths(startDate, months)),
    autoRenew: input.autoRenew ?? true,
    paymentMethod: input.paymentMethod ?? 'Bank transfer (invoice)',
    modules: input.modules ? [...new Set(input.modules)] : planModules(planId),
  };
}

export function companyCreationRemaining(client: Client): number | null {
  if (!client.companyPolicy.canCreateCompanies) return 0;
  return client.companyPolicy.maxCompanies === null ? null : Math.max(0, client.companyPolicy.maxCompanies - client.companies.length);
}

export function canCreateCompany(client: Client): boolean {
  const remaining = companyCreationRemaining(client);
  return remaining === null || remaining > 0;
}

export function companyCreationLabel(client: Client): string {
  if (!client.companyPolicy.canCreateCompanies) return 'Company creation is disabled';
  if (client.companyPolicy.maxCompanies === null) return 'Unlimited companies';
  return `${client.companies.length} of ${client.companyPolicy.maxCompanies} companies used`;
}

export function blankClient(): Client {
  const start = today();
  return {
    id: '', code: '', name: '', legalName: '', industry: '', size: '', country: 'IN', timeZone: 'Asia/Kolkata', subdomain: '', gstin: '', address: '',
    billingContact: '', billingEmail: '', billingPhone: '', accountManager: '', notes: '',
    companyPolicy: { canCreateCompanies: true, maxCompanies: 1 }, superAdmins: [],
    status: 'Trial', statusReason: '', planId: 'starter', billingCycle: 'Monthly', seats: 25, startDate: start, trialEndsOn: addDays(start, 30),
    renewalDate: addDays(start, 30), autoRenew: true, paymentMethod: 'Bank transfer (invoice)', modules: planModules('starter'),
    companies: [], admins: [], security: defaultSecurity(), activity: [], createdOn: start,
  };
}

const seedClients: Client[] = [
  {
    id: 'acme-group', code: 'ACME', name: 'Acme Group', legalName: 'Acme Group Holdings Private Limited', industry: 'Information technology', size: '201–500', country: 'IN', timeZone: 'Asia/Kolkata',
    subdomain: 'acme', gstin: '29ABCDE1234F1Z5', address: '4th Floor, Prestige Tower, Residency Road, Bengaluru 560025',
    billingContact: 'Ananya Sharma', billingEmail: 'billing@acme.example', billingPhone: '080 4123 4567', accountManager: 'Rahul Verma', notes: 'Group with two independently billed operating companies. Payroll go-live planned for Phase 2.',
    companyPolicy: { canCreateCompanies: true, maxCompanies: null },
    superAdmins: [{ id: 'sa-acme-1', name: 'Acme Superadmin', email: 'superadmin@acme.example', status: 'Active', mfaEnrolled: true, lastSignIn: '2026-12-04' }],
    status: 'Active', statusReason: '', planId: 'enterprise', billingCycle: 'Annual', seats: 250, startDate: '2026-04-01', trialEndsOn: '', renewalDate: '2027-03-31', autoRenew: true, paymentMethod: 'NACH auto-debit',
    modules: planModules('enterprise'),
    companies: [
      { id: 'acme', name: 'Acme Technologies', shortName: 'Acme', initials: 'A', code: 'ACME', accent: 'brand', createdOn: '2026-04-01', subscription: companySubscription({ status: 'Active', planId: 'enterprise', billingCycle: 'Annual', seats: 250, startDate: '2026-04-01', renewalDate: '2027-03-31', paymentMethod: 'NACH auto-debit' }) },
      { id: 'northstar', name: 'Northstar Services', shortName: 'Northstar', initials: 'N', code: 'NORTHSTAR', accent: 'info', createdOn: '2026-04-01', subscription: companySubscription({ status: 'Active', planId: 'professional', billingCycle: 'Annual', seats: 75, startDate: '2026-04-01', renewalDate: '2027-03-31', paymentMethod: 'NACH auto-debit' }) },
    ],
    admins: [
      { id: 'adm-1', name: 'Ananya Sharma', email: 'ananya.sharma@acme.example', role: 'Client owner', status: 'Active', mfaEnrolled: true, lastSignIn: '2026-12-04' },
      { id: 'adm-2', name: 'Meera Shah', email: 'meera.shah@acme.example', role: 'HR administrator', status: 'Active', mfaEnrolled: true, lastSignIn: '2026-12-03' },
      { id: 'adm-3', name: 'Neha Kapoor', email: 'neha.kapoor@acme.example', role: 'Payroll administrator', status: 'Invited', mfaEnrolled: false, lastSignIn: '' },
      { id: 'adm-4', name: 'Vikram Rao', email: 'vikram.rao@northstar.example', role: 'HR administrator', status: 'Active', mfaEnrolled: true, lastSignIn: '2026-12-02', companyIds: ['northstar'] },
    ],
    security: { ...defaultSecurity(), isolation: 'Dedicated schema', backupFrequency: 'Every 6 hours', retentionDays: 90, lastBackup: '2026-12-04 06:00', sso: 'Microsoft Entra ID', ipAllowlist: '203.0.113.0/24', apiAccess: true },
    activity: [
      { id: 'act-3', at: '2026-11-20T11:05:00', actor: PLATFORM_ACTOR, text: 'Licensed seats changed from 200 to 250.' },
      { id: 'act-2', at: '2026-04-01T10:00:00', actor: PLATFORM_ACTOR, text: 'Trial converted to Active on the Enterprise plan (annual billing).' },
      { id: 'act-1', at: '2026-03-02T09:30:00', actor: PLATFORM_ACTOR, text: 'Client created and workspace provisioned.' },
    ],
    createdOn: '2026-03-02',
  },
  {
    id: 'meridian-retail', code: 'MERIDIAN', name: 'Meridian Retail', legalName: 'Meridian Retail Private Limited', industry: 'Retail', size: '51–200', country: 'IN', timeZone: 'Asia/Kolkata',
    subdomain: 'meridian', gstin: '27AAKCM4321Q1Z2', address: 'Unit 12, Phoenix Market City, LBS Marg, Mumbai 400070',
    billingContact: 'Farhan Qureshi', billingEmail: 'accounts@meridian.example', billingPhone: '022 6600 1200', accountManager: 'Rahul Verma', notes: 'Evaluating attendance with biometric devices across 6 stores.',
    companyPolicy: { canCreateCompanies: true, maxCompanies: 5 },
    superAdmins: [{ id: 'sa-meridian-1', name: 'Farhan Qureshi', email: 'superadmin@meridian.example', status: 'Active', mfaEnrolled: true, lastSignIn: '2026-12-02' }],
    status: 'Trial', statusReason: '', planId: 'starter', billingCycle: 'Monthly', seats: 40, startDate: '2026-11-18', trialEndsOn: '2026-12-18', renewalDate: '2026-12-18', autoRenew: false, paymentMethod: 'Bank transfer (invoice)',
    modules: planModules('starter'),
    companies: [{ id: 'meridian', name: 'Meridian Retail', shortName: 'Meridian', initials: 'M', code: 'MERIDIAN', accent: 'warm', createdOn: '2026-11-18', subscription: companySubscription({ status: 'Trial', planId: 'starter', billingCycle: 'Monthly', seats: 40, startDate: '2026-11-18', trialEndsOn: '2026-12-18', renewalDate: '2026-12-18', autoRenew: false }) }],
    admins: [{ id: 'adm-1', name: 'Farhan Qureshi', email: 'farhan.qureshi@meridian.example', role: 'Client owner', status: 'Active', mfaEnrolled: true, lastSignIn: '2026-12-02' }],
    security: { ...defaultSecurity(), lastBackup: '2026-12-04 02:00' },
    activity: [{ id: 'act-1', at: '2026-11-18T15:20:00', actor: PLATFORM_ACTOR, text: '30-day trial started on the Starter plan.' }],
    createdOn: '2026-11-18',
  },
  {
    id: 'harbor-logistics', code: 'HARBOR', name: 'Harbor Logistics', legalName: 'Harbor Logistics LLP', industry: 'Logistics', size: '201–500', country: 'IN', timeZone: 'Asia/Kolkata',
    subdomain: 'harbor', gstin: '33AAHFH7788K1Z9', address: 'Plot 7, SIPCOT Industrial Park, Chennai 602105',
    billingContact: 'Lakshmi Iyer', billingEmail: 'finance@harbor.example', billingPhone: '044 2715 3300', accountManager: 'Divya Menon', notes: '',
    companyPolicy: { canCreateCompanies: false, maxCompanies: 1 },
    superAdmins: [{ id: 'sa-harbor-1', name: 'Lakshmi Iyer', email: 'superadmin@harbor.example', status: 'Active', mfaEnrolled: false, lastSignIn: '2026-10-14' }],
    status: 'Suspended', statusReason: 'Invoice INV-2026-0912 is 45 days overdue.', planId: 'professional', billingCycle: 'Quarterly', seats: 120, startDate: '2026-06-01', trialEndsOn: '', renewalDate: '2026-12-31', autoRenew: true, paymentMethod: 'Bank transfer (invoice)',
    modules: planModules('professional'),
    companies: [{ id: 'harbor', name: 'Harbor Logistics', shortName: 'Harbor', initials: 'H', code: 'HARBOR', accent: 'info', createdOn: '2026-06-01', subscription: companySubscription({ status: 'Suspended', statusReason: 'Invoice INV-2026-0912 is 45 days overdue.', planId: 'professional', billingCycle: 'Quarterly', seats: 120, startDate: '2026-06-01', renewalDate: '2026-12-31', paymentMethod: 'Bank transfer (invoice)' }) }],
    admins: [{ id: 'adm-1', name: 'Lakshmi Iyer', email: 'lakshmi.iyer@harbor.example', role: 'Client owner', status: 'Active', mfaEnrolled: false, lastSignIn: '2026-10-14' }],
    security: { ...defaultSecurity(), lastBackup: '2026-12-04 02:00' },
    activity: [
      { id: 'act-2', at: '2026-11-25T09:00:00', actor: PLATFORM_ACTOR, text: 'Suspended: Invoice INV-2026-0912 is 45 days overdue.' },
      { id: 'act-1', at: '2026-06-01T12:00:00', actor: PLATFORM_ACTOR, text: 'Client created on the Professional plan (quarterly billing).' },
    ],
    createdOn: '2026-06-01',
  },
];

/**
 * Browsers that used a previous template build have subscriptions stored on the account. Keep their
 * data usable by copying those terms onto each company once, then let every company evolve separately.
 */
function hydrateClient(raw: Client): Client {
  const legacyTerms = companySubscription({
    status: raw.status ?? 'Trial', statusReason: raw.statusReason ?? '', planId: raw.planId ?? 'starter',
    billingCycle: raw.billingCycle ?? 'Monthly', seats: raw.seats ?? 25, startDate: raw.startDate ?? today(),
    trialEndsOn: raw.trialEndsOn ?? '', renewalDate: raw.renewalDate ?? '', autoRenew: raw.autoRenew ?? true,
    paymentMethod: raw.paymentMethod ?? 'Bank transfer (invoice)', modules: raw.modules?.length ? raw.modules : planModules(raw.planId ?? 'starter'),
  });
  const owners = (raw.admins ?? []).filter(admin => admin.role === 'Client owner' && admin.status !== 'Disabled');
  const migrationSuperAdmins: TenantSuperAdmin[] = [
    ...(raw.id === 'acme-group' ? [{ id: 'sa-acme-demo', name: 'Acme Superadmin', email: 'superadmin@acme.example', status: 'Active' as const, mfaEnrolled: true, lastSignIn: '' }] : []),
    ...owners.map(owner => ({ id: `superadmin-${owner.id}`, name: owner.name, email: owner.email, status: owner.status, mfaEnrolled: owner.mfaEnrolled, lastSignIn: owner.lastSignIn })),
  ];
  return {
    ...raw,
    companyPolicy: raw.companyPolicy ?? { canCreateCompanies: true, maxCompanies: null },
    superAdmins: raw.superAdmins?.length
      ? raw.superAdmins
      : migrationSuperAdmins,
    companies: (raw.companies ?? []).map(company => ({ ...company, subscription: company.subscription ?? { ...legacyTerms, modules: [...legacyTerms.modules] } })),
  };
}

function readClients(): Client[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(storageKey) ?? 'null');
    if (Array.isArray(parsed) && parsed.length) return (parsed as Client[]).map(hydrateClient);
  } catch {
    // Fall back to the demo clients.
  }
  return seedClients.map(hydrateClient);
}

/**
 * Client (tenant) registry for SaaS administration. Every company belongs to exactly one client, and the
 * workspace only ever shows the companies of the client the user signed in to: that is the tenant boundary.
 */
@Injectable({ providedIn: 'root' })
export class TenantStore {
  private readonly state = signal<Client[]>(readClients());
  readonly clients = this.state.asReadonly();
  readonly companies = computed(() => this.state().flatMap(client => client.companies.map(company => ({ company, client }))));

  client(id: string | null | undefined): Client | undefined {
    return this.state().find(client => client.id === id);
  }

  clientForCompany(companyId: string): Client | undefined {
    return this.state().find(client => client.companies.some(company => company.id === companyId));
  }

  /** Saves a client. A new client (no id) gets an id and a "created" entry; `changes` are added to its activity. */
  save(client: Client, changes: readonly string[], options: { actor?: string; complete?: (client: Client) => boolean } = {}): Client | undefined {
    const previous = this.state();
    const isNew = !client.id;
    const id = isNew ? this.uniqueClientId(client.code || client.name) : client.id;
    if (!isNew && !previous.some(item => item.id === id)) return undefined;
    const entries = (isNew ? ['Workspace provisioned.', ...changes] : changes).map(text => this.entry(text, options.actor));
    const saved: Client = { ...client, id, activity: [...entries.reverse(), ...client.activity] };
    const next = isNew ? [...previous, saved] : previous.map(item => item.id === id ? saved : item);
    if (!this.persist(next)) return undefined;
    try {
      if (!options.complete || options.complete(saved)) return saved;
    } catch {
      // Restore the registry if companion company data could not be written.
    }
    this.persist(previous);
    return undefined;
  }

  setStatus(id: string, status: ClientStatus, reason: string, message: string): boolean {
    return this.persist(this.state().map(client => client.id === id
      ? { ...client, status, statusReason: reason, activity: [this.entry(message), ...client.activity] }
      : client));
  }

  log(id: string, text: string, actor?: string): void {
    this.persist(this.state().map(client => client.id === id ? { ...client, activity: [this.entry(text, actor), ...client.activity] } : client));
  }

  /** Company ids are global keys for HR data, so they must be unique across every client. */
  uniqueCompanyId(name: string, taken: readonly string[] = []): string {
    const used = new Set([...this.companies().map(item => item.company.id), ...taken]);
    const base = slugOf(name) || 'company';
    let id = base;
    for (let index = 2; used.has(id); index++) id = `${base}-${index}`;
    return id;
  }

  uniqueSubdomain(base: string): string {
    const used = new Set(this.state().map(client => client.subdomain));
    let value = base;
    for (let index = 2; used.has(value); index++) value = `${base}-${index}`;
    return value;
  }

  private uniqueClientId(text: string): string {
    const used = new Set(this.state().map(client => client.id));
    const base = slugOf(text) || 'client';
    let id = base;
    for (let index = 2; used.has(id); index++) id = `${base}-${index}`;
    return id;
  }

  private entry(text: string, actor = PLATFORM_ACTOR): ClientActivity {
    return { id: crypto.randomUUID(), at: new Date().toISOString(), actor, text };
  }

  private persist(next: Client[]): boolean {
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      return false;
    }
    this.state.set(next);
    return true;
  }
}
