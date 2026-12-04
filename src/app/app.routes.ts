import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Route, RouterLink, Routes } from '@angular/router';
import { searchDestinations } from './navigation';
import { ButtonDirective } from './shared/ui/ui-primitives';
import { ModuleUnavailableComponent, moduleGuard } from './platform/module-access';

@Component({
  imports: [RouterLink, ButtonDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Page not found</h1>
    <p>This address is unavailable in HR Xpert.</p>
    <a appButton="primary" routerLink="/overview">Go to overview</a>
  `,
})
class NotFoundComponent {}

const loadEmployees = () => import('./employees/employees.component').then((module) => module.EmployeesComponent);
const loadOperations = () => import('./operations/operations.component').then((module) => module.OperationsComponent);
const loadPlatform = () => import('./platform/platform.component').then((module) => module.PlatformComponent);
const loadClient = () => import('./platform/client.component').then((module) => module.ClientComponent);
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

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'overview' },
  { path: 'overview', title: 'Overview', loadComponent: () => import('./dashboard/dashboard.component').then((module) => module.DashboardComponent) },
  { path: 'employees', title: 'Employees', loadComponent: loadEmployees },
  { path: 'employees/new', title: 'Add employee', loadComponent: loadEmployees },
  { path: 'employees/:id', title: 'Employee profile', loadComponent: loadEmployees },
  ...['masters', 'masters/:catalog', 'masters/:catalog/:record'].map(path => ({ path, title: 'Master data', loadComponent: loadMasters })),
  ...['attendance', 'leave', 'payroll', 'approvals', 'compliance', 'finance', 'assets', 'people', 'self-service', 'reports', 'settings', 'integrations', 'audit', 'data-entry', 'bulk-import', 'verification'].map(operationRoute),
  { path: 'platform', title: 'Client administration', loadComponent: loadPlatform },
  { path: 'platform/:section', title: 'Client administration', loadComponent: loadPlatform },
  { path: 'platform/clients/new', title: 'Add client', loadComponent: loadClient },
  { path: 'platform/clients/:id', title: 'Client', loadComponent: loadClient },
  { path: 'not-included/:module', title: 'Not in subscription', component: ModuleUnavailableComponent },
  { path: '**', title: 'Page not found', component: NotFoundComponent },
];
