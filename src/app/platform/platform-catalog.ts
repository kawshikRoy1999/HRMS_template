/**
 * SaaS product catalog: the modules a client can subscribe to and the plans that bundle them.
 * One list drives the plan matrix, a client's module switches, the sidebar and the route guard,
 * so enabling a module here is the only change needed for it to appear everywhere.
 */

export type ModuleKey =
  | 'core-hr' | 'attendance' | 'leave' | 'self-service' | 'reports'
  | 'recruitment' | 'onboarding' | 'documents' | 'exit' | 'assets' | 'helpdesk'
  | 'expenses' | 'performance' | 'payroll';

export type ModuleRelease = 'Core HR' | 'Initial rollout' | 'Later release' | 'Phase 2';

export interface PlatformModule {
  key: ModuleKey;
  label: string;
  description: string;
  release: ModuleRelease;
  /** False while the module is on the roadmap: it can't be switched on yet. */
  available: boolean;
  /** Always on for every client. */
  locked?: boolean;
  /** Workspace routes (first path segment) this module unlocks. */
  routes: readonly string[];
}

export const moduleReleases: readonly ModuleRelease[] = ['Core HR', 'Initial rollout', 'Later release', 'Phase 2'];

export const platformModules: readonly PlatformModule[] = [
  { key: 'core-hr', label: 'Core HR', description: 'Company setup, employee master, master data, approvals, settings and audit log.', release: 'Core HR', available: true, locked: true,
    routes: ['overview', 'employees', 'masters', 'approvals', 'settings', 'integrations', 'audit', 'bulk-import', 'verification'] },
  { key: 'attendance', label: 'Attendance & shifts', description: 'Daily attendance, biometric devices, shifts, regularisation and monthly closing.', release: 'Core HR', available: true, routes: ['attendance', 'shifts'] },
  { key: 'leave', label: 'Leave & holidays', description: 'Leave policies, balances, holiday calendars and leave requests.', release: 'Core HR', available: true, routes: ['leave'] },
  { key: 'self-service', label: 'Employee & manager self-service', description: 'Employee portal, manager approvals and the mobile app.', release: 'Core HR', available: true, routes: ['self-service'] },
  { key: 'reports', label: 'Reports & dashboards', description: 'Standard HR reports, dashboards and scheduled exports.', release: 'Core HR', available: true, routes: ['reports'] },
  { key: 'recruitment', label: 'Recruitment', description: 'Requisitions, job openings, candidates and interviews.', release: 'Initial rollout', available: true, routes: ['recruitment'] },
  { key: 'onboarding', label: 'Onboarding', description: 'Pre-joining tasks, joining checklists and induction.', release: 'Initial rollout', available: true, routes: ['onboarding'] },
  { key: 'documents', label: 'Documents & letters', description: 'Document vault with access control and automated letter generation.', release: 'Initial rollout', available: true, routes: ['documents'] },
  { key: 'exit', label: 'Exit management', description: 'Resignation, clearance, exit interview and full-and-final hand-off.', release: 'Initial rollout', available: true, routes: ['exit'] },
  { key: 'assets', label: 'Asset management', description: 'Asset allocation, returns and recovery tracking.', release: 'Initial rollout', available: true, routes: ['assets'] },
  { key: 'helpdesk', label: 'Helpdesk', description: 'Employee tickets, categories and service levels.', release: 'Initial rollout', available: true, routes: ['helpdesk'] },
  { key: 'expenses', label: 'Expenses & loans', description: 'Expense claims, advances and loan recovery.', release: 'Later release', available: false, routes: ['finance'] },
  { key: 'performance', label: 'Performance', description: 'Goals, review cycles and HR development.', release: 'Later release', available: false, routes: ['people'] },
  { key: 'payroll', label: 'Payroll & compliance', description: 'Monthly payroll inputs, salary processing and statutory filings.', release: 'Phase 2', available: false, routes: ['payroll', 'data-entry', 'compliance'] },
];

