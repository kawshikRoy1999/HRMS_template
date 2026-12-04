import { afterNextRender, Component, computed, ElementRef, inject, Injector } from '@angular/core';
import { DatePipe } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { IconComponent } from '../shared/icon.component';
import { WorkspaceService } from '../shared/workspace.service';
import {
  branches,
  departments,
  DirectoryFilters,
  Employee,
  employeeCategories,
  employeeName,
  employeeStatuses,
  EmployeeStore,
} from './employee.store';
import { ButtonDirective, ControlDirective, PanelDirective, StatusComponent, StatusTone } from '../shared/ui/ui-primitives';
import { SearchFieldComponent, SelectFieldComponent } from '../shared/ui/ui-fields';
import { PaginationComponent, SortButtonComponent, TableFooterDirective, TableRegionComponent } from '../shared/ui/ui-table';

@Component({
  selector: 'app-employees',
  imports: [DatePipe, IconComponent, ReactiveFormsModule, RouterLink, ButtonDirective, ControlDirective, PanelDirective, StatusComponent, SearchFieldComponent, SelectFieldComponent, PaginationComponent, SortButtonComponent, TableFooterDirective, TableRegionComponent],
  templateUrl: './employees.component.html',
  styleUrl: './employees.component.css',
})
export class EmployeesComponent {
  private readonly directory = inject(EmployeeStore);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly formBuilder = inject(FormBuilder).nonNullable;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly params = toSignal(this.route.paramMap, { initialValue: this.route.snapshot.paramMap });
  private readonly workspace = inject(WorkspaceService);
  private readonly startingCompanyId = this.workspace.company().id;

  readonly company = this.workspace.company;
  readonly employees = this.directory.employees;
  readonly filters = this.directory.filters;
  readonly departments = departments;
  readonly statuses = employeeStatuses;
  readonly branches = branches;
  readonly categories = employeeCategories;
  readonly employeeName = employeeName;
  readonly pageSize = 8;
  readonly formMode = this.route.snapshot.routeConfig?.path?.split('/').at(-1) === 'new';
  readonly detailMode = computed(() => this.params().has('id'));
  readonly createdEmployeeId: unknown = this.router.getCurrentNavigation()?.extras.state?.['createdEmployeeId'];
  readonly employee = computed(() => this.employees().find(employee => employee.id === this.params().get('id')));
  readonly onboardingCount = computed(() => this.employees().filter(employee => employee.status === 'Onboarding').length);
  readonly activeCount = computed(() => this.employees().filter(employee => employee.status === 'Active').length);
  readonly hasFilters = computed(() => Boolean(this.filters().query || this.filters().status || this.filters().department));

  readonly matchingEmployees = computed(() => {
    const { query, status, department, sort, direction } = this.filters();
    const normalizedQuery = query.toLowerCase().trim().replace(/\s+/g, ' ');
    return this.employees().filter(employee => {
      const searchableText = [employeeName(employee), employee.id, employee.workEmail, employee.designation]
        .join(' ').toLowerCase();
      return searchableText.includes(normalizedQuery)
        && (!status || employee.status === status)
        && (!department || employee.department === department);
    }).sort((first, second) => {
      const result = sort === 'name'
        ? employeeName(first).localeCompare(employeeName(second))
        : first.dateOfJoining.localeCompare(second.dateOfJoining);
      return direction === 'asc' ? result : -result;
    });
  });

  readonly pageCount = computed(() => Math.max(1, Math.ceil(this.matchingEmployees().length / this.pageSize)));
  readonly pageStart = computed(() => (this.filters().page - 1) * this.pageSize);
  readonly pageEmployees = computed(() =>
    this.matchingEmployees().slice(this.pageStart(), this.pageStart() + this.pageSize),
  );

