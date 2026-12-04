import { computed, inject, Injectable, linkedSignal, signal } from '@angular/core';
import { WorkspaceService } from '../shared/workspace.service';

export const departments = ['Engineering', 'Finance', 'Human Resources', 'Operations', 'Product', 'Sales'] as const;
export const employeeCategories = ['Full-time', 'Part-time', 'Contract'] as const;
export const employeeStatuses = ['Active', 'On leave', 'Onboarding'] as const;
export const branches = ['Bengaluru', 'Hyderabad', 'Mumbai', 'New Delhi'] as const;

type EmployeeStatus = typeof employeeStatuses[number];
type EmployeeCategory = typeof employeeCategories[number];
type Department = typeof departments[number];
type Branch = typeof branches[number];

export interface EmployeeInput {
  firstName: string;
  lastName: string;
  workEmail: string;
  designation: string;
  department: Department;
  branch: Branch;
  category: EmployeeCategory;
  dateOfJoining: string;
}

export interface OrganizationAssignment {
  applicableFrom: string;
  branch: Branch;
  department: Department;
  designation: string;
  reportingTo: string;
  recordedOn: string;
}

export interface Employee extends EmployeeInput {
  id: string;
  status: EmployeeStatus;
  reportingTo?: string;
  // Effective-dated organization changes, newest first (Employee Master → Organization → Employee Details).
  assignments?: OrganizationAssignment[];
}

export interface DirectoryFilters {
  query: string;
  status: '' | EmployeeStatus;
  department: '' | Department;
  sort: 'name' | 'dateOfJoining';
  direction: 'asc' | 'desc';
  page: number;
}

const initialFilters: DirectoryFilters = {
  query: '',
  status: '',
  department: '',
  sort: 'name',
  direction: 'asc',
  page: 1,
};

const acmeEmployees: Employee[] = [
  sample('EMP-1001', 'Priya', 'Sharma', 'HR Business Partner', 'Human Resources', 'Bengaluru', '2023-04-10', 'Active'),
  sample('EMP-1002', 'Arjun', 'Mehta', 'Engineering Manager', 'Engineering', 'Bengaluru', '2022-07-18', 'Active'),
  sample('EMP-1003', 'Sneha', 'Patel', 'Payroll Specialist', 'Finance', 'Mumbai', '2024-02-05', 'Active'),
  sample('EMP-1004', 'Rohan', 'Gupta', 'Operations Lead', 'Operations', 'New Delhi', '2022-09-12', 'Active'),
  sample('EMP-1005', 'Kavya', 'Iyer', 'Product Designer', 'Product', 'Bengaluru', '2024-08-19', 'On leave'),
  sample('EMP-1006', 'Vikram', 'Singh', 'Account Executive', 'Sales', 'Mumbai', '2023-06-01', 'Active'),
  sample('EMP-1007', 'Ananya', 'Rao', 'Software Engineer', 'Engineering', 'Hyderabad', '2025-01-13', 'Active'),
  sample('EMP-1008', 'Neha', 'Kapoor', 'People Operations Associate', 'Human Resources', 'New Delhi', '2024-11-04', 'Active'),
  sample('EMP-1009', 'Aditya', 'Menon', 'Product Manager', 'Product', 'Bengaluru', '2023-08-07', 'Active'),
  sample('EMP-1010', 'Isha', 'Desai', 'Finance Analyst', 'Finance', 'Mumbai', '2024-05-06', 'On leave'),
  sample('EMP-1011', 'Rahul', 'Verma', 'Operations Coordinator', 'Operations', 'New Delhi', '2026-11-30', 'Onboarding'),
  sample('EMP-1012', 'Meera', 'Nair', 'Frontend Developer', 'Engineering', 'Hyderabad', '2026-11-30', 'Onboarding'),
];

const northstarEmployees: Employee[] = [
  sample('EMP-2001', 'Aditi', 'Bose', 'Talent Partner', 'Human Resources', 'Mumbai', '2023-03-20', 'Active', 'northstar'),
  sample('EMP-2002', 'Dev', 'Reddy', 'Account Executive', 'Sales', 'Hyderabad', '2024-01-08', 'Active', 'northstar'),
  sample('EMP-2003', 'Sana', 'Khan', 'Finance Associate', 'Finance', 'New Delhi', '2026-11-30', 'Onboarding', 'northstar'),
];

