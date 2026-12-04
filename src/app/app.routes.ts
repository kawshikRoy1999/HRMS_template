import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Route, RouterLink, Routes } from '@angular/router';
import { searchDestinations } from './navigation';
import { ButtonDirective } from './shared/ui/ui-primitives';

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
const loadMasters = () => import('./masters/masters.component').then((module) => module.MastersComponent);

function operationRoute(path: string): Route {
  return {
    path,
    title: searchDestinations.find((item) => item.path === `/${path}`)?.label ?? 'HR workspace',
    data: { module: path },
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
  { path: '**', title: 'Page not found', component: NotFoundComponent },
];
