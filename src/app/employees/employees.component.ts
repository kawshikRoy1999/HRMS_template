import { AlertComponent } from '../shared/ui/ui-alert';
import { DataTableComponent } from '../shared/ui/ui-data-table';
import { pageCount, pageOffset } from '../shared/ui/pagination';
import { afterNextRender, Component, computed, ElementRef, inject, Injector, signal, viewChild } from '@angular/core';
import { brand } from '../shared/brand';
import { DatePipe } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, FormBuilder, FormsModule, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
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
  EmployeeRow,
  OrganizationAssignment,
} from './employee.store';
import { ButtonDirective, ControlDirective, DialogDirective, PanelDirective, StatusComponent, StatusTone, PageHeaderDirective } from '../shared/ui/ui-primitives';
import { DatePickerComponent, SearchFieldComponent, SelectFieldComponent, SelectOptionsComponent } from '../shared/ui/ui-fields';
import { PaginationComponent, SortButtonComponent, TableFooterDirective } from '../shared/ui/ui-table';
import { EmployeeFieldGroup, EmployeeRowSchema, EmployeeTabId, employeeTabs, familySchema, organizationGroups, personalGroups, previousEmployerSchema, requiredFields } from './master/employee-master.schema';
import { displayValue, hasValue, readEmployeeField } from './master/employee-fields';
import { formatDate } from '../core/date-format';
import { FindItem, RecordAction, RecordToolbarComponent } from '../shared/ui/ui-record-toolbar';
import { downloadCsv, printDocument } from '../shared/record-output';
import { EmployeeFieldTabComponent } from './master/employee-field-tab.component';
import { SalaryStructureComponent } from './master/salary-structure.component';
import { EmployeeDocumentsComponent } from './master/employee-documents.component';
import { EmployeeRowsComponent } from './master/employee-rows.component';

@Component({
  selector: 'app-employees',
  imports: [AlertComponent, PageHeaderDirective, FormsModule, SelectOptionsComponent, DatePipe, IconComponent, ReactiveFormsModule, RouterLink, ButtonDirective, ControlDirective, DialogDirective, PanelDirective, StatusComponent, DatePickerComponent, SearchFieldComponent, SelectFieldComponent, PaginationComponent, SortButtonComponent, TableFooterDirective, DataTableComponent, EmployeeFieldTabComponent, EmployeeDocumentsComponent, EmployeeRowsComponent, RecordToolbarComponent, SalaryStructureComponent],
  templateUrl: './employees.component.html',
  styleUrl: './employees.component.css',
})
export class EmployeesComponent {
  private readonly directory = inject(EmployeeStore);
  private readonly route = inject(ActivatedRoute);
  protected readonly router = inject(Router);
  private readonly formBuilder = inject(FormBuilder).nonNullable;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly params = toSignal(this.route.paramMap, { initialValue: this.route.snapshot.paramMap });
  private readonly workspace = inject(WorkspaceService);
  private readonly startingCompanyId = this.workspace.company().id;

  readonly brandName = brand.name;
  readonly company = this.workspace.company;
  /** Licensed seats are counted across all of the client's companies. */
  readonly seats = computed(() => {
    const client = this.workspace.client();
    const used = this.directory.seatsUsed(client.companies.map(company => company.id));
    return { used, licensed: client.seats, full: used >= client.seats, clientName: client.name };
  });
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

  readonly pageCount = computed(() => pageCount(this.matchingEmployees().length, this.pageSize));
  readonly pageStart = computed(() => pageOffset(this.filters().page, this.pageSize));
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

  // ---- Employee Master tabs (guide section 04, figures 19–24) ----
  private readonly queryParams = toSignal(this.route.queryParamMap, { initialValue: this.route.snapshot.queryParamMap });
  readonly personalGroups = personalGroups;
  readonly organizationGroups = organizationGroups;
  readonly previousEmployerSchema = previousEmployerSchema;
  readonly familySchema = familySchema;
  readonly tabFeedback = signal('');
  readonly activeTab = computed<EmployeeTabId>(() => {
    const tab = this.queryParams().get('tab');
    return employeeTabs.some(item => item.id === tab) ? tab as EmployeeTabId : 'personal';
  });

