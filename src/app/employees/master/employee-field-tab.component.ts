import { afterNextRender, Component, computed, ElementRef, inject, Injector, input, output, signal } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { IconComponent } from '../../shared/icon.component';
import { ButtonDirective, PanelDirective } from '../../shared/ui/ui-primitives';
import { Employee, EmployeeDetails, EmployeePatch, EmployeeStore } from '../employee.store';
import { EmployeeFieldGroup } from './employee-master.schema';
import { EmployeeFieldComponent } from './employee-field.component';
import { buildFieldForm, displayValue, EmployeeFieldOptions, FieldForm, groupFields, normalizeValue, readEmployeeField } from './employee-fields';

const groupIcons: Record<string, string> = {
  identity: 'user', contact: 'mail', emergency: 'triangle-alert', kyc: 'shield', codes: 'grid', statutory: 'clipboard-check',
  experience: 'briefcase', leave: 'calendar', location: 'map-pin', custom: 'settings', exit: 'user-x',
};

/** Date fields that may not precede the joining date. */
const afterJoining = ['confirmationDate', 'dateOfLeaving', 'epfDate', 'esicDate', 'gratuityDate', 'lwfDate'];

/**
 * Personal detail and Organization tabs: grouped fields from employee-master.schema.ts,
 * read-only by default with an Edit mode that saves through EmployeeStore.updateEmployee.
 * Projected content is shown above the field groups (the Organization tab puts Employment details there).
 */
@Component({
  selector: 'app-employee-field-tab',
  imports: [ReactiveFormsModule, IconComponent, ButtonDirective, PanelDirective, EmployeeFieldComponent],
  templateUrl: './employee-field-tab.component.html',
  styleUrl: './employee-master.css',
})
export class EmployeeFieldTabComponent {
  private readonly store = inject(EmployeeStore);
  private readonly fieldOptions = inject(EmployeeFieldOptions);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  readonly employee = input.required<Employee>();
  readonly groups = input.required<readonly EmployeeFieldGroup[]>();
  readonly tabLabel = input.required<string>();
  readonly idPrefix = input('employee');
  readonly saved = output<string>();

  readonly editing = signal(false);
  readonly form = signal<FieldForm | null>(null);
  readonly options = signal<Record<string, readonly string[]>>({});
  readonly fields = computed(() => groupFields(this.groups()));
  readonly groupIcons = groupIcons;
  readonly displayValue = displayValue;

  readonly missingRequired = computed(() => {
    const person = this.employee();
    return this.fields().filter(field => field.required && !field.readonly && !String(readEmployeeField(person, field) ?? '').trim());
  });

  value(key: string) {
    const field = this.fields().find(item => item.key === key)!;
    return readEmployeeField(this.employee(), field);
  }

  photo(): string {
    const value = this.employee().details?.['photo'];
    return typeof value === 'string' ? value : '';
  }

  edit(): void {
    const person = this.employee();
    this.options.set(this.fieldOptions.optionsFor(this.fields()));
    this.form.set(buildFieldForm(this.fields(), field => readEmployeeField(person, field)));
    this.editing.set(true);
    afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>('.field-tab-form input:not([readonly]):not([type=file]), .field-tab-form select')?.focus(), { injector: this.injector });
  }

  cancel(): void {
    this.editing.set(false);
    this.form.set(null);
  }

  cancelEdit(): void {
    this.cancel();
    afterNextRender(() => this.host.nativeElement.closest('[role=tabpanel]')?.scrollIntoView({ block: 'start' }), { injector: this.injector });
  }

  copyCorrespondence(): void {
    const form = this.form();
    if (!form) return;
    form.controls['permanentAddress'].setValue(form.controls['correspondenceAddress'].value);
    form.controls['permanentAddress'].markAsDirty();
  }

  save(): void {
    const form = this.form();
    const person = this.employee();
    if (!form) return;
    const joining = String(form.controls['dateOfJoining']?.value ?? person.dateOfJoining);
    for (const key of afterJoining) {
      const control = form.controls[key];
      if (control?.value && joining && String(control.value) < joining) control.setErrors({ beforeJoining: true });
    }
    const email = String(form.controls['workEmail']?.value ?? '').trim().toLowerCase();
    if (email && this.store.employees().some(other => other.id !== person.id && other.workEmail.toLowerCase() === email)) {
      form.controls['workEmail'].setErrors({ duplicate: true });
    }
    form.markAllAsTouched();
    if (form.invalid) {
      afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(), { injector: this.injector });
      return;
    }

    const details: EmployeeDetails = {};
    const patch: EmployeePatch & Record<string, unknown> = {};
    for (const field of this.fields()) {
      if (field.readonly) continue;
      const value = normalizeValue(field, form.controls[field.key].value);
      if (field.core) patch[field.key] = value;
      else details[field.key] = value;
    }
    this.store.updateEmployee(person.id, { ...patch, details });
    this.cancel();
    this.saved.emit(`${this.tabLabel()} saved.`);
    afterNextRender(() => this.host.nativeElement.closest('[role=tabpanel]')?.scrollIntoView({ block: 'start', behavior: 'smooth' }), { injector: this.injector });
  }
}
