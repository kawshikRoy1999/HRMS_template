import { afterNextRender, Component, computed, ElementRef, inject, Injector, signal, viewChild } from '@angular/core';
import { DatePipe } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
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
  OrganizationAssignment,
} from './employee.store';
import { ButtonDirective, ControlDirective, DialogDirective, IconButtonDirective, PanelDirective, StatusComponent, StatusTone } from '../shared/ui/ui-primitives';
import { SearchFieldComponent, SelectFieldComponent } from '../shared/ui/ui-fields';
import { PaginationComponent, SortButtonComponent, TableFooterDirective, TableRegionComponent } from '../shared/ui/ui-table';

@Component({
  selector: 'app-employees',
  imports: [DatePipe, IconComponent, ReactiveFormsModule, RouterLink, ButtonDirective, ControlDirective, DialogDirective, IconButtonDirective, PanelDirective, StatusComponent, SearchFieldComponent, SelectFieldComponent, PaginationComponent, SortButtonComponent, TableFooterDirective, TableRegionComponent],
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

  private readonly assignmentDialog = viewChild<ElementRef<HTMLDialogElement>>('assignmentDialog');
  readonly today = localDate(new Date());
  readonly assignmentFeedback = signal('');
  readonly reportingOptions = computed(() => this.employees().filter(employee => employee.id !== this.employee()?.id));
  readonly assignmentHistory = computed<OrganizationAssignment[]>(() => {
    const person = this.employee();
    if (!person) return [];
    return person.assignments?.length ? person.assignments : [{
      applicableFrom: person.dateOfJoining, branch: person.branch, department: person.department,
      designation: person.designation, reportingTo: person.reportingTo ?? '', recordedOn: person.dateOfJoining,
    }];
  });

  readonly assignmentForm = this.formBuilder.group({
    applicableFrom: ['', [Validators.required, (control: AbstractControl): ValidationErrors | null => {
      const joined = this.employee()?.dateOfJoining;
      return control.value && joined && control.value < joined ? { beforeJoining: true } : null;
    }]],
    branch: this.formBuilder.control<typeof branches[number] | ''>('', Validators.required),
    department: this.formBuilder.control<typeof departments[number] | ''>('', Validators.required),
    designation: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(100)]],
    reportingTo: [''],
  });

  /** Backdated when the date precedes today or the latest recorded change — payroll may need a rerun. */
  readonly assignmentDate = signal('');
  readonly backdated = computed(() => {
    const date = this.assignmentDate();
    const latest = this.assignmentHistory()[0]?.applicableFrom ?? '';
    return Boolean(date) && (date < this.today || date < latest);
  });

  openAssignment(): void {
    const person = this.employee();
    if (!person) return;
    this.assignmentFeedback.set('');
    this.assignmentForm.reset({
      applicableFrom: this.today, branch: person.branch, department: person.department,
      designation: person.designation, reportingTo: person.reportingTo ?? '',
    });
    this.assignmentDate.set(this.today);
    this.assignmentDialog()?.nativeElement.showModal();
  }

  closeAssignment(): void {
    this.assignmentDialog()?.nativeElement.close();
  }

  assignmentInvalid(field: keyof typeof this.assignmentForm.controls): boolean {
    const control = this.assignmentForm.controls[field];
    return control.invalid && control.touched;
  }

  saveAssignment(): void {
    const person = this.employee();
    this.assignmentForm.markAllAsTouched();
    const { applicableFrom, branch, department, designation, reportingTo } = this.assignmentForm.getRawValue();
    if (!person || this.assignmentForm.invalid || !branch || !department) {
      afterNextRender(() => {
        this.assignmentDialog()?.nativeElement.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
      }, { injector: this.injector });
      return;
    }
    this.directory.changeAssignment(person.id, { applicableFrom, branch, department, designation: designation.trim(), reportingTo }, this.today);
    const when = applicableFrom > this.today ? 'will apply from' : 'applies from';
    this.assignmentFeedback.set(`The organization change ${when} ${formatDate(applicableFrom)}.`);
    this.closeAssignment();
  }

  reportingName(id: string): string {
    const person = this.employees().find(employee => employee.id === id);
    return person ? `${employeeName(person)} (${person.id})` : '';
  }

  assignmentState(assignment: OrganizationAssignment): 'Scheduled' | 'Current' | 'Previous' {
    if (assignment.applicableFrom > this.today) return 'Scheduled';
    const current = this.assignmentHistory().find(item => item.applicableFrom <= this.today);
    return current === assignment ? 'Current' : 'Previous';
  }

  assignmentTone(state: 'Scheduled' | 'Current' | 'Previous'): StatusTone {
    return state === 'Current' ? 'success' : state === 'Scheduled' ? 'brand' : 'neutral';
  }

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
    if (status === 'Active') return 'success';
    return status === 'On leave' ? 'warning' : 'brand';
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

function localDate(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function formatDate(date: string): string {
  return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`));
}
