import { AlertComponent } from '../shared/ui/ui-alert';
import { DataTableComponent } from '../shared/ui/ui-data-table';
import { monthAndYear } from '../core/date-format';
import { afterNextRender, ChangeDetectionStrategy, Component, computed, ElementRef, inject, Injector, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EmployeeStore, employeeName } from '../employees/employee.store';
import { IconComponent } from '../shared/icon.component';
import { downloadCsv } from '../shared/record-output';
import { WorkspaceService } from '../shared/workspace.service';
import { ButtonDirective, DialogDirective, PanelDirective, PageHeaderDirective } from '../shared/ui/ui-primitives';

type Mark = 'P' | 'L' | 'A' | 'LV' | 'WO' | 'H' | '';
const marks: Record<Exclude<Mark, ''>, string> = { P: 'Present', L: 'Late', A: 'Absent', LV: 'Leave', WO: 'Weekly off', H: 'Holiday' };
const cycle: Mark[] = ['P', 'L', 'A', 'LV'];
const holidays = ['2026-10-02', '2026-10-20', '2026-11-08', '2026-12-25', '2027-01-26'];
const TODAY = new Date().toISOString().slice(0, 10);

function hash(text: string): number {
  let value = 7;
  for (const char of text) value = (value * 31 + char.charCodeAt(0)) >>> 0;
  return value;
}