  /** Setup progress per tab: drives the tab badges and the onboarding checklist. */
  readonly tabProgress = computed<TabProgress[]>(() => {
    const person = this.employee();
    if (!person) return [];
    const missing = (groups: typeof personalGroups) => requiredFields(groups).filter(field => !hasValue(readEmployeeField(person, field))).length;
    return employeeTabs.map(tab => {
      switch (tab.id) {
        case 'personal': { const count = missing(personalGroups); return { tab, complete: count === 0, detail: count ? `${count} required` : 'Complete' }; }
        case 'organization': { const count = missing(organizationGroups); return { tab, complete: count === 0, detail: count ? `${count} required` : 'Complete' }; }
        case 'salary': { const count = person.salaryStructures?.length ?? 0; return { tab, complete: count > 0, detail: count ? `${count} structure${count > 1 ? 's' : ''}` : 'Not set' }; }
        case 'documents': {
          const docs = person.documents ?? [];
          const pending = docs.filter(doc => doc.pendingApproval).length;
          const attached = docs.filter(doc => doc.dataUrl).length;
          return { tab, complete: docs.length > 0 && attached === docs.length && !pending, detail: pending ? `${pending} to approve` : docs.length ? `${attached} of ${docs.length} attached` : 'None' };
        }
        case 'previous-employer': { const count = person.previousEmployers?.length ?? 0; return { tab, complete: true, optional: true, detail: count ? `${count} recorded` : 'Optional' }; }
        case 'family': { const count = person.family?.length ?? 0; return { tab, complete: count > 0, detail: count ? `${count} member${count > 1 ? 's' : ''}` : 'Not set' }; }
      }
    });
  });

  readonly activeTabLabel = computed(() => this.tabProgress().find(item => item.tab.id === this.activeTab())?.tab.label ?? 'Employee master');
  readonly setupDone = computed(() => this.tabProgress().filter(item => item.complete).length);

  readonly grade = computed(() => String(this.employee()?.details?.['grade'] ?? ''));
  /** "Employee left" when the date of leaving has passed (Organization → Exit). */
  readonly leavingDate = computed(() => String(this.employee()?.details?.['dateOfLeaving'] ?? ''));
  readonly hasLeft = computed(() => Boolean(this.leavingDate()) && this.leavingDate() <= this.today);
  readonly photo = computed(() => {
    const value = this.employee()?.details?.['photo'];
    return typeof value === 'string' && value.startsWith('data:image/') ? value : '';
  });

  // ---- Standard toolbar (guide 04 bottom toolbar / 7.2) ----
  readonly toolbarActions: RecordAction[] = ['navigate', 'find', 'add', 'delete', 'print', 'excel', 'help'];
  /** Browse in the directory's current filter and sort order; fall back to everyone if this employee is filtered out. */
  readonly browseList = computed(() => {
    const id = this.employee()?.id;
    const matching = this.matchingEmployees();
    return matching.some(employee => employee.id === id) ? matching : this.employees();
  });
  readonly browsePosition = computed(() => this.browseList().findIndex(employee => employee.id === this.employee()?.id));
  readonly employeeFindItems = computed<FindItem[]>(() => this.employees().map(employee => ({
    id: employee.id, label: employeeName(employee), detail: `${employee.id} · ${employee.designation} · ${employee.department}`,
  })));
  readonly deleteBlocked = computed(() => {
    const person = this.employee();
    if (!person) return '';
    const reports = this.employees().filter(employee => employee.reportingTo === person.id);
    if (reports.length) return `${reports.length} ${reports.length === 1 ? 'employee reports' : 'employees report'} to ${employeeName(person)}. Change their Reporting To first.`;
    if (person.salaryStructures?.length) return 'This employee has salary structures, so payroll history may depend on the record. Set a date of leaving on the Organization tab instead.';
    return '';
  });
  readonly employeeHelp = [
    'Use the tabs to maintain Personal detail, Organization, Salary structure, Documents, Previous employer and Family & nominee.',
    'Top, Previous, Next and Bottom move through the employee directory in its current filter and sort order.',
    'Branch, department, designation and Reporting To change through Change organization on the Organization tab, with an Applicable From date.',
    'Mark an exit with a date of leaving on the Organization tab. Delete is only for records created by mistake.',
    'Print gives a full employee master sheet. Excel exports this employee’s fields as a CSV file.',
  ];

  goToEmployee(id: string): void {
    this.tabFeedback.set('');
    this.assignmentFeedback.set('');
    void this.router.navigate(['/employees', id], { queryParamsHandling: 'preserve' });
  }

  moveToEmployee(index: number): void {
    const target = this.browseList()[index];
    if (target) this.goToEmployee(target.id);
  }

  deleteEmployee(): void {
    const person = this.employee();
    if (!person || this.deleteBlocked()) return;
    this.directory.deleteEmployee(person.id);
    void this.router.navigate(['/employees']);
  }