export function moduleForRoute(path: string): PlatformModule | undefined {
  const segment = path.replace(/^\//, '').split(/[/?#]/)[0];
  return platformModules.find(module => module.routes.includes(segment));
}

export function moduleByKey(key: string): PlatformModule | undefined {
  return platformModules.find(module => module.key === key);
}

export interface PlatformPlan {
  id: string;
  name: string;
  summary: string;
  /** Price per licensed employee per month, in rupees. */
  pricePerSeat: number;
  minimumSeats: number;
  /** @deprecated Company-count entitlement belongs to the customer account policy, not a plan. */
  maximumCompanies: number;
  storageGb: number;
  support: string;
  modules: readonly ModuleKey[];
}

const core: readonly ModuleKey[] = ['core-hr', 'attendance', 'leave', 'self-service', 'reports'];

export const platformPlans: readonly PlatformPlan[] = [
  { id: 'starter', name: 'Starter', summary: 'Core HR for one independently billed company.', pricePerSeat: 49, minimumSeats: 25, maximumCompanies: 1, storageGb: 10, support: 'Email, next business day', modules: core },
  { id: 'professional', name: 'Professional', summary: 'Core HR with initial-rollout modules for one independently billed company.', pricePerSeat: 89, minimumSeats: 50, maximumCompanies: 1, storageGb: 50, support: 'Email and phone, 8 business hours',
    modules: [...core, 'recruitment', 'onboarding', 'documents', 'exit', 'assets', 'helpdesk'] },
  { id: 'enterprise', name: 'Enterprise', summary: 'Every module, dedicated data options and priority support for one independently billed company.', pricePerSeat: 139, minimumSeats: 200, maximumCompanies: 1, storageGb: 250, support: 'Priority, 4 hours, named manager',
    modules: platformModules.map(module => module.key) },
];

export function planById(id: string): PlatformPlan | undefined {
  return platformPlans.find(plan => plan.id === id);
}

export type BillingCycle = 'Monthly' | 'Quarterly' | 'Annual';
export const billingCycles: readonly { cycle: BillingCycle; months: number; discount: number }[] = [
  { cycle: 'Monthly', months: 1, discount: 0 },
  { cycle: 'Quarterly', months: 3, discount: 0.05 },
  { cycle: 'Annual', months: 12, discount: 0.15 },
];

/** Amount billed per invoice: seats × price × months, less the cycle discount. */
export function invoiceAmount(planId: string, seats: number, cycle: BillingCycle): number {
  const plan = planById(planId);
  const terms = billingCycles.find(item => item.cycle === cycle) ?? billingCycles[0];
  if (!plan || !Number.isFinite(seats) || seats <= 0) return 0;
  return Math.round(seats * plan.pricePerSeat * terms.months * (1 - terms.discount));
}

/** Monthly recurring revenue for one client (invoice spread over its months). */
export function monthlyRevenue(planId: string, seats: number, cycle: BillingCycle): number {
  const terms = billingCycles.find(item => item.cycle === cycle) ?? billingCycles[0];
  return Math.round(invoiceAmount(planId, seats, cycle) / terms.months);
}

export const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });

export type ClientStatus = 'Trial' | 'Active' | 'Suspended' | 'Cancelled';
export const clientStatuses: readonly ClientStatus[] = ['Trial', 'Active', 'Suspended', 'Cancelled'];

export const industries = ['Information technology', 'Manufacturing', 'Retail', 'Logistics', 'Healthcare', 'Financial services', 'Education', 'Hospitality', 'Construction', 'Professional services', 'Other'] as const;
export const companySizes = ['1–50', '51–200', '201–500', '501–1,000', '1,001–5,000', '5,000+'] as const;
export const countries = [{ code: 'IN', name: 'India' }, { code: 'AE', name: 'United Arab Emirates' }, { code: 'SG', name: 'Singapore' }, { code: 'GB', name: 'United Kingdom' }, { code: 'US', name: 'United States' }] as const;
export const timeZones = ['Asia/Kolkata', 'Asia/Dubai', 'Asia/Singapore', 'Europe/London', 'America/New_York'] as const;
export const paymentMethods = ['Bank transfer (invoice)', 'NACH auto-debit', 'Card'] as const;

export const isolationModels = [
  { id: 'Shared database', detail: 'Rows are tagged with the client ID and every query is filtered by it.' },
  { id: 'Dedicated schema', detail: 'The client gets its own schema in a shared database server.' },
  { id: 'Dedicated database', detail: 'The client gets its own database. Enterprise plan only.' },
] as const;
export const dataRegions = ['India (Mumbai)', 'India (Hyderabad)', 'Singapore', 'UAE (Dubai)', 'EU (Frankfurt)'] as const;
export const backupFrequencies = ['Daily', 'Every 12 hours', 'Every 6 hours', 'Hourly'] as const;
export const ssoProviders = ['None (password + MFA)', 'Microsoft Entra ID', 'Google Workspace', 'SAML 2.0', 'OpenID Connect'] as const;

export type AdminRole = 'Client owner' | 'HR administrator' | 'Payroll administrator' | 'Read-only auditor';
export const adminRoles: readonly { role: AdminRole; detail: string }[] = [
  { role: 'Client owner', detail: 'Full access, billing contact and user management for this client.' },
  { role: 'HR administrator', detail: 'Manages companies, masters, employees and HR modules.' },
  { role: 'Payroll administrator', detail: 'Manages payroll and statutory modules (Phase 2).' },
  { role: 'Read-only auditor', detail: 'Views records and the audit log; can’t change anything.' },
];
export type AdminStatus = 'Invited' | 'Active' | 'Disabled';
