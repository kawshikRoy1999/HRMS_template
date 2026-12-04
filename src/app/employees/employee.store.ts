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

/** Value of one Employee Master field. `checkboxes` fields store a string array. */
export type EmployeeFieldValue = string | boolean | string[];
export type EmployeeDetails = Record<string, EmployeeFieldValue>;

export interface SalaryHeadAmount {
  head: string;
  amount: number;
}

/** One effective-dated salary structure (Employee Master → Salary Structure). */
export interface SalaryStructure {
  applicableFrom: string;
  settings: EmployeeDetails;
  earnings: SalaryHeadAmount[];
  deductions: SalaryHeadAmount[];
  recordedOn: string;
}

export interface EmployeeDocument {
  id: string;
  particulars: string;
  fileName: string;
  fileType: string;
  /** Data URL of the attached file; empty when only the particulars are recorded. */
  dataUrl: string;
  uploadedOn: string;
  /** Uploaded from ESS and waiting for HR approval. */
  pendingApproval?: boolean;
}

export interface EmployeeRow {
  id: string;
  values: EmployeeDetails;
}

export interface Employee extends EmployeeInput {
  id: string;
  status: EmployeeStatus;
  reportingTo?: string;
  // Effective-dated organization changes, newest first (Employee Master → Organization → Employee Details).
  assignments?: OrganizationAssignment[];
  /** Personal and organization fields from the Employee Master schema. */
  details?: EmployeeDetails;
  /** Salary structures, newest Applicable From first. */
  salaryStructures?: SalaryStructure[];
  documentFileNo?: string;
  documents?: EmployeeDocument[];
  previousEmployers?: EmployeeRow[];
  family?: EmployeeRow[];
}

/** Fields of Employee that the Employee Master tabs may change directly. */
export type EmployeePatch = Partial<Pick<Employee,
  'firstName' | 'lastName' | 'workEmail' | 'category' | 'dateOfJoining' | 'details' | 'salaryStructures'
  | 'documentFileNo' | 'documents' | 'previousEmployers' | 'family'>>;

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

  readonly employees = computed(() => this.list(this.workspace.company().id));
  readonly filters = this.directoryState.asReadonly();

  /** Employees of any company (used for seat counts). Companies added later start empty. */
  list(companyId: string): Employee[] {
    return this.records()[companyId] ?? this.readEmployees(companyId, []);
  }

  /** Employee records that use a licensed seat across the given companies. */
  seatsUsed(companyIds: readonly string[]): number {
    return companyIds.reduce((total, id) => total + this.list(id).length, 0);
  }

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
    this.save(companyId, [...current, employee]);
    return employee;
  }

  /** Adds several employees to any company (onboarding import). Returns how many were added. */
  importEmployees(companyId: string, inputs: readonly EmployeeInput[]): number {
    const current = this.list(companyId);
    let next = Math.max(1000, ...current.map(employee => Number(employee.id.slice(4)) || 0));
    const added: Employee[] = inputs.map(input => ({ ...input, id: `EMP-${++next}`, status: 'Onboarding' }));
    this.save(companyId, [...current, ...added]);
    return added.length;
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
    this.save(companyId, current.map(employee => employee.id === employeeId ? updatedEmployee : employee));
    return updatedEmployee;
  }

  /** Saves Employee Master edits. `details` is merged so each tab can save its own fields. */
  updateEmployee(employeeId: string, patch: EmployeePatch): Employee | undefined {
    const companyId = this.workspace.company().id;
    const current = this.employees();
    const existing = current.find(employee => employee.id === employeeId);
    if (!existing) return undefined;
    const updatedEmployee: Employee = {
      ...existing, ...patch,
      details: patch.details ? { ...existing.details, ...patch.details } : existing.details,
    };
    this.save(companyId, current.map(employee => employee.id === employeeId ? updatedEmployee : employee));
    return updatedEmployee;
  }

  deleteEmployee(employeeId: string): boolean {
    const companyId = this.workspace.company().id;
    const current = this.employees();
    if (!current.some(employee => employee.id === employeeId)) return false;
    this.save(companyId, current.filter(employee => employee.id !== employeeId));
    return true;
  }

  private save(companyId: string, updated: Employee[]): void {
    try {
      localStorage.setItem(this.storageKey(companyId), JSON.stringify(updated));
    } catch {
      // The demo remains usable when browser storage is unavailable (or a file attachment is too large).
    }
    this.records.update(records => ({ ...records, [companyId]: updated }));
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
