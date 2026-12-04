import { inject, Injectable } from '@angular/core';
import { AbstractControl, FormControl, FormGroup, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';
import { MasterStore } from '../../masters/master-store';
import { masterCatalogs } from '../../masters/master-schema';
import { WorkspaceService } from '../../shared/workspace.service';
import { Employee, EmployeeDetails, EmployeeFieldValue } from '../employee.store';
import { EmployeeField, EmployeeFieldGroup } from './employee-master.schema';

export type FieldControl = FormControl<unknown>;
export type FieldForm = FormGroup<Record<string, FieldControl>>;

/** Largest photo or document kept in browser storage. */
export const MAX_PHOTO_BYTES = 300 * 1024;
export const MAX_DOCUMENT_BYTES = 1024 * 1024;

export function emptyValue(field: EmployeeField): EmployeeFieldValue {
  return field.type === 'checkbox' ? false : field.type === 'checkboxes' ? [] : '';
}

/** Reads a field from the core Employee record or from `details`. */
export function readEmployeeField(employee: Employee, field: EmployeeField): EmployeeFieldValue {
  if (field.core) return String((employee as unknown as Record<string, unknown>)[field.key] ?? '');
  return employee.details?.[field.key] ?? emptyValue(field);
}

export function readValues(values: EmployeeDetails | undefined, fields: readonly EmployeeField[]): EmployeeDetails {
  return Object.fromEntries(fields.map(field => [field.key, values?.[field.key] ?? emptyValue(field)]));
}

const nonEmptyList: ValidatorFn = (control: AbstractControl): ValidationErrors | null =>
  Array.isArray(control.value) && control.value.length ? null : { required: true };

export function fieldValidators(field: EmployeeField): ValidatorFn[] {
  if (field.readonly) return [];
  const validators: ValidatorFn[] = [];
  if (field.required) {
    validators.push(field.type === 'checkboxes' ? nonEmptyList : Validators.required);
    if (['text', 'textarea', 'email', 'tel'].includes(field.type)) validators.push(Validators.pattern(/\S/));
  }
  if (field.maxLength) validators.push(Validators.maxLength(field.maxLength));
  if (field.min !== undefined) validators.push(Validators.min(field.min));
  if (field.max !== undefined) validators.push(Validators.max(field.max));
  if (field.pattern) validators.push(Validators.pattern(`^(?:${field.pattern})$`));
  if (field.type === 'email') validators.push(Validators.email);
  return validators;
}

export function buildFieldForm(fields: readonly EmployeeField[], read: (field: EmployeeField) => EmployeeFieldValue): FieldForm {
  return new FormGroup(Object.fromEntries(fields.map(field => {
    const value = read(field);
    return [field.key, new FormControl<unknown>({ value: Array.isArray(value) ? [...value] : value, disabled: Boolean(field.readonly) }, fieldValidators(field))];
  })));
}

export function groupFields(groups: readonly EmployeeFieldGroup[]): EmployeeField[] {
  return groups.flatMap(group => [...group.fields]);
}

/** Converts a form value to the stored representation (trimmed strings, numbers as strings). */
export function normalizeValue(field: EmployeeField, raw: unknown): EmployeeFieldValue {
  if (field.type === 'checkbox') return Boolean(raw);
  if (field.type === 'checkboxes') return Array.isArray(raw) ? raw.map(String) : [];
  if (raw === null || raw === undefined) return '';
  const text = String(raw).trim();
  return field.key === 'pan' || field.key === 'ifsc' ? text.toUpperCase() : text;
}

export function hasValue(value: EmployeeFieldValue | undefined): boolean {
  return Array.isArray(value) ? value.length > 0 : typeof value === 'boolean' ? value : Boolean(value);
}

const dateFormat = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

export function formatDate(date: string): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) ? dateFormat.format(new Date(`${date}T00:00:00Z`)) : date;
}

/** Text for view mode. Sensitive identity numbers keep only the last four characters. */
export function displayValue(field: EmployeeField, value: EmployeeFieldValue | undefined): string {
  if (value === undefined || !hasValue(value)) return field.type === 'checkbox' ? 'No' : '';
  if (Array.isArray(value)) return value.join(', ');
  if (typeof value === 'boolean') return 'Yes';
  if (field.type === 'date') return formatDate(value);
  if (field.sensitive) {
    const compact = value.replace(/\s/g, '');
    return `${'•'.repeat(Math.max(0, Math.min(compact.length - 4, 8)))}${compact.slice(-4)}`;
  }
  return value;
}

export function fieldError(field: EmployeeField, control: AbstractControl): string {
  const label = field.label.charAt(0).toLowerCase() + field.label.slice(1);
  if (control.hasError('required')) {
    return field.type === 'select' ? `Select ${label}.` : field.type === 'checkboxes' ? `Choose at least one ${label} option.` : `Enter ${label}.`;
  }
  if (control.hasError('pattern')) return field.patternHint ?? `Check the ${label} format.`;
  if (control.hasError('email')) return 'Enter a valid e-mail address.';
  if (control.hasError('maxlength')) return `Use ${field.maxLength} characters or fewer.`;
  if (control.hasError('min')) return `Enter ${field.min} or more.`;
  if (control.hasError('max')) return `Enter ${field.max} or less.`;
  if (control.hasError('beforeJoining')) return 'Choose a date on or after the joining date.';
  if (control.hasError('duplicate')) return 'This value is already used by another employee.';
  if (control.hasError('fileSize')) return 'Choose a file under 300 KB.';
  if (control.hasError('fileType')) return 'Choose a JPG or PNG image.';
  return `Check ${label}.`;
}

/** Resolves option lists: fixed lists from the schema, or the primary column of a master catalog. */
@Injectable({ providedIn: 'root' })
export class EmployeeFieldOptions {
  private readonly masters = inject(MasterStore);
  private readonly workspace = inject(WorkspaceService);

  options(field: EmployeeField): readonly string[] {
    if (field.options) return field.options;
    if (!field.source) return [];
    const catalog = masterCatalogs.find(item => item.table === field.source);
    if (!catalog) return [];
    return this.masters.records(this.workspace.company(), catalog)
      .map(record => String(record.values[catalog.primary] ?? '').trim())
      .filter(Boolean);
  }

  optionsFor(fields: readonly EmployeeField[]): Record<string, readonly string[]> {
    return Object.fromEntries(fields.filter(field => field.type === 'select' || field.type === 'checkboxes').map(field => [field.key, this.options(field)]));
  }
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}
