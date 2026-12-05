import { ChangeDetectionStrategy, Component, computed, forwardRef, input, output, signal } from '@angular/core';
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

interface CalendarDay { iso: string; day: number; outside: boolean; disabled: boolean; today: boolean; }
const DAY_MS = 86_400_000;
const isoDate = (date: Date) => date.toISOString().slice(0, 10);
const parseDate = (value: string) => new Date(`${value}T00:00:00Z`);

/** Shared, locale-aware date picker used by HRMS forms. */
@Component({
  selector: 'app-date-picker',
  imports: [IconComponent],
  template: `
    <input class="ui-control ui-date-picker-input" type="text" readonly
      [id]="id()" [required]="required()" [attr.aria-label]="ariaLabel()"
      [attr.aria-required]="required() || null" [disabled]="disabled()" [value]="displayValue()"
      [attr.aria-expanded]="open()" aria-haspopup="dialog" (click)="toggle()"
      (keydown.enter)="toggle()" (keydown.space)="toggle($event)" (keydown.escape)="close()" (blur)="onTouched()" />
    <button type="button" class="ui-date-picker-trigger" [disabled]="disabled()"
      [attr.aria-label]="calendarLabel()" [attr.aria-expanded]="open()" (click)="toggle()">
      <app-icon name="calendar" aria-hidden="true" />
    </button>
    @if (open()) {
      <div class="ui-calendar-popover" role="dialog" [attr.aria-label]="calendarLabel()" (keydown.escape)="close()">
        <div class="ui-calendar-heading">
          <button type="button" class="ui-calendar-nav" aria-label="Previous month" (click)="moveMonth(-1)"><app-icon name="chevron-left" /></button>
          <strong>{{ monthLabel() }}</strong>
          <button type="button" class="ui-calendar-nav" aria-label="Next month" (click)="moveMonth(1)"><app-icon name="chevron-right" /></button>
        </div>
        <div class="ui-calendar-weekdays" aria-hidden="true">@for (weekday of weekdays; track weekday) { <span>{{ weekday }}</span> }</div>
        <div class="ui-calendar-grid" role="grid" [attr.aria-label]="monthLabel()">
          @for (day of calendarDays(); track day.iso) {
            <button type="button" role="gridcell" class="ui-calendar-day" [class.is-outside]="day.outside"
              [class.is-today]="day.today" [class.is-selected]="day.iso === value()" [disabled]="day.disabled"
              [attr.aria-label]="dateLabel(day.iso)" [attr.aria-selected]="day.iso === value()" (click)="select(day.iso)">{{ day.day }}</button>
          }
        </div>
        <div class="ui-calendar-footer"><button type="button" (click)="select(today)">Today</button><button type="button" (click)="close()">Done</button></div>
      </div>
    }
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
  protected readonly weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  protected readonly today = isoDate(new Date());
  protected readonly value = signal('');
  protected readonly disabled = signal(false);
  protected readonly open = signal(false);
  private readonly activeMonth = signal(this.today.slice(0, 7));
  protected readonly monthLabel = computed(() => new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(parseDate(`${this.activeMonth()}-01`)));
  protected readonly displayValue = computed(() => {
    const value = this.value();
    return value ? new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(parseDate(value)) : '';
  });
  protected readonly calendarDays = computed<CalendarDay[]>(() => {
    const month = parseDate(`${this.activeMonth()}-01`);
    const start = new Date(month.getTime() - month.getUTCDay() * DAY_MS);
    return Array.from({ length: 42 }, (_, index) => {
      const date = new Date(start.getTime() + index * DAY_MS);
      const iso = isoDate(date);
      return { iso, day: date.getUTCDate(), outside: iso.slice(0, 7) !== this.activeMonth(), today: iso === this.today, disabled: this.isBlocked(iso) };
    });
  });
  private onChange: (value: string) => void = () => undefined;
  protected onTouched: () => void = () => undefined;

  writeValue(value: string | null): void { this.value.set(value ?? ''); }
  registerOnChange(fn: (value: string) => void): void { this.onChange = fn; }
  registerOnTouched(fn: () => void): void { this.onTouched = fn; }
  setDisabledState(disabled: boolean): void { this.disabled.set(disabled); }

  protected select(value: string): void {
    if (this.isBlocked(value)) return;
    this.value.set(value);
    this.onChange(value);
    this.valueChange.emit(value);
    this.open.set(false);
  }

  protected toggle(event?: Event): void {
    event?.preventDefault();
    if (this.disabled()) return;
    const value = this.value();
    this.activeMonth.set((value || this.today).slice(0, 7));
    this.open.update(open => !open);
  }

  protected close(): void { this.open.set(false); }
  protected moveMonth(offset: number): void {
    const date = parseDate(`${this.activeMonth()}-01`);
    date.setUTCMonth(date.getUTCMonth() + offset);
    this.activeMonth.set(isoDate(date).slice(0, 7));
  }
  protected dateLabel(value: string): string { return new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(parseDate(value)); }
  private isBlocked(value: string): boolean { return (!!this.min() && value < this.min()!) || (!!this.max() && value > this.max()!); }
}
