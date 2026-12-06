import { ChangeDetectionStrategy, Component, computed, ElementRef, forwardRef, inject, input, output, signal } from '@angular/core';
import { ControlValueAccessor, FormsModule, NG_VALUE_ACCESSOR } from '@angular/forms';
import { monthAndYear, paddedDay, parseDateOnly } from '../../core/date-format';
import { IconComponent } from '../icon.component';
import { ButtonDirective } from './ui-primitives';
import { SelectOption, matchesOption, normalizeOptions } from './select-options';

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

/** Supplies options to a native select while preserving its Angular forms accessor. */
@Component({
  selector: 'select[appSelectOptions]',
  imports: [FormsModule],
  template: `
    <ng-content select="option, optgroup" />
    @for (item of options(); track item.option.value) {
      <option [value]="item.option.value" [disabled]="item.option.disabled ?? false" [hidden]="item.hidden">{{ item.option.label }}</option>
    }
    @if (loading()) { <option disabled>Loading options…</option> }
    @else if (optionFilter() && !hasMatches()) { <option disabled>No matching options</option> }
  `,
  host: { class: 'ui-select-options', '[attr.aria-busy]': 'loading() || null' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SelectOptionsComponent {
  readonly source = input.required<readonly (string | SelectOption)[]>({ alias: 'appSelectOptions' });
  readonly loading = input(false);
  readonly optionFilter = input('');
  protected readonly options = computed(() => normalizeOptions(this.source()).map(option => ({
    option, hidden: !matchesOption(option, this.optionFilter()),
  })));
  protected readonly hasMatches = computed(() => this.options().some(item => !item.hidden));
}

interface CalendarDay { iso: string; day: number; outside: boolean; disabled: boolean; today: boolean; }
const yearLabel = new Intl.DateTimeFormat('en-IN', { year: 'numeric', timeZone: 'UTC' });
const shortMonthAndYear = new Intl.DateTimeFormat('en-IN', { month: 'short', year: 'numeric', timeZone: 'UTC' });
const shortMonth = new Intl.DateTimeFormat('en-IN', { month: 'short', timeZone: 'UTC' });
const fullDate = new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const DAY_MS = 86_400_000;
const isoDate = (date: Date) => date.toISOString().slice(0, 10);

/** Shared, locale-aware date picker used by HRMS forms. */
@Component({
  selector: 'app-date-picker',
  imports: [IconComponent, ButtonDirective],
  template: `
    <input class="ui-control ui-date-picker-input" type="text" readonly
      [id]="id()" [required]="required()" [attr.aria-label]="ariaLabel()"
      [attr.aria-required]="required() || null" [disabled]="disabled()" [value]="displayValue()"
      [attr.aria-expanded]="open()" aria-haspopup="dialog" (click)="toggle($event)"
      (keydown.enter)="toggle($event)" (keydown.space)="toggle($event)" (keydown.escape)="close()" (blur)="onTouched()" />
    <button type="button" class="ui-date-picker-trigger" [disabled]="disabled()"
      [attr.aria-label]="calendarLabel()" [attr.aria-expanded]="open()" (click)="toggle($event)">
      <app-icon name="calendar" aria-hidden="true" />
    </button>
    @if (open()) {
      <div class="ui-calendar-popover" role="dialog" [attr.aria-label]="calendarLabel()" (keydown.escape)="close()">
        <div class="ui-calendar-heading">
          <button type="button" appButton="quiet" iconOnly class="ui-calendar-nav" [attr.aria-label]="mode() === 'month' ? 'Previous year' : 'Previous month'" (click)="movePeriod(-1)"><app-icon name="chevron-left" /></button>
          <strong>{{ periodLabel() }}</strong>
          <button type="button" appButton="quiet" iconOnly class="ui-calendar-nav" [attr.aria-label]="mode() === 'month' ? 'Next year' : 'Next month'" (click)="movePeriod(1)"><app-icon name="chevron-right" /></button>
        </div>
        @if (mode() === 'date') {
          <div class="ui-calendar-weekdays" aria-hidden="true">@for (weekday of weekdays; track weekday) { <span>{{ weekday }}</span> }</div>
          <div class="ui-calendar-grid" role="group" [attr.aria-label]="periodLabel()" (keydown)="moveFocus($event, 7)">
            @for (day of calendarDays(); track day.iso) {
              <button type="button" class="ui-calendar-day" [class.is-outside]="day.outside"
                [class.is-today]="day.today" [class.is-selected]="day.iso === value()" [disabled]="day.disabled"
                [attr.aria-label]="dateLabel(day.iso)" [attr.aria-current]="day.today ? 'date' : null" [attr.aria-pressed]="day.iso === value()" (click)="select(day.iso)">{{ day.day }}</button>
            }
          </div>
        } @else {
          <div class="ui-calendar-months" role="group" [attr.aria-label]="periodLabel()" (keydown)="moveFocus($event, 3)">
            @for (month of months(); track month.value) {
              <button type="button" class="ui-calendar-month" [class.is-selected]="month.value === value()" [attr.aria-pressed]="month.value === value()"
                [class.is-today]="month.value === today.slice(0, 7)" [disabled]="month.disabled" (click)="select(month.value)">{{ month.label }}</button>
            }
          </div>
        }
        <div class="ui-calendar-footer">
          <button type="button" appButton="quiet" class="ui-calendar-action" [disabled]="todayBlocked()" (click)="selectToday()">{{ mode() === 'month' ? 'This month' : 'Today' }}</button>
          <button type="button" appButton="secondary" class="ui-calendar-action" (click)="close()">Done</button>
        </div>
      </div>
    }
  `,
  host: { class: 'ui-date-picker', '[class.ui-date-picker-upward]': 'openUpward()', '[class.ui-date-picker-open]': 'open()' },
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => DatePickerComponent), multi: true }],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DatePickerComponent implements ControlValueAccessor {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly id = input<string>();
  readonly mode = input<'date' | 'month'>('date');
  readonly min = input<string | number>();
  readonly max = input<string | number>();
  readonly required = input(false);
  readonly ariaLabel = input<string>();
  readonly calendarLabel = input('Open calendar');
  readonly valueChange = output<string>();
  protected readonly weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  protected readonly months = computed(() => Array.from({ length: 12 }, (_, index) => {
    const value = `${this.activeMonth().slice(0, 4)}-${String(index + 1).padStart(2, '0')}`;
    return { value, label: shortMonth.format(parseDateOnly(`${value}-01`)), disabled: this.isBlocked(value) };
  }));
  protected readonly today = isoDate(new Date());
  protected readonly todayBlocked = computed(() => this.isBlocked(this.mode() === 'month' ? this.today.slice(0, 7) : this.today));
  protected readonly value = signal('');
  protected readonly disabled = signal(false);
  protected readonly open = signal(false);
  protected readonly openUpward = signal(false);
  private readonly activeMonth = signal(this.today.slice(0, 7));
  private opener: HTMLElement | null = null;
  protected readonly periodLabel = computed(() => (this.mode() === 'month' ? yearLabel : monthAndYear).format(parseDateOnly(`${this.activeMonth()}-01`)));
  protected readonly displayValue = computed(() => {
    const value = this.value();
    if (!value) return '';
    return (this.mode() === 'month' ? shortMonthAndYear : paddedDay).format(parseDateOnly(this.mode() === 'month' ? `${value}-01` : value));
  });
  protected readonly calendarDays = computed<CalendarDay[]>(() => {
    const month = parseDateOnly(`${this.activeMonth()}-01`);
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
    this.onTouched();
    this.valueChange.emit(value);
    this.close();
  }

  protected toggle(event: Event): void {
    event.preventDefault();
    if (this.disabled()) return;
    if (this.open()) {
      this.close();
      return;
    }
    this.opener = event.currentTarget instanceof HTMLElement ? event.currentTarget : null;
    const value = this.value();
    this.activeMonth.set((value || this.today).slice(0, 7));
    this.open.set(true);
    requestAnimationFrame(() => {
      this.positionPopover();
      const popover = this.host.nativeElement.querySelector('.ui-calendar-popover');
      const target = popover?.querySelector<HTMLElement>('.is-selected:not(:disabled)')
        ?? popover?.querySelector<HTMLElement>('.is-today:not(:disabled)')
        ?? popover?.querySelector<HTMLElement>('button:not(:disabled)');
      target?.focus();
    });
  }

  protected close(): void {
    this.open.set(false);
    this.openUpward.set(false);
    this.opener?.focus();
    this.opener = null;
  }

  protected moveFocus(event: KeyboardEvent, columns: number): void {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns }[event.key];
    if (!step || !(event.currentTarget instanceof HTMLElement)) return;
    const items = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('button'));
    const current = items.findIndex(item => item === event.target);
    if (current < 0) return;
    event.preventDefault();
    for (let index = current + step; index >= 0 && index < items.length; index += step) {
      if (items[index].disabled) continue;
      items[index].focus();
      break;
    }
  }
  protected movePeriod(offset: number): void {
    const date = parseDateOnly(`${this.activeMonth()}-01`);
    if (this.mode() === 'month') date.setUTCFullYear(date.getUTCFullYear() + offset);
    else date.setUTCMonth(date.getUTCMonth() + offset);
    this.activeMonth.set(isoDate(date).slice(0, 7));
  }
  protected selectToday(): void { this.select(this.mode() === 'month' ? this.today.slice(0, 7) : this.today); }
  protected dateLabel(value: string): string { return fullDate.format(parseDateOnly(value)); }
  private positionPopover(): void {
    if (!this.open()) return;
    const host = this.host.nativeElement;
    const popover = host.querySelector<HTMLElement>('.ui-calendar-popover');
    if (!popover) return;
    const hostRect = host.getBoundingClientRect();
    const popoverHeight = popover.getBoundingClientRect().height;
    const below = window.innerHeight - hostRect.bottom;
    const above = hostRect.top;
    this.openUpward.set(below < popoverHeight + 8 && above > below);
  }
  private isBlocked(value: string): boolean {
    const min = this.min() == null ? '' : String(this.min());
    const max = this.max() == null ? '' : String(this.max());
    return (!!min && value < min) || (!!max && value > max);
  }
}
