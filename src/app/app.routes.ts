import { ChangeDetectionStrategy, Component } from '@angular/core';
import { brand } from './shared/brand';
import { Route, RouterLink, Routes } from '@angular/router';
import { searchDestinations } from './navigation';
import { ButtonDirective } from './shared/ui/ui-primitives';
import { ModuleUnavailableComponent, moduleGuard } from './platform/module-access';
import { companyAdminGuard, platformGuard, platformOwnerGuard, tenantSuperAdminGuard, workspaceGuard } from './auth/auth.guards';
import { designSystemPath } from './core/app-paths';

@Component({
  imports: [RouterLink, ButtonDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Page not found</h1>
    <p>This address is unavailable in {{ name }}.</p>
    <a appButton="primary" routerLink="/overview">Go to overview</a>
  `,
})
class NotFoundComponent {
  protected readonly name = brand.name;
}

const loadEmployees = () => import('./employees/employees.component').then((module) => module.EmployeesComponent);
const loadOperations = () => import('./operations/operations.component').then((module) => module.OperationsComponent);
const loadPlatform = () => import('./platform/platform.component').then((module) => module.PlatformComponent);
const loadCustomerAccount = () => import('./platform/customer-account.component').then((module) => module.CustomerAccountComponent);
const loadOnboarding = () => import('./platform/company-onboarding.component').then((module) => module.CompanyOnboardingComponent);
const loadCompanyDirectory = () => import('./platform/company-directory.component').then(module => module.CompanyDirectoryComponent);
const loadSuperAdmins = () => import('./platform/super-admins.component').then(module => module.SuperAdminsComponent);
const loadMasters = () => import('./masters/masters.component').then((module) => module.MastersComponent);

function operationRoute(path: string): Route {
  return {
    path,
    title: searchDestinations.find((item) => item.path === `/${path}`)?.label ?? 'HR workspace',
    data: { module: path },
    canActivate: [moduleGuard],
    loadComponent: loadOperations,
  };
}

const loadLogin = () => import('./auth/login.component').then((module) => module.LoginComponent);

export const routes: Routes = [
  // Company users start here; the workspace pages below redirect to it when nobody is signed in.
  { path: 'login', title: 'Sign in', data: { mode: 'client' }, loadComponent: loadLogin },
  // The two administrative portals have different identities and never share a sign-in route.
  { path: 'platform/login', title: 'Platform Owner sign-in', data: { mode: 'platform' }, loadComponent: loadLogin },
  { path: 'superadmin/login', title: 'Superadmin sign-in', data: { mode: 'superadmin' }, loadComponent: loadLogin },
  {
    path: designSystemPath.slice(1),
    title: 'Design System & Component Library',
    redirectTo: 'platform/design-system',
  },
  {
    path: 'platform',
    canActivateChild: [platformGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'overview' },
      { path: 'overview', title: 'Platform overview', loadComponent: () => import('./platform/platform-overview.component').then(module => module.PlatformOverviewComponent) },
      { path: 'accounts', title: 'Customer accounts', loadComponent: loadPlatform },
      { path: 'accounts/new', title: 'Add customer account', loadComponent: loadCustomerAccount },
      { path: 'accounts/:id', title: 'Customer account', loadComponent: loadCustomerAccount },
      { path: 'support', title: 'Support', loadComponent: () => import('./platform/support.component').then(module => module.SupportComponent) },
      { path: 'admins', title: 'Platform administrators', loadComponent: loadSuperAdmins },
      { path: 'design-system', title: 'Design System & Component Library', canActivate: [platformOwnerGuard], loadComponent: () => import('./design-system/design-system.component').then(module => module.DesignSystemComponent) },
      { path: ':section', title: 'Platform', loadComponent: loadPlatform },
    ],
  },
  {
    path: 'superadmin',
    canActivateChild: [tenantSuperAdminGuard],
    children: [
      { path: '', title: 'Companies', loadComponent: loadCompanyDirectory },
      { path: 'companies/new', title: 'Onboard company', loadComponent: loadOnboarding },
      { path: 'companies/:companyId', title: 'Company information', canActivate: [companyAdminGuard], loadComponent: loadOnboarding },
      // Legacy platform URLs intentionally leave the tenant portal rather than exposing platform data.
      { path: 'overview', redirectTo: '/platform/overview' },
      { path: 'support', redirectTo: '/platform/support' },
      { path: 'admins', redirectTo: '/platform/admins' },
      { path: 'clients/:id', redirectTo: '/platform/accounts/:id' },
      { path: 'clients', redirectTo: '/platform/accounts' },
    ],
  },
  {
    path: '',
    canActivateChild: [workspaceGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'overview' },
      { path: 'overview', title: 'Overview', loadComponent: () => import('./dashboard/dashboard.component').then((module) => module.DashboardComponent) },
      { path: 'employees', title: 'Employees', loadComponent: loadEmployees },
      { path: 'employees/new', title: 'Add employee', loadComponent: loadEmployees },
      { path: 'employees/:id', title: 'Employee profile', loadComponent: loadEmployees },
      ...['masters', 'masters/:catalog', 'masters/:catalog/:record'].map(path => ({ path, title: 'Company setup', loadComponent: loadMasters })),
      ...['attendance', 'payroll', 'approvals', 'compliance', 'finance', 'assets', 'people', 'self-service', 'reports', 'integrations', 'audit', 'data-entry', 'bulk-import', 'verification', 'shifts', 'onboarding', 'documents', 'exit', 'helpdesk', 'recruitment'].map(operationRoute),
      { path: 'attendance/register', title: 'Attendance register', data: { module: 'attendance' }, canActivate: [moduleGuard], loadComponent: () => import('./attendance/attendance-register.component').then(module => module.AttendanceRegisterComponent) },
      { path: 'leave', title: 'Leave', data: { module: 'leave' }, canActivate: [moduleGuard], loadComponent: () => import('./leave/leave.component').then(module => module.LeaveComponent) },
      { path: 'settings', title: 'Settings', loadComponent: () => import('./settings/settings.component').then(module => module.SettingsComponent) },
      { path: 'not-included/:module', title: 'Not in subscription', component: ModuleUnavailableComponent },
      { path: '**', title: 'Page not found', component: NotFoundComponent },
    ],
  },
];
