import { AlertComponent } from '../../shared/ui/ui-alert';
import { DataTableComponent } from '../../shared/ui/ui-data-table';
import { afterNextRender, Component, computed, ElementRef, inject, Injector, input, linkedSignal, output, signal, viewChild } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { IconComponent } from '../../shared/icon.component';
import { ButtonDirective, ControlDirective, DialogDirective, PanelDirective, StatusComponent } from '../../shared/ui/ui-primitives';
import { SelectFieldComponent } from '../../shared/ui/ui-fields';
import { Employee, EmployeeDetails, EmployeeStore, SalaryHeadAmount, SalaryStructure } from '../employee.store';
import { defaultDeductionHeads, defaultEarningHeads, salaryGroups } from './employee-master.schema';
import { EmployeeFieldComponent } from './employee-field.component';
import { buildFieldForm, displayValue, EmployeeFieldOptions, FieldForm, groupFields, normalizeValue, readValues } from './employee-fields';
import { formatDate } from '../../core/date-format';

/** Statutory constants used by the CTC preview. Payroll processing remains the source of truth. */
const PF_RATE = 0.12;
const PF_WAGE_CEILING = 15000;
const GRATUITY_RATE = 15 / 26 / 12;

type HeadForm = FormGroup<{ head: FormControl<string>; amount: FormControl<number | null> }>;

export interface SalaryTotals {
  gross: number;
  employeePf: number;
  voluntaryPf: number;
  totalDeduction: number;
  net: number;
  employerPf: number;
  gratuity: number;
  ctc: number;
}

export function salaryTotals(earnings: readonly SalaryHeadAmount[], deductions: readonly SalaryHeadAmount[], settings: EmployeeDetails): SalaryTotals {
  const sum = (rows: readonly SalaryHeadAmount[]) => rows.reduce((total, row) => total + (Number(row.amount) || 0), 0);
  const basic = Number(earnings.find(row => row.head.toLowerCase() === 'basic')?.amount) || 0;
  const pfType = String(settings['pfType'] ?? '');
  const pfWage = pfType === 'Without limit' ? basic : Math.min(basic, PF_WAGE_CEILING);
  const gross = sum(earnings);
  const employeePf = pfType === 'Both' || pfType === 'Without limit' ? Math.round(pfWage * PF_RATE) : 0;
  const voluntaryPf = Math.round(basic * (Number(settings['voluntaryPfPercent']) || 0) / 100);
  const employerPf = pfType && pfType !== 'Not applicable' ? Math.round(pfWage * PF_RATE) : 0;
  const totalDeduction = sum(deductions) + employeePf + voluntaryPf;
  const gratuity = Math.round(basic * GRATUITY_RATE);
  return { gross, employeePf, voluntaryPf, totalDeduction, net: gross - totalDeduction, employerPf, gratuity, ctc: gross + employerPf + gratuity };
}

/** Employee Master → Salary Structure (figure 21): effective-dated earnings, deductions, CTC and bank payout. */
@Component({
  selector: 'app-salary-structure',
  imports: [AlertComponent, DecimalPipe, ReactiveFormsModule, IconComponent, ButtonDirective, ControlDirective, DialogDirective, PanelDirective, StatusComponent, SelectFieldComponent, DataTableComponent, EmployeeFieldComponent],
  templateUrl: './salary-structure.component.html',
  styleUrl: './employee-master.css',
})
export class SalaryStructureComponent {
  private readonly store = inject(EmployeeStore);
  private readonly fieldOptions = inject(EmployeeFieldOptions);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly deleteDialog = viewChild<ElementRef<HTMLDialogElement>>('deleteDialog');

  readonly employee = input.required<Employee>();
  readonly today = input.required<string>();
  readonly saved = output<string>();

  readonly groups = salaryGroups;
  readonly settingFields = groupFields(salaryGroups).filter(field => field.key !== 'applicableFrom');
  readonly allFields = groupFields(salaryGroups);
  readonly displayValue = displayValue;
  readonly formatDate = formatDate;

  readonly structures = computed(() => [...(this.employee().salaryStructures ?? [])].sort((a, b) => b.applicableFrom.localeCompare(a.applicableFrom)));
  /** The structure in effect today (or the earliest scheduled one). */
  readonly currentDate = computed(() => (this.structures().find(item => item.applicableFrom <= this.today()) ?? this.structures().at(-1))?.applicableFrom ?? '');
  readonly selectedDate = linkedSignal(() => this.currentDate());
  readonly selected = computed(() => this.structures().find(item => item.applicableFrom === this.selectedDate()));
  readonly totals = computed(() => {
    const structure = this.selected();
    return structure ? salaryTotals(structure.earnings, structure.deductions, structure.settings) : null;
  });

  readonly mode = signal<'view' | 'add' | 'edit'>('view');
  readonly form = signal<FieldForm | null>(null);
  readonly earnings = new FormArray<HeadForm>([]);
  readonly deductions = new FormArray<HeadForm>([]);
  readonly options = signal<Record<string, readonly string[]>>({});
  readonly duplicateDate = signal(false);

  structureState(structure: SalaryStructure): 'Current' | 'Scheduled' | 'Previous' {
    if (structure.applicableFrom > this.today()) return 'Scheduled';
    return structure.applicableFrom === this.currentDate() ? 'Current' : 'Previous';
  }

