import { AlertComponent } from '../../shared/ui/ui-alert';
import { DataTableComponent } from '../../shared/ui/ui-data-table';
import { afterNextRender, Component, computed, ElementRef, inject, Injector, input, output, signal, viewChild } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { IconComponent } from '../../shared/icon.component';
import { ButtonDirective, DialogDirective, PanelDirective, StatusComponent } from '../../shared/ui/ui-primitives';
import { Employee, EmployeeDetails, EmployeePatch, EmployeeRow, EmployeeStore } from '../employee.store';
import { EmployeeRowSchema, nominationSchemes } from './employee-master.schema';
import { EmployeeFieldComponent } from './employee-field.component';
import { buildFieldForm, displayValue, EmployeeFieldOptions, FieldForm, normalizeValue, readValues } from './employee-fields';

/**
 * Multi-row tabs: Previous employer (figure 23) and Family & nominee (figure 24).
 * Rows are added and edited in a dialog built from the row schema.
 * For family rows, nomination shares per scheme may not exceed 100%.
 */
@Component({
  selector: 'app-employee-rows',
  imports: [AlertComponent, ReactiveFormsModule, IconComponent, ButtonDirective, DialogDirective, PanelDirective, StatusComponent, DataTableComponent, EmployeeFieldComponent],
  templateUrl: './employee-rows.component.html',
  styleUrl: './employee-master.css',
})
export class EmployeeRowsComponent {
  private readonly store = inject(EmployeeStore);
  private readonly fieldOptions = inject(EmployeeFieldOptions);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly rowDialog = viewChild<ElementRef<HTMLDialogElement>>('rowDialog');
  private readonly removeDialog = viewChild<ElementRef<HTMLDialogElement>>('removeDialog');

  readonly employee = input.required<Employee>();
  readonly schema = input.required<EmployeeRowSchema>();
  readonly title = input.required<string>();
  readonly description = input('');
  readonly saved = output<string>();

  readonly rows = computed(() => this.employee()[this.schema().collection] ?? []);
  readonly columns = computed(() => this.schema().columns.map(key => this.schema().fields.find(field => field.key === key)!));
  readonly isFamily = computed(() => this.schema().collection === 'family');
  readonly schemes = nominationSchemes;
  readonly shareTotals = computed(() => this.totals(this.rows()));

  readonly editingId = signal<string | null>(null);
  readonly form = signal<FieldForm | null>(null);
  readonly options = signal<Record<string, readonly string[]>>({});
  readonly formError = signal('');
  readonly removing = signal<EmployeeRow | null>(null);

  cell(row: EmployeeRow, key: string): string {
    const field = this.schema().fields.find(item => item.key === key)!;
    const shown = displayValue(field, row.values[key]);
    return shown && field.type === 'number' && /Share$/.test(key) ? `${shown}%` : shown;
  }

  primary(row: EmployeeRow): string {
    return String(row.values[this.schema().columns[0]] ?? '');
  }

  open(row?: EmployeeRow): void {
    const fields = this.schema().fields;
    this.editingId.set(row?.id ?? null);
    this.formError.set('');
    this.options.set(this.fieldOptions.optionsFor(fields));
    const values = readValues(row?.values, fields);
    this.form.set(buildFieldForm(fields, field => values[field.key]));
    this.rowDialog()?.nativeElement.showModal();
    afterNextRender(() => this.rowDialog()?.nativeElement.querySelector<HTMLElement>('input, select')?.focus(), { injector: this.injector });
  }

  close(): void {
    this.rowDialog()?.nativeElement.close();
  }

  save(): void {
    const form = this.form();
    if (!form) return;
    const fields = this.schema().fields;
    if (this.schema().collection === 'previousEmployers') {
      const from = String(form.controls['dateOfJoining'].value ?? '');
      const to = String(form.controls['dateOfLeaving'].value ?? '');
      if (from && to && to < from) form.controls['dateOfLeaving'].setErrors({ min: true });
      if (to && to > this.employee().dateOfJoining) form.controls['dateOfLeaving'].setErrors({ max: true });
    }
    form.markAllAsTouched();
    if (form.invalid) {
      this.formError.set(this.schema().collection === 'previousEmployers' && form.controls['dateOfLeaving'].invalid && form.controls['dateOfLeaving'].value
        ? 'The leaving date must fall between the joining date at that employer and the joining date here.' : '');
      this.focusInvalid();
      return;
    }
    const values: EmployeeDetails = Object.fromEntries(fields.map(field => [field.key, normalizeValue(field, form.controls[field.key].value)]));
    const id = this.editingId() ?? `ROW-${Date.now().toString(36)}`;
    const next = this.editingId() ? this.rows().map(row => row.id === id ? { id, values } : row) : [...this.rows(), { id, values }];

    if (this.isFamily()) {
      const totals = this.totals(next);
      const over = this.schemes.filter(scheme => totals[scheme.key] > 100);
      if (over.length) {
        this.formError.set(`${over.map(scheme => scheme.label).join(', ')} nomination would total ${over.map(scheme => totals[scheme.key]).join('%, ')}%. Shares for each scheme cannot exceed 100%.`);
        over.forEach(scheme => form.controls[scheme.key].setErrors({ max: true }));
        this.focusInvalid();
        return;
      }
    }
    this.store.updateEmployee(this.employee().id, this.patch(next));
    this.close();
    this.saved.emit(`${this.primary({ id, values })} ${this.editingId() ? 'updated' : 'added'}.`);
  }

  confirmRemove(row: EmployeeRow): void {
    this.removing.set(row);
    this.removeDialog()?.nativeElement.showModal();
  }

  closeRemove(): void {
    this.removeDialog()?.nativeElement.close();
  }

  remove(): void {
    const row = this.removing();
    if (!row) return;
    this.store.updateEmployee(this.employee().id, this.patch(this.rows().filter(item => item.id !== row.id)));
    this.closeRemove();
    this.saved.emit(`${this.primary(row)} removed.`);
  }

  shareTone(total: number): 'success' | 'warning' | 'neutral' {
    return total === 100 ? 'success' : total === 0 ? 'neutral' : 'warning';
  }

  private patch(rows: EmployeeRow[]): EmployeePatch {
    return this.schema().collection === 'family' ? { family: rows } : { previousEmployers: rows };
  }

  private totals(rows: readonly EmployeeRow[]): Record<string, number> {
    return Object.fromEntries(this.schemes.map(scheme => [scheme.key, rows.reduce((sum, row) => sum + (Number(row.values[scheme.key]) || 0), 0)]));
  }

  private focusInvalid(): void {
    afterNextRender(() => this.rowDialog()?.nativeElement.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(), { injector: this.injector });
  }
}
