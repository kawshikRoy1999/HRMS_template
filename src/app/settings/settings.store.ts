import { Injectable, computed, inject, signal } from '@angular/core';
import { WorkspaceService } from '../shared/workspace.service';

export type Permission = 'view' | 'create' | 'edit' | 'delete' | 'approve' | 'export';
export const permissions: readonly Permission[] = ['view', 'create', 'edit', 'delete', 'approve', 'export'];
export type DataScope = 'Whole company' | 'Own branch' | 'Own department' | 'Own team' | 'Only self';
export const dataScopes: readonly DataScope[] = ['Whole company', 'Own branch', 'Own department', 'Own team', 'Only self'];

export const permissionModules: readonly { key: string; label: string; detail: string; allowed: readonly Permission[] }[] = [
  { key: 'employees', label: 'Employees', detail: 'Profiles, transfers, documents', allowed: permissions },
  { key: 'attendance', label: 'Attendance', detail: 'Register, corrections, month lock', allowed: permissions },
  { key: 'shifts', label: 'Shifts and roster', detail: 'Rosters and swaps', allowed: permissions },
  { key: 'leave', label: 'Leave and holidays', detail: 'Requests, balances, calendars', allowed: permissions },
  { key: 'onboarding', label: 'Onboarding', detail: 'Offers, checklists', allowed: permissions },
  { key: 'documents', label: 'Documents and letters', detail: 'Letters, uploads', allowed: permissions },
  { key: 'assets', label: 'Assets', detail: 'Issue and return', allowed: ['view', 'create', 'edit', 'delete', 'export'] },
  { key: 'claims', label: 'Claims', detail: 'Expenses and advances', allowed: ['view', 'create', 'approve', 'export'] },
  { key: 'exit', label: 'Exit', detail: 'Resignations, clearance', allowed: permissions },
  { key: 'helpdesk', label: 'Helpdesk', detail: 'Tickets', allowed: ['view', 'create', 'edit', 'approve', 'export'] },
  { key: 'reports', label: 'Reports', detail: 'Registers and exports', allowed: ['view', 'export'] },
  { key: 'settings', label: 'Settings', detail: 'Users, roles, workflows, security', allowed: ['view', 'edit'] },
];

export interface Role { id: string; name: string; description: string; builtIn: boolean; scope: DataScope; grants: Record<string, Permission[]> }
export interface WorkspaceUser {
  id: string;
  /** Optional employee record that this sign-in belongs to. One employee can have one sign-in per company. */
  employeeId?: string;
  name: string;
  email: string;
  roles: string[];
  scope: DataScope;
  signIn: 'Authenticator app' | 'Mobile OTP' | 'Password only';
  lastActive: string;
  status: 'Active' | 'Invited' | 'Disabled';
}
export interface WorkflowStep { approver: string; escalateAfterHours: number }
export interface Workflow { id: string; label: string; steps: WorkflowStep[]; autoApprove: boolean }
export interface SecurityPolicy {
  methods: { password: boolean; otp: boolean; google: boolean; microsoft: boolean };
  twoStep: 'Everyone' | 'Admins only' | 'Nobody';
  minLength: number; rotateDays: number; lockAfter: number; officeNetworkAdmins: boolean; geoFence: boolean; faceMatch: boolean;
}
interface SettingsState { roles: Role[]; users: WorkspaceUser[]; workflows: Workflow[]; security: SecurityPolicy }

export const approverOptions: readonly string[] = ['Reporting manager', 'Skip-level manager', 'Department head', 'Branch HR', 'HR admin', 'Finance', 'IT admin'];

const all = (allowed: readonly Permission[] = permissions) => Object.fromEntries(permissionModules.map(module => [module.key, module.allowed.filter(item => allowed.includes(item))]));

