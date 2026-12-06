import { designSystemPath } from './core/app-paths';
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
      { label: 'Design system', path: designSystemPath, icon: 'layers', keywords: 'components tokens colors patterns', ownerOnly: true },
    ],
  },
];

export const platformSearchDestinations: readonly Destination[] = [
  ...platformNavigation.flatMap((group) => group.items),
  { label: 'Onboard company', path: '/superadmin/companies/new', icon: 'plus', keywords: 'new company provision workspace' },
];
