import { ChangeDetectionStrategy, Component, forwardRef, input, output, signal } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { IconComponent } from '../icon.component';

@Component({
  selector: 'app-search-field',
  imports: [IconComponent],
  template: '<app-icon name="search" aria-hidden="true" /><ng-content select="input" />',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SearchFieldComponent {}

@Component({
  selector: 'app-select-field',
  imports: [IconComponent],
  template: `
    @if (leadingIcon(); as icon) {
      <app-icon class="ui-select-prefix" [name]="icon" aria-hidden="true" />
    }
    <ng-content select="select" />
    <app-icon class="ui-select-chevron" name="chevron-down" aria-hidden="true" />
  `,
  host: { '[class.ui-select-has-prefix]': '!!leadingIcon()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SelectFieldComponent {
  readonly leadingIcon = input<string>();
}

/**
 * Shared date field for all HRMS forms. It keeps the native calendar's locale
 * support and keyboard behavior while presenting one consistent control and
 * calendar trigger throughout the application.
 */
@Component({
  selector: 'app-date-picker',
  imports: [IconComponent],
  template: `
    <input #control class="ui-control ui-date-picker-input" type="date"
      [id]="id()" [min]="min()" [max]="max()" [required]="required()"
      [attr.aria-label]="ariaLabel()" [disabled]="disabled()" [value]="value()"
      (input)="update(control.value)" (blur)="onTouched()" />
    <button type="button" class="ui-date-picker-trigger" [disabled]="disabled()"
      [attr.aria-label]="calendarLabel()" (click)="open(control)">
      <app-icon name="calendar" aria-hidden="true" />
    </button>
  `,
  host: { class: 'ui-date-picker' },
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => DatePickerComponent), multi: true }],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DatePickerComponent implements ControlValueAccessor {
  readonly id = input<string>();
  readonly min = input<string>();
  readonly max = input<string>();
  readonly required = input(false);
  readonly ariaLabel = input<string>();
  readonly calendarLabel = input('Open calendar');
  readonly valueChange = output<string>();
  protected readonly value = signal('');
  protected readonly disabled = signal(false);
  private onChange: (value: string) => void = () => undefined;
  protected onTouched: () => void = () => undefined;

  writeValue(value: string | null): void { this.value.set(value ?? ''); }
  registerOnChange(fn: (value: string) => void): void { this.onChange = fn; }
  registerOnTouched(fn: () => void): void { this.onTouched = fn; }
  setDisabledState(disabled: boolean): void { this.disabled.set(disabled); }

  protected update(value: string): void {
    this.value.set(value);
    this.onChange(value);
    this.valueChange.emit(value);
  }

  protected open(control: HTMLInputElement): void {
    control.focus();
    if ('showPicker' in HTMLInputElement.prototype) {
      try { control.showPicker(); } catch { /* Browser requires a direct user action; focus still exposes the picker. */ }
    }
  }
}
