import { ChangeDetectionStrategy, Component } from '@angular/core';
import { brand } from './shared/brand';
import { Route, RouterLink, Routes } from '@angular/router';
import { searchDestinations } from './navigation';
import { ButtonDirective } from './shared/ui/ui-primitives';
import { ModuleUnavailableComponent, moduleGuard } from './platform/module-access';
import { companyAdminGuard, platformOwnerGuard, superAdminGuard, workspaceGuard } from './auth/auth.guards';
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
const loadClient = () => import('./platform/client.component').then((module) => module.ClientComponent);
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
  // Super admin console: its own sign-in and its own guard. Company sign-ins never open it.
  { path: 'superadmin/login', title: 'Super admin sign-in', data: { mode: 'superadmin' }, loadComponent: loadLogin },
  {
    path: designSystemPath.slice(1),
    title: 'Design System & Component Library',
    canActivate: [superAdminGuard, platformOwnerGuard],
    loadComponent: () => import('./design-system/design-system.component').then(module => module.DesignSystemComponent),
  },
  {
    path: 'superadmin',
    canActivateChild: [superAdminGuard],
    children: [
      { path: '', title: 'Companies', loadComponent: loadCompanyDirectory },
      { path: 'companies/new', title: 'Onboard company', loadComponent: loadOnboarding },
      { path: 'companies/:companyId', title: 'Company information', canActivate: [companyAdminGuard], loadComponent: loadOnboarding },
      { path: 'overview', title: 'Platform overview', canActivate: [platformOwnerGuard], loadComponent: () => import('./platform/platform-overview.component').then(module => module.PlatformOverviewComponent) },
      { path: 'support', title: 'Support', canActivate: [platformOwnerGuard], loadComponent: () => import('./platform/support.component').then(module => module.SupportComponent) },
      { path: 'admins', title: 'Super admins', canActivate: [platformOwnerGuard], loadComponent: loadSuperAdmins },
      { path: 'clients/new', redirectTo: '/superadmin/companies/new' },
      { path: 'clients/:id/companies/new', redirectTo: '/superadmin/companies/new' },
      { path: 'clients/:id/companies/:companyId', redirectTo: '/superadmin/companies/:companyId' },
      { path: 'clients/:id', title: 'Subscription', canActivate: [platformOwnerGuard], loadComponent: loadClient },
      { path: ':section', title: 'Super admin', canActivate: [platformOwnerGuard], loadComponent: loadPlatform },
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