  readonly employeeForm = this.formBuilder.group({
    firstName: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(200)]],
    lastName: ['', Validators.maxLength(200)],
    workEmail: ['', [Validators.email, Validators.maxLength(254)]],
    designation: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(100)]],
    department: this.formBuilder.control<typeof departments[number] | ''>('', Validators.required),
    branch: this.formBuilder.control<typeof branches[number] | ''>('', Validators.required),
    category: this.formBuilder.control<typeof employeeCategories[number] | ''>('', Validators.required),
    dateOfJoining: ['', Validators.required],
  });

  search(event: Event): void {
    this.directory.updateFilters({ query: (event.target as HTMLInputElement).value });
  }

  changeStatus(event: Event): void {
    this.directory.updateFilters({ status: (event.target as HTMLSelectElement).value as DirectoryFilters['status'] });
  }

  changeDepartment(event: Event): void {
    this.directory.updateFilters({ department: (event.target as HTMLSelectElement).value as DirectoryFilters['department'] });
  }

  clearFilters(): void {
    this.directory.updateFilters({ query: '', status: '', department: '' });
  }

  sortBy(sort: DirectoryFilters['sort']): void {
    const current = this.filters();
    this.directory.updateFilters({ sort, direction: current.sort === sort && current.direction === 'asc' ? 'desc' : 'asc' });
  }

  sortState(sort: DirectoryFilters['sort']): 'ascending' | 'descending' | null {
    const current = this.filters();
    if (current.sort !== sort) return null;
    return current.direction === 'asc' ? 'ascending' : 'descending';
  }

  statusTone(status: Employee['status']): StatusTone {
    if (status === 'Active') return 'green';
    return status === 'On leave' ? 'amber' : 'violet';
  }

  goToPage(page: number): void {
    this.directory.updateFilters({ page: Math.min(this.pageCount(), Math.max(1, page)) });
  }

  employeeInitials(employee: Employee): string {
    return `${employee.firstName.charAt(0)}${employee.lastName.charAt(0)}`.toUpperCase();
  }

  avatarTone(employee: Employee): number {
    return Number(employee.id.slice(4)) % 6;
  }

  exportEmployees(): void {
    const csvCell = (value: string) => {
      const safeValue = /^[\s]*[=+\-@]/.test(value) ? `'${value}` : value;
      return `"${safeValue.replaceAll('"', '""')}"`;
    };
    const rows = [
      ['Employee code', 'Name', 'Work email', 'Designation', 'Department', 'Branch', 'Date joined', 'Status'],
      ...this.matchingEmployees().map(employee => [
        employee.id, employeeName(employee), employee.workEmail, employee.designation,
        employee.department, employee.branch, employee.dateOfJoining, employee.status,
      ]),
    ];
    const csv = rows.map(row => row.map(csvCell).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
    const link = this.host.nativeElement.ownerDocument.createElement('a');
    link.href = url;
    link.download = `${this.company().id}-employees.csv`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  invalid(field: keyof typeof this.employeeForm.controls): boolean {
    const control = this.employeeForm.controls[field];
    return control.invalid && control.touched;
  }

  saveEmployee(): void {
    if (this.company().id !== this.startingCompanyId) return;

    this.employeeForm.markAllAsTouched();
    const input = this.employeeForm.getRawValue();
    const { department, branch, category } = input;
    const workEmail = input.workEmail.trim();
    if (workEmail && this.employees().some(employee => employee.workEmail.toLowerCase() === workEmail.toLowerCase())) {
      this.employeeForm.controls.workEmail.setErrors({ duplicate: true });
    }
    if (this.employeeForm.invalid || !department || !branch || !category) {
      afterNextRender(() => {
        this.host.nativeElement.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
      }, { injector: this.injector });
      return;
    }

    const employee = this.directory.addEmployee({
      ...input,
      firstName: input.firstName.trim(),
      lastName: input.lastName.trim(),
      designation: input.designation.trim(),
      workEmail,
      department,
      branch,
      category,
    });
    this.employeeForm.reset();
    void this.router.navigate(['/employees', employee.id], { state: { createdEmployeeId: employee.id } });
  }
}
