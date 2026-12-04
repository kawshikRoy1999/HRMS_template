export interface Destination {
  readonly label: string;
  readonly path: string;
  readonly icon: string;
  readonly keywords?: string;
  readonly ownerOnly?: boolean;
}

export const navigation: ReadonlyArray<{ label: string; items: readonly Destination[] }> = [
  {
    label: 'Workspace',
    items: [
      { label: 'Overview', path: '/overview', icon: 'grid', keywords: 'home dashboard metrics' },
      { label: 'Employees', path: '/employees', icon: 'users', keywords: 'employee directory onboarding organization' },
      { label: 'Attendance', path: '/attendance', icon: 'clock', keywords: 'time shifts exception punch roster' },
      { label: 'Leave', path: '/leave', icon: 'calendar', keywords: 'absence vacation balance' },
      { label: 'Shifts & roster', path: '/shifts', icon: 'repeat', keywords: 'roster shift swap rotation' },
      { label: 'Data entry', path: '/data-entry', icon: 'clipboard-check', keywords: 'monthly payroll handoff attendance entry over time OT salary calc lock' },
      { label: 'Payroll', path: '/payroll', icon: 'wallet', keywords: 'salary payouts pay run settlement payslips' },
      { label: 'Approvals', path: '/approvals', icon: 'clipboard-check', keywords: 'reviews requests pending workflow' },
    ],
  },
  {
    label: 'People ops',
    items: [
      { label: 'Onboarding', path: '/onboarding', icon: 'user-plus', keywords: 'new joiner offer pre-joining checklist' },
      { label: 'Documents', path: '/documents', icon: 'file-text', keywords: 'letters documents acknowledgement vault' },
      { label: 'Exit', path: '/exit', icon: 'log-out', keywords: 'resignation clearance full and final' },
      { label: 'Helpdesk', path: '/helpdesk', icon: 'circle-help', keywords: 'tickets queries SLA' },
    ],
  },
  {
    label: 'Manage',
    items: [
      { label: 'Compliance', path: '/compliance', icon: 'shield', keywords: 'PF ESI TDS tax statutory filing' },
      { label: 'Loans & expenses', path: '/finance', icon: 'briefcase', keywords: 'finance reimbursements advances claims' },
      { label: 'Assets', path: '/assets', icon: 'box', keywords: 'inventory issue return scrap' },
      { label: 'HR development', path: '/people', icon: 'activity', keywords: 'performance reviews letters HRD' },
      { label: 'Self-service', path: '/self-service', icon: 'user', keywords: 'ESS employee portal manager' },
      { label: 'Reports', path: '/reports', icon: 'chart', keywords: 'salary register analytics downloads' },
    ],
  },
];

export const settingsDestination: Destination = { label: 'Settings', path: '/settings', icon: 'settings', keywords: 'master data company roles access security administration' };
export const mastersDestination: Destination = { label: 'Master data', path: '/masters', icon: 'building', keywords: 'catalog setup company branch division department designation grade category bank currency leave shift salary statutory' };

export const searchDestinations: readonly Destination[] = [
  ...navigation.flatMap((group) => group.items),
  { label: 'Add employee', path: '/employees/new', icon: 'user-plus', keywords: 'create hire onboarding' },
  mastersDestination,
  settingsDestination,
  { label: 'Integrations', path: '/integrations', icon: 'building', keywords: 'import biometric sync endpoint' },
  { label: 'Bulk import utilities', path: '/bulk-import', icon: 'download', keywords: 'excel import masters employee salary structure increment update' },
  { label: 'Verification checklist', path: '/verification', icon: 'check-circle', keywords: 'acceptance test UAT checklist go-live' },
  { label: 'Audit log', path: '/audit', icon: 'file-text', keywords: 'audit security activity events' },
];

/**
 * Super admin console (platform operator). Kept apart from client workspaces: a client's users never see
 * these pages, and the super admin console never shows a client's company menu.
 */
export const platformNavigation: ReadonlyArray<{ label: string; items: readonly Destination[] }> = [
  {
    label: 'Super admin',
    items: [
      { label: 'Dashboard', path: '/superadmin/overview', icon: 'grid', keywords: 'MRR revenue renewals platform overview', ownerOnly: true },
      { label: 'Companies', path: '/superadmin', icon: 'building', keywords: 'company directory workspaces onboarding' },
      { label: 'Super admins', path: '/superadmin/admins', icon: 'shield', keywords: 'add administrator platform staff', ownerOnly: true },
      { label: 'Subscriptions', path: '/superadmin/clients', icon: 'briefcase', keywords: 'clients tenants billing seats', ownerOnly: true },
      { label: 'Plans & modules', path: '/superadmin/plans', icon: 'layers', keywords: 'pricing subscription plan module matrix', ownerOnly: true },
      { label: 'Support & announcements', path: '/superadmin/support', icon: 'circle-help', keywords: 'tickets help announcements broadcast', ownerOnly: true },
      { label: 'Platform activity', path: '/superadmin/activity', icon: 'activity', keywords: 'audit log changes support access', ownerOnly: true },
    ],
  },
];

export const platformSearchDestinations: readonly Destination[] = [
  ...platformNavigation.flatMap((group) => group.items),
  { label: 'Onboard company', path: '/superadmin/companies/new', icon: 'plus', keywords: 'new company provision workspace' },
];