  private masterSheet(person: Employee): { title: string; rows: [string, string][] }[] {
    const groupRows = (groups: readonly EmployeeFieldGroup[]) => groups.map(group => ({
      title: group.title,
      rows: group.fields.filter(field => field.type !== 'photo').map(field => [field.label, displayValue(field, readEmployeeField(person, field))] as [string, string]),
    }));
    const organization: [string, string][] = [
      ['Branch', person.branch], ['Department', person.department], ['Designation', person.designation],
      ['Reporting to', person.reportingTo ? this.reportingName(person.reportingTo) : ''],
    ];
    return [...groupRows(personalGroups), { title: 'Employee details', rows: organization }, ...groupRows(organizationGroups)];
  }

  printEmployee(): void {
    const person = this.employee();
    if (!person) return;
    const salary = [...(person.salaryStructures ?? [])].sort((a, b) => b.applicableFrom.localeCompare(a.applicableFrom)).find(item => item.applicableFrom <= this.today);
    const rowsOf = (schema: EmployeeRowSchema, rows: EmployeeRow[] | undefined) => (rows ?? []).map(row => schema.columns.map(key => {
      const field = schema.fields.find(item => item.key === key)!;
      return displayValue(field, row.values[key]);
    }));
    const columnsOf = (schema: EmployeeRowSchema) => schema.columns.map(key => schema.fields.find(field => field.key === key)!.label);
    printDocument(`${employeeName(person)} (${person.id})`, `${this.company().name} · ${person.designation} · ${person.department}`, [
      ...this.masterSheet(person),
      ...(salary ? [{
        title: `Salary structure from ${formatDate(salary.applicableFrom)}`, columns: ['Head', 'Type', 'Monthly amount (₹)'],
        rows: [...salary.earnings.map(row => [row.head, 'Earning', row.amount]), ...salary.deductions.map(row => [row.head, 'Deduction', row.amount])],
      }] : []),
      { title: 'Documents', columns: ['Particulars', 'File', 'Uploaded'], rows: (person.documents ?? []).map(doc => [doc.particulars, doc.fileName, formatDate(doc.uploadedOn)]) },
      { title: 'Previous employers', columns: columnsOf(previousEmployerSchema), rows: rowsOf(previousEmployerSchema, person.previousEmployers) },
      { title: 'Family & nominees', columns: columnsOf(familySchema), rows: rowsOf(familySchema, person.family) },
    ]);
  }

  exportEmployee(): void {
    const person = this.employee();
    if (!person) return;
    const rows = this.masterSheet(person).flatMap(section => section.rows.map(([label, value]) => [section.title, label, value]));
    downloadCsv(`${this.company().id}-${person.id}-employee-master`, [['Section', 'Field', 'Value'], ...rows]);
  }

  selectTab(tab: string): void {
    this.tabFeedback.set('');
    void this.router.navigate([], { relativeTo: this.route, queryParams: { tab: tab === 'personal' ? null : tab }, queryParamsHandling: 'merge', replaceUrl: true });
  }

  showFeedback(message: string): void {
    this.tabFeedback.set(message);
    this.assignmentFeedback.set('');
  }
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

  /** "2 yr 4 mo" style service length, counted to the workspace snapshot date. */
  tenure(joined: string): string {
    const start = new Date(joined), end = new Date('2026-11-30');
    if (Number.isNaN(start.getTime()) || start > end) return 'Joining soon';
    const months = (end.getFullYear() - start.getFullYear()) * 12 + end.getMonth() - start.getMonth() - (end.getDate() < start.getDate() ? 1 : 0);
    const years = Math.floor(months / 12), rest = months % 12;
    return [years ? `${years} yr` : '', rest || !years ? `${rest} mo` : ''].filter(Boolean).join(' ');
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

  changeStatus(status: DirectoryFilters['status']): void {
    this.directory.updateFilters({ status });
  }

  changeDepartment(department: DirectoryFilters['department']): void {
    this.directory.updateFilters({ department });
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
    downloadCsv(`${this.company().id}-employees`, [
      ['Employee code', 'Name', 'Work email', 'Designation', 'Department', 'Branch', 'Date joined', 'Status'],
      ...this.matchingEmployees().map(employee => [
        employee.id, employeeName(employee), employee.workEmail, employee.designation,
        employee.department, employee.branch, employee.dateOfJoining, employee.status,
      ]),
    ], this.host.nativeElement.ownerDocument);
  }

  invalid(field: keyof typeof this.employeeForm.controls): boolean {
    const control = this.employeeForm.controls[field];
    return control.invalid && control.touched;
  }

  saveEmployee(): void {
    if (this.company().id !== this.startingCompanyId || this.seats().full) return;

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

interface TabProgress {
  tab: typeof employeeTabs[number];
  complete: boolean;
  detail: string;
  optional?: boolean;
}

function localDate(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
