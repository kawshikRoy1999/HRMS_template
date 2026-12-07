export interface Destination {
  readonly label: string;
  readonly path: string;
  readonly icon: string;
  readonly keywords?: string;
  readonly ownerOnly?: boolean;
}

/** Phase 1 demo menu: Core HR first, then the initial-rollout modules. Later-release and Phase 2 modules stay hidden. */
export const navigation: ReadonlyArray<{ label: string; items: readonly Destination[] }> = [
  {
    label: 'Core HR',
    items: [
      { label: 'Overview', path: '/overview', icon: 'grid', keywords: 'home dashboard metrics' },
      { label: 'Employees', path: '/employees', icon: 'users', keywords: 'employee directory lifecycle organization' },
      { label: 'Attendance', path: '/attendance', icon: 'clock', keywords: 'time punch regularisation register monthly closing' },
      { label: 'Leave', path: '/leave', icon: 'calendar', keywords: 'absence vacation balance holiday policy' },
      { label: 'Shifts & roster', path: '/shifts', icon: 'repeat', keywords: 'roster shift swap rotation' },
      { label: 'Approvals', path: '/approvals', icon: 'clipboard-check', keywords: 'reviews requests pending workflow' },
      { label: 'Self-service', path: '/self-service', icon: 'user', keywords: 'ESS employee manager portal' },
      { label: 'Reports', path: '/reports', icon: 'chart', keywords: 'analytics dashboards downloads' },
    ],
  },
  {
    label: 'People ops',
    items: [
      { label: 'Recruitment', path: '/recruitment', icon: 'briefcase', keywords: 'hiring job openings candidates interviews requisition' },
      { label: 'Onboarding', path: '/onboarding', icon: 'user-plus', keywords: 'new joiner offer pre-joining checklist' },
      { label: 'Documents', path: '/documents', icon: 'file-text', keywords: 'letters documents acknowledgement vault' },
      { label: 'Exit', path: '/exit', icon: 'log-out', keywords: 'resignation clearance exit interview' },
      { label: 'Assets', path: '/assets', icon: 'box', keywords: 'inventory allocation return recovery' },
      { label: 'Helpdesk', path: '/helpdesk', icon: 'circle-help', keywords: 'tickets queries SLA' },
    ],
  },
];

export const settingsDestination: Destination = { label: 'Settings', path: '/settings', icon: 'settings', keywords: 'master data company roles access security administration' };
export const mastersDestination: Destination = { label: 'Company setup', path: '/masters', icon: 'building', keywords: 'catalog setup company branch division department designation grade category bank currency leave shift salary statutory' };

export const searchDestinations: readonly Destination[] = [
  ...navigation.flatMap((group) => group.items),
  { label: 'Add employee', path: '/employees/new', icon: 'user-plus', keywords: 'create hire onboarding' },
  { label: 'Attendance register', path: '/attendance/register', icon: 'clock', keywords: 'attendance sheet muster roll monthly closing register' },
  mastersDestination,
  settingsDestination,
  { label: 'Integrations', path: '/integrations', icon: 'building', keywords: 'import biometric sync endpoint' },
  { label: 'Bulk import utilities', path: '/bulk-import', icon: 'download', keywords: 'excel import masters employee salary structure increment update' },
  { label: 'Verification checklist', path: '/verification', icon: 'check-circle', keywords: 'acceptance test UAT checklist go-live' },
  { label: 'Audit log', path: '/audit', icon: 'file-text', keywords: 'audit security activity events' },
];

/**
 * Platform Owner console. Kept apart from both customer Superadmins and company workspaces.
 */
export const platformNavigation: ReadonlyArray<{ label: string; items: readonly Destination[] }> = [
  {
    label: 'Platform Owner',
    items: [
      { label: 'Dashboard', path: '/platform/overview', icon: 'grid', keywords: 'MRR revenue renewals platform overview' },
      { label: 'Customer accounts', path: '/platform/accounts', icon: 'building', keywords: 'tenants customer account companies superadmins' },
      { label: 'Platform team', path: '/platform/admins', icon: 'shield', keywords: 'administrator platform staff' },
      { label: 'Plans & modules', path: '/platform/plans', icon: 'layers', keywords: 'pricing subscription plan module matrix' },
      { label: 'Support & announcements', path: '/platform/support', icon: 'circle-help', keywords: 'tickets help announcements broadcast' },
      { label: 'Platform activity', path: '/platform/activity', icon: 'activity', keywords: 'audit log changes support access' },
      { label: 'Design system', path: '/platform/design-system', icon: 'layers', keywords: 'components tokens colors patterns', ownerOnly: true },
    ],
  },
];

export const platformSearchDestinations: readonly Destination[] = [
  ...platformNavigation.flatMap((group) => group.items),
];

/** Customer-account portal. A Superadmin can only see companies belonging to their own account. */
export const superadminNavigation: ReadonlyArray<{ label: string; items: readonly Destination[] }> = [
  {
    label: 'Superadmin',
    items: [
      { label: 'Companies', path: '/superadmin', icon: 'building', keywords: 'company directory independent plans seats subscriptions' },
      { label: 'Onboard company', path: '/superadmin/companies/new', icon: 'plus', keywords: 'new company plan seats billing subscription' },
    ],
  },
];

export const superadminSearchDestinations: readonly Destination[] = [
  ...superadminNavigation.flatMap((group) => group.items),
];