  setting(structure: SalaryStructure, key: string) {
    return structure.settings[key];
  }

  start(mode: 'add' | 'edit'): void {
    const base = this.selected();
    const person = this.employee();
    const settings: EmployeeDetails = base ? { ...base.settings } : { pfType: 'Both', paymentMode: 'Bank transfer', sendSlipTo: 'Office email', workingHours: '8', deductProfTax: true };
    const applicableFrom = mode === 'edit' && base ? base.applicableFrom : (base ? this.today() : person.dateOfJoining);
    this.options.set(this.fieldOptions.optionsFor(this.allFields));
    this.form.set(buildFieldForm(this.allFields, field => field.key === 'applicableFrom' ? applicableFrom : readValues(settings, this.allFields)[field.key]));
    const earningRows = base?.earnings ?? defaultEarningHeads.map(head => ({ head, amount: 0 }));
    const deductionRows = base?.deductions ?? defaultDeductionHeads.map(head => ({ head, amount: 0 }));
    this.earnings.clear();
    this.deductions.clear();
    earningRows.forEach(row => this.earnings.push(this.headRow(row)));
    deductionRows.forEach(row => this.deductions.push(this.headRow(row)));
    this.duplicateDate.set(false);
    this.mode.set(mode);
    afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>('.salary-form input')?.focus(), { injector: this.injector });
  }

  cancel(): void {
    this.mode.set('view');
    this.form.set(null);
  }

  addHead(list: FormArray<HeadForm>): void {
    list.push(this.headRow({ head: '', amount: 0 }));
    afterNextRender(() => {
      const inputs = this.host.nativeElement.querySelectorAll<HTMLInputElement>(`[data-list="${list === this.earnings ? 'earnings' : 'deductions'}"] input[data-head]`);
      inputs[inputs.length - 1]?.focus();
    }, { injector: this.injector });
  }

  removeHead(list: FormArray<HeadForm>, index: number): void {
    list.removeAt(index);
  }

  /** Live totals while editing. */
  draftTotals(): SalaryTotals {
    const form = this.form();
    const settings: EmployeeDetails = {
      pfType: String(form?.controls['pfType'].value ?? ''),
      voluntaryPfPercent: String(form?.controls['voluntaryPfPercent'].value ?? ''),
    };
    return salaryTotals(this.rows(this.earnings), this.rows(this.deductions), settings);
  }

  save(): void {
    const form = this.form();
    const person = this.employee();
    if (!form) return;
    const applicableFrom = String(form.controls['applicableFrom'].value ?? '');
    const original = this.mode() === 'edit' ? this.selected()?.applicableFrom : undefined;
    const clash = this.structures().some(item => item.applicableFrom === applicableFrom && item.applicableFrom !== original);
    this.duplicateDate.set(clash);
    if (applicableFrom && applicableFrom < person.dateOfJoining) form.controls['applicableFrom'].setErrors({ beforeJoining: true });
    form.markAllAsTouched();
    this.earnings.markAllAsTouched();
    this.deductions.markAllAsTouched();
    if (form.invalid || clash || this.earnings.invalid || this.deductions.invalid) {
      afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(), { injector: this.injector });
      return;
    }
    const settings: EmployeeDetails = {};
    for (const field of this.settingFields) settings[field.key] = normalizeValue(field, form.controls[field.key].value);
    const structure: SalaryStructure = {
      applicableFrom, settings,
      earnings: this.rows(this.earnings).filter(row => row.head),
      deductions: this.rows(this.deductions).filter(row => row.head),
      recordedOn: this.today(),
    };
    const kept = this.structures().filter(item => item.applicableFrom !== original && item.applicableFrom !== applicableFrom);
    this.store.updateEmployee(person.id, { salaryStructures: [structure, ...kept].sort((a, b) => b.applicableFrom.localeCompare(a.applicableFrom)) });
    this.selectedDate.set(applicableFrom);
    this.cancel();
    this.saved.emit(`Salary structure applicable from ${formatDate(applicableFrom)} saved.`);
  }

  confirmDelete(): void {
    this.deleteDialog()?.nativeElement.showModal();
  }

  closeDelete(): void {
    this.deleteDialog()?.nativeElement.close();
  }

  deleteSelected(): void {
    const structure = this.selected();
    if (!structure) return;
    this.store.updateEmployee(this.employee().id, { salaryStructures: this.structures().filter(item => item !== structure) });
    this.selectedDate.set(this.currentDate());
    this.closeDelete();
    this.saved.emit(`Salary structure applicable from ${formatDate(structure.applicableFrom)} deleted.`);
  }

  headInvalid(row: HeadForm, key: 'head' | 'amount'): boolean {
    const control = row.controls[key];
    return control.invalid && control.touched;
  }

  private rows(list: FormArray<HeadForm>): SalaryHeadAmount[] {
    return list.getRawValue().map(row => ({ head: row.head.trim(), amount: Number(row.amount) || 0 }));
  }

  private headRow(row: SalaryHeadAmount): HeadForm {
    return new FormGroup({
      head: new FormControl(row.head, { nonNullable: true, validators: [Validators.required, Validators.pattern(/\S/), Validators.maxLength(64)] }),
      amount: new FormControl<number | null>(row.amount, [Validators.min(0), Validators.max(99999999)]),
    });
  }
}
