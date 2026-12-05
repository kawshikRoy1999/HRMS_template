import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { IconComponent } from '../../shared/icon.component';
import { ControlDirective, IconButtonDirective } from '../../shared/ui/ui-primitives';
import { DatePickerComponent, SelectFieldComponent } from '../../shared/ui/ui-fields';
import { EmployeeField } from './employee-master.schema';
import { FieldControl, fieldError, MAX_PHOTO_BYTES, readFileAsDataUrl } from './employee-fields';

/**
 * One schema-driven input (text, select, date, checkbox group, photo, …) bound to a reactive FormControl.
 * Uses the shared .ui-field / .ui-control styles, so it matches every other form in the app.
 * Eager change detection: the parent form owns touched/invalid state.
 */
@Component({
  selector: 'app-employee-field',
  imports: [ReactiveFormsModule, IconComponent, ControlDirective, IconButtonDirective, DatePickerComponent, SelectFieldComponent],
  host: {
    '[class.ui-field]': "field().type !== 'checkbox'",
    '[class.wide]': "field().wide || field().type === 'checkboxes' || field().type === 'photo'",
  },
  template: `
    @let f = field();
    @let c = control();
    @switch (f.type) {
      @case ('checkbox') {
        <label class="ui-checkbox field-checkbox"><input appControl type="checkbox" [id]="id()" [formControl]="c"> {{ f.label }}</label>
        @if (f.hint) { <p class="ui-field-hint">{{ f.hint }}</p> }
      }
      @case ('checkboxes') {
        <fieldset class="ui-checkbox-group" [attr.aria-describedby]="describedBy()" [attr.aria-invalid]="invalid() || null">
          <legend>{{ f.label }} @if (f.required) { <span class="ui-required" aria-hidden="true">*</span> }</legend>
          @for (option of options(); track option) {
            <label class="ui-checkbox"><input appControl type="checkbox" [checked]="selectedList().includes(option)" [disabled]="c.disabled" (change)="toggle(option, $any($event.target).checked)"> {{ option }}</label>
          }
        </fieldset>
      }
      @case ('photo') {
        <span class="ui-field-label">{{ f.label }}</span>
        <div class="photo-field">
          <span class="photo-frame">
            @if (photo(); as src) { <img [src]="src" alt="Employee photo"> } @else { <app-icon name="user" /> }
          </span>
          <div class="photo-actions">
            <label class="ui-button photo-upload" data-variant="secondary" [attr.for]="id()"><app-icon name="upload" /> {{ photo() ? 'Replace photo' : 'Upload photo' }}</label>
            <input class="sr-only" type="file" accept="image/png,image/jpeg" [id]="id()" [attr.aria-describedby]="describedBy()" (change)="pickPhoto($event)">
            @if (photo()) { <button type="button" appIconButton="quiet" aria-label="Remove photo" (click)="c.setValue(''); c.markAsDirty()"><app-icon name="trash" /></button> }
          </div>
        </div>
      }
      @default {
        <label [for]="id()">{{ f.label }} @if (f.required && !f.readonly) { <span class="ui-required" aria-hidden="true">*</span> }</label>
        @switch (f.type) {
          @case ('select') {
            <app-select-field>
              <select appControl [id]="id()" [formControl]="c" [required]="!!f.required" [attr.aria-invalid]="invalid() || null" [attr.aria-describedby]="describedBy()">
                <option value="">{{ options().length ? 'Select' : 'No options in master' }}</option>
                @for (option of options(); track option) { <option [value]="option">{{ option }}</option> }
                @if (orphan(); as value) { <option [value]="value">{{ value }}</option> }
              </select>
            </app-select-field>
          }
          @case ('textarea') {
            <textarea appControl rows="3" [id]="id()" [formControl]="c" [attr.maxlength]="f.maxLength ?? null" [attr.aria-invalid]="invalid() || null" [attr.aria-describedby]="describedBy()"></textarea>
          }
          @case ('date') {
            <app-date-picker [id]="id()" [formControl]="c" [required]="!!f.required" [min]="f.min" [max]="f.max"
              [attr.aria-invalid]="invalid() || null" [attr.aria-describedby]="describedBy()"></app-date-picker>
          }
          @default {
            <input appControl [type]="f.type" [id]="id()" [formControl]="c" [readonly]="!!f.readonly"
              [attr.maxlength]="f.maxLength ?? null" [attr.min]="f.min ?? null" [attr.max]="f.max ?? null"
              [attr.inputmode]="f.type === 'number' ? 'decimal' : null" [attr.autocomplete]="'off'"
              [attr.aria-invalid]="invalid() || null" [attr.aria-describedby]="describedBy()">
          }
        }
      }
    }
    @if (f.type !== 'checkbox') {
      @if (invalid()) {
        <p class="ui-field-error" [id]="id() + '-error'">{{ errorText() }}</p>
      } @else if (f.hint) {
        <p class="ui-field-hint" [id]="id() + '-hint'">{{ f.hint }}</p>
      }
    }
  `,
  styles: `
    .field-checkbox { align-self: end; }
    .photo-field { display: flex; align-items: center; gap: 12px; }
    .photo-frame { display: grid; place-items: center; width: 72px; height: 84px; overflow: hidden; border: 1px dashed var(--field-border); background: var(--gradient-brand-soft); color: var(--accent); font-size: 28px; }
    .photo-frame img { width: 100%; height: 100%; object-fit: cover; }
    .photo-actions { display: flex; align-items: center; gap: 6px; }
    .photo-upload { cursor: pointer; }
    .photo-upload:focus-within, .photo-actions:has(input:focus-visible) .photo-upload { outline: 2px solid var(--focus-ring); outline-offset: 2px; }
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
export class EmployeeFieldComponent {
  readonly field = input.required<EmployeeField>();
  readonly control = input.required<FieldControl>();
  readonly idPrefix = input('employee');
  readonly options = input<readonly string[]>([]);

  readonly id = computed(() => `${this.idPrefix()}-${this.field().key}`);

  invalid(): boolean {
    const control = this.control();
    return control.invalid && (control.touched || control.dirty);
  }

  describedBy(): string | null {
    if (this.invalid()) return `${this.id()}-error`;
    return this.field().hint ? `${this.id()}-hint` : null;
  }

  errorText(): string {
    return fieldError(this.field(), this.control());
  }

  selectedList(): string[] {
    const value = this.control().value;
    return Array.isArray(value) ? value : [];
  }

  /** Keeps a saved value visible even if it was removed from the master list. */
  orphan(): string {
    const value = this.control().value;
    return typeof value === 'string' && value && !this.options().includes(value) ? value : '';
  }

  photo(): string {
    const value = this.control().value;
    return typeof value === 'string' && value.startsWith('data:image/') ? value : '';
  }

  toggle(option: string, checked: boolean): void {
    const current = this.selectedList();
    const next = checked ? [...current, option] : current.filter(item => item !== option);
    const control = this.control();
    control.setValue(this.options().filter(item => next.includes(item)));
    control.markAsDirty();
    control.markAsTouched();
  }

  async pickPhoto(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    const control = this.control();
    control.markAsTouched();
    if (!['image/png', 'image/jpeg'].includes(file.type)) { control.setErrors({ fileType: true }); return; }
    if (file.size > MAX_PHOTO_BYTES) { control.setErrors({ fileSize: true }); return; }
    control.setValue(await readFileAsDataUrl(file));
    control.markAsDirty();
  }
}