/** Monthly attendance register: one row per employee, one cell per day. HR corrects cells, then locks the month for payroll. */
@Component({
  selector: 'app-attendance-register',
  imports: [AlertComponent, PageHeaderDirective, RouterLink, IconComponent, ButtonDirective, DialogDirective, PanelDirective, DataTableComponent],
  templateUrl: './attendance-register.component.html',
  styleUrl: './attendance-register.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AttendanceRegisterComponent {
  private readonly people = inject(EmployeeStore);
  private readonly injector = inject(Injector);
  private readonly lockDialog = viewChild<ElementRef<HTMLDialogElement>>('lockDialog');
  protected readonly workspace = inject(WorkspaceService);
  protected readonly legend = Object.entries(marks) as [Exclude<Mark, ''>, string][];
  /** In the first days of a month HR is closing the previous one, so open that month. */
  protected readonly month = signal(Number(TODAY.slice(8, 10)) <= 5
    ? new Date(Date.UTC(Number(TODAY.slice(0, 4)), Number(TODAY.slice(5, 7)) - 2, 1)).toISOString().slice(0, 7)
    : TODAY.slice(0, 7));
  protected readonly pendingLockAction = signal<'lock' | 'reopen' | null>(null);
  protected readonly feedback = signal<{ text: string; tone: 'success' | 'danger' } | null>(null);
  private readonly revision = signal(0);

  private readonly storeKey = computed(() => `hr-xpert.attendance-register.v1.${this.workspace.company().id}`);
  private readonly saved = computed<{ locked: string[]; overrides: Record<string, Mark> }>(() => {
    this.revision();
    try {
      const value = JSON.parse(localStorage.getItem(this.storeKey()) ?? 'null');
      if (value && Array.isArray(value.locked) && value.overrides) return value;
    } catch { /* use defaults */ }
    return { locked: [], overrides: {} };
  });

  protected readonly title = computed(() => monthAndYear.format(new Date(`${this.month()}-01T00:00:00Z`)));
  protected readonly locked = computed(() => this.saved().locked.includes(this.month()));
  protected readonly days = computed(() => {
    const [year, month] = this.month().split('-').map(Number);
    const count = new Date(Date.UTC(year, month, 0)).getUTCDate();
    return Array.from({ length: count }, (_, index) => {
      const date = `${this.month()}-${String(index + 1).padStart(2, '0')}`;
      const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
      return { date, day: index + 1, weekday: 'SMTWTFS'[weekday], off: weekday === 0, holiday: holidays.includes(date), future: date > TODAY };
    });
  });
  protected readonly lockDate = computed(() => {
    const [year, month] = this.month().split('-').map(Number);
    return new Date(Date.UTC(year, month, 2)).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  });

  protected readonly rows = computed(() => {
    const overrides = this.saved().overrides;
    return this.people.list(this.workspace.company().id).map(employee => {
      const cells = this.days().map(day => {
        const key = `${employee.id}:${day.date}`;
        const mark: Mark = day.future ? '' : day.holiday ? 'H' : day.off ? 'WO' : overrides[key] ?? this.generated(employee.id, day.date);
        return { ...day, key, mark, corrected: key in overrides };
      });
      const count = (mark: Mark) => cells.filter(cell => cell.mark === mark).length;
      return { id: employee.id, name: employeeName(employee), cells, present: count('P') + count('L'), late: count('L'), lop: count('A'), leave: count('LV') };
    });
  });

  protected readonly summary = computed(() => {
    const rows = this.rows();
    const scheduled = rows.reduce((sum, row) => sum + row.present + row.lop + row.leave, 0);
    const present = rows.reduce((sum, row) => sum + row.present, 0);
    return {
      rate: scheduled ? Math.round(present / scheduled * 1000) / 10 : 0,
      late: rows.reduce((sum, row) => sum + row.late, 0),
      lop: rows.reduce((sum, row) => sum + row.lop, 0),
      lopPeople: rows.filter(row => row.lop).length,
      overtime: rows.reduce((sum, row) => sum + (hash(row.id + this.month()) % 9), 0),
    };
  });

  protected label(mark: Mark): string {
    return mark ? marks[mark] : 'Not yet';
  }

  protected shift(by: number): void {
    const [year, month] = this.month().split('-').map(Number);
    const next = new Date(Date.UTC(year, month - 1 + by, 1)).toISOString().slice(0, 7);
    if (next > TODAY.slice(0, 7)) return;
    this.month.set(next);
    this.feedback.set(null);
  }

  /** Cycles a working-day cell through present, late, absent and leave. Locked months can't change. */
  protected correct(cell: { key: string; mark: Mark; off: boolean; holiday: boolean; future: boolean }): void {
    if (this.locked() || cell.off || cell.holiday || cell.future) return;
    const next = cycle[(cycle.indexOf(cell.mark) + 1) % cycle.length];
    this.write({ ...this.saved(), overrides: { ...this.saved().overrides, [cell.key]: next } }, `Corrected to ${marks[next as Exclude<Mark, ''>].toLowerCase()}.`);
  }

  protected requestLock(): void {
    if (!this.rows().length) return;
    this.pendingLockAction.set(this.locked() ? 'reopen' : 'lock');
    afterNextRender(() => this.lockDialog()?.nativeElement.showModal(), { injector: this.injector });
  }

  protected confirmLock(): void {
    this.lockDialog()?.nativeElement.close();
    this.toggleLock();
  }

  protected toggleLock(): void {
    const saved = this.saved();
    const locked = this.locked() ? saved.locked.filter(month => month !== this.month()) : [...saved.locked, this.month()];
    this.write({ ...saved, locked }, this.locked() ? `${this.title()} reopened for corrections.` : `${this.title()} locked. Payroll uses these figures.`);
  }

  protected export(): void {
    downloadCsv(`${this.workspace.company().id}-attendance-${this.month()}`, [
      ['Employee', 'Code', ...this.days().map(day => String(day.day)), 'Present', 'Late', 'LOP', 'Leave'],
      ...this.rows().map(row => [row.name, row.id, ...row.cells.map(cell => cell.mark), row.present, row.late, row.lop, row.leave]),
    ]);
    this.feedback.set({ text: `${this.title()} register exported to CSV.`, tone: 'success' });
  }

  private generated(id: string, date: string): Mark {
    const roll = hash(id + date) % 100;
    return roll < 4 ? 'A' : roll < 10 ? 'LV' : roll < 20 ? 'L' : 'P';
  }

  private write(value: { locked: string[]; overrides: Record<string, Mark> }, message: string): void {
    try {
      localStorage.setItem(this.storeKey(), JSON.stringify(value));
      this.revision.update(current => current + 1);
      this.feedback.set({ text: message, tone: 'success' });
    } catch {
      this.feedback.set({ text: 'This browser could not save the change.', tone: 'danger' });
    }
  }
}