function seed(): SettingsState {
  return {
    roles: [
      { id: 'super-admin', name: 'Company administrator', description: 'Company-level owner. Every workspace module, users and settings; distinct from the customer-account Superadmin.', builtIn: true, scope: 'Whole company', grants: all() },
      { id: 'hr-admin', name: 'HR Admin', description: 'Runs HR end to end: people, time, leave, onboarding, exit.', builtIn: true, scope: 'Whole company', grants: { ...all(), settings: ['view'] } },
      { id: 'hr-executive', name: 'HR Executive', description: 'Branch HR. Day-to-day records, no settings.', builtIn: false, scope: 'Own branch', grants: { ...all(['view', 'create', 'edit', 'export']), settings: [], reports: ['view'] } },
      { id: 'manager', name: 'Manager', description: 'Approves leave, attendance and claims for their team.', builtIn: true, scope: 'Own team', grants: { employees: ['view'], attendance: ['view', 'approve'], shifts: ['view', 'approve'], leave: ['view', 'approve'], claims: ['view', 'approve'], reports: ['view'] } },
      { id: 'finance', name: 'Finance', description: 'Claims, advances and payroll inputs.', builtIn: true, scope: 'Whole company', grants: { claims: ['view', 'approve', 'export'], reports: ['view', 'export'], employees: ['view'] } },
      { id: 'employee', name: 'Employee', description: 'Self-service only: own profile, leave, attendance and claims.', builtIn: true, scope: 'Only self', grants: { employees: ['view'], attendance: ['view', 'create'], leave: ['view', 'create'], claims: ['view', 'create'], helpdesk: ['view', 'create'], documents: ['view'] } },
    ],
    users: [
      { id: 'u1', name: 'Ananya Sharma', email: 'ananya.sharma@acme.example', roles: ['super-admin'], scope: 'Whole company', signIn: 'Authenticator app', lastActive: 'Now', status: 'Active' },
      { id: 'u2', name: 'Priya Nair', email: 'priya.nair@acme.example', roles: ['hr-admin'], scope: 'Whole company', signIn: 'Authenticator app', lastActive: '12 min ago', status: 'Active' },
      { id: 'u3', name: 'Sneha Iyer', email: 'sneha.iyer@acme.example', roles: ['hr-executive', 'manager'], scope: 'Own branch', signIn: 'Mobile OTP', lastActive: 'Yesterday', status: 'Active' },
      { id: 'u4', name: 'Karan Malhotra', email: 'karan.malhotra@acme.example', roles: ['manager'], scope: 'Own team', signIn: 'Password only', lastActive: '3 days ago', status: 'Active' },
      { id: 'u5', name: 'Neha Kapoor', email: 'neha.kapoor@acme.example', roles: ['finance'], scope: 'Whole company', signIn: 'Password only', lastActive: '2 h ago', status: 'Active' },
      { id: 'u6', name: 'Leena Menon', email: 'leena.menon@acme.example', roles: ['hr-executive'], scope: 'Own branch', signIn: 'Password only', lastActive: '—', status: 'Invited' },
    ],
    workflows: [
      { id: 'leave', label: 'Leave request', autoApprove: false, steps: [{ approver: 'Reporting manager', escalateAfterHours: 48 }, { approver: 'Department head', escalateAfterHours: 48 }, { approver: 'HR admin', escalateAfterHours: 72 }] },
      { id: 'attendance', label: 'Attendance correction', autoApprove: false, steps: [{ approver: 'Reporting manager', escalateAfterHours: 24 }] },
      { id: 'shift-swap', label: 'Shift swap', autoApprove: false, steps: [{ approver: 'Reporting manager', escalateAfterHours: 24 }] },
      { id: 'claim', label: 'Expense claim', autoApprove: false, steps: [{ approver: 'Reporting manager', escalateAfterHours: 48 }, { approver: 'Finance', escalateAfterHours: 72 }] },
      { id: 'profile', label: 'Profile change', autoApprove: false, steps: [{ approver: 'Branch HR', escalateAfterHours: 48 }] },
      { id: 'asset', label: 'Asset request', autoApprove: false, steps: [{ approver: 'Reporting manager', escalateAfterHours: 48 }, { approver: 'IT admin', escalateAfterHours: 48 }] },
      { id: 'resignation', label: 'Resignation', autoApprove: false, steps: [{ approver: 'Reporting manager', escalateAfterHours: 72 }, { approver: 'Department head', escalateAfterHours: 72 }, { approver: 'HR admin', escalateAfterHours: 72 }] },
      { id: 'helpdesk', label: 'Helpdesk ticket', autoApprove: true, steps: [{ approver: 'Branch HR', escalateAfterHours: 24 }] },
    ],
    security: { methods: { password: true, otp: true, google: false, microsoft: false }, twoStep: 'Admins only', minLength: 10, rotateDays: 90, lockAfter: 5, officeNetworkAdmins: false, geoFence: true, faceMatch: false },
  };
}

/** Workspace settings for the signed-in client (users, roles, approval workflows, sign-in policy). Saved in this browser. */
@Injectable({ providedIn: 'root' })
export class SettingsStore {
  private readonly workspace = inject(WorkspaceService);
  private readonly revision = signal(0);
  private readonly key = computed(() => `hr-xpert.settings.v1.${this.workspace.client().id}`);

  readonly state = computed<SettingsState>(() => {
    this.revision();
    try {
      const saved = JSON.parse(localStorage.getItem(this.key()) ?? 'null') as Partial<SettingsState> | null;
      if (saved && Array.isArray(saved.roles) && Array.isArray(saved.users) && Array.isArray(saved.workflows) && saved.security) return saved as SettingsState;
    } catch {
      // Fall back to the demo settings.
    }
    return seed();
  });

  update(change: (state: SettingsState) => SettingsState): boolean {
    try {
      localStorage.setItem(this.key(), JSON.stringify(change(structuredClone(this.state()))));
      this.revision.update(value => value + 1);
      return true;
    } catch {
      return false;
    }
  }

  reset(): void {
    try { localStorage.removeItem(this.key()); } catch { /* nothing saved */ }
    this.revision.update(value => value + 1);
  }
}