function sample(
  id: string,
  firstName: string,
  lastName: string,
  designation: string,
  department: Department,
  branch: Branch,
  dateOfJoining: string,
  status: EmployeeStatus,
  domain = 'acme',
): Employee {
  return {
    id, firstName, lastName, designation, department, branch, dateOfJoining, status,
    category: 'Full-time',
    workEmail: `${firstName.toLowerCase()}.${lastName.toLowerCase()}@${domain}.example`,
  };
}

export function employeeName(employee: EmployeeInput): string {
  return employee.lastName ? `${employee.firstName} ${employee.lastName}` : employee.firstName;
}

@Injectable({ providedIn: 'root' })
export class EmployeeStore {
  private readonly workspace = inject(WorkspaceService);
  private readonly records = signal<Record<string, Employee[]>>({
    acme: this.readEmployees('acme', acmeEmployees),
    northstar: this.readEmployees('northstar', northstarEmployees),
  });
  private readonly directoryState = linkedSignal({
    source: () => this.workspace.company().id,
    computation: () => initialFilters,
  });

  readonly employees = computed(() => this.records()[this.workspace.company().id] ?? []);
  readonly filters = this.directoryState.asReadonly();

  updateFilters(patch: Partial<DirectoryFilters>): void {
    this.directoryState.update(filters => ({ ...filters, page: 1, ...patch }));
  }

  addEmployee(input: EmployeeInput): Employee {
    const companyId = this.workspace.company().id;
    const current = this.employees();
    const nextCode = Math.max(companyId === 'northstar' ? 2000 : 1000, ...current.map(employee =>
      Number(employee.id.slice(4)),
    )) + 1;
    const employee: Employee = { ...input, id: `EMP-${nextCode}`, status: 'Onboarding' };
    const updated = [...current, employee];
    try {
      localStorage.setItem(this.storageKey(companyId), JSON.stringify(updated));
    } catch {
      // The demo remains usable when browser storage is unavailable.
    }
    this.records.update(records => ({ ...records, [companyId]: updated }));
    return employee;
  }

  /** Records an effective-dated organization change. The current assignment follows the latest change already in effect. */
  changeAssignment(employeeId: string, change: Omit<OrganizationAssignment, 'recordedOn'>, today: string): Employee | undefined {
    const companyId = this.workspace.company().id;
    const current = this.employees();
    const existing = current.find(employee => employee.id === employeeId);
    if (!existing) return undefined;
    const baseline: OrganizationAssignment = {
      applicableFrom: existing.dateOfJoining, branch: existing.branch, department: existing.department,
      designation: existing.designation, reportingTo: existing.reportingTo ?? '', recordedOn: existing.dateOfJoining,
    };
    const history = (existing.assignments?.length ? existing.assignments : [baseline])
      .filter(assignment => assignment.applicableFrom !== change.applicableFrom);
    const assignments = [{ ...change, recordedOn: today }, ...history]
      .sort((first, second) => second.applicableFrom.localeCompare(first.applicableFrom));
    const effective = assignments.find(assignment => assignment.applicableFrom <= today) ?? assignments.at(-1)!;
    const updatedEmployee: Employee = {
      ...existing, assignments,
      branch: effective.branch, department: effective.department, designation: effective.designation, reportingTo: effective.reportingTo,
    };
    const updated = current.map(employee => employee.id === employeeId ? updatedEmployee : employee);
    try {
      localStorage.setItem(this.storageKey(companyId), JSON.stringify(updated));
    } catch {
      // The demo remains usable when browser storage is unavailable.
    }
    this.records.update(records => ({ ...records, [companyId]: updated }));
    return updatedEmployee;
  }

  private readEmployees(companyId: string, fallback: Employee[]): Employee[] {
    try {
      const stored = localStorage.getItem(this.storageKey(companyId));
      const parsed: unknown = stored === null ? null : JSON.parse(stored);
      return Array.isArray(parsed) ? parsed : fallback;
    } catch {
      return fallback;
    }
  }

  private storageKey(companyId: string): string {
    return `hr-xpert.employees.v1.${companyId}`;
  }
}
