import { AlertComponent } from '../shared/ui/ui-alert';
import { DataTableComponent } from '../shared/ui/ui-data-table';
import { monthAndYear } from '../core/date-format';
import { afterNextRender, ChangeDetectionStrategy, Component, computed, ElementRef, inject, Injector, linkedSignal, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { EmployeeStore, employeeName } from '../employees/employee.store';
import { OperationStatusService } from '../operations/operation-status.service';
import { IconComponent } from '../shared/icon.component';
import { downloadCsv } from '../shared/record-output';
import { WorkspaceService } from '../shared/workspace.service';
import { DatePickerComponent, SearchFieldComponent, SelectFieldComponent, SelectOptionsComponent } from '../shared/ui/ui-fields';
import { ButtonDirective, ControlDirective, DialogDirective, PanelDirective, StatusComponent, PageHeaderDirective } from '../shared/ui/ui-primitives';
import { TabsComponent, UiTab } from '../shared/ui/ui-tabs';

type TabId = 'Pending' | 'Approved' | 'Declined' | 'balances' | 'calendar';
const tabIds: readonly TabId[] = ['Pending', 'Approved', 'Declined', 'balances', 'calendar'];
type Session = 'Full day' | 'First half' | 'Second half';

interface LeaveRequest { id: string; employeeId: string; name: string; team: string; type: string; start: string; end: string; days: number; session: Session; reason: string; status: string; byHr: boolean }

export const leaveTypes = [
  { code: 'CL', name: 'Casual leave', quota: 12 },
  { code: 'SL', name: 'Sick leave', quota: 8 },
  { code: 'EL', name: 'Earned leave', quota: 18 },
  { code: 'CO', name: 'Comp-off', quota: 2 },
] as const;

const TODAY = new Date().toISOString().slice(0, 10);
const day = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const iso = (date: Date) => date.toISOString().slice(0, 10);
const parse = (text: string) => new Date(`${text}T00:00:00Z`);
const seedDates = (text: string) => { const value = Date.parse(`${text} UTC`); return Number.isNaN(value) ? TODAY : iso(new Date(value)); };

function workingDays(start: string, end: string): number {
  let count = 0;
  for (let date = parse(start); iso(date) <= end; date.setUTCDate(date.getUTCDate() + 1)) if (date.getUTCDay() !== 0) count++;
  return count;
}

function hash(text: string): number {
  let value = 11;
  for (const char of text) value = (value * 33 + char.charCodeAt(0)) >>> 0;
  return value;
}

/** Leave: decide requests (one at a time or in bulk), see balances and the team calendar, apply on behalf. */
@Component({
  selector: 'app-leave',
  imports: [AlertComponent, SelectOptionsComponent, PageHeaderDirective, FormsModule, RouterLink, IconComponent, ButtonDirective, ControlDirective, DialogDirective, PanelDirective, StatusComponent, DatePickerComponent, SearchFieldComponent, SelectFieldComponent, DataTableComponent, TabsComponent],
  templateUrl: './leave.component.html',
  styleUrl: './leave.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LeaveComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly operations = inject(OperationStatusService);
  private readonly people = inject(EmployeeStore);
  protected readonly workspace = inject(WorkspaceService);
  private readonly injector = inject(Injector);
  private readonly declineDialog = viewChild<ElementRef<HTMLDialogElement>>('declineDialog');
  private readonly query = toSignal(this.route.queryParamMap, { requireSync: true });
  private readonly revision = signal(0);

  protected readonly types = leaveTypes;
  protected readonly sessions: readonly Session[] = ['Full day', 'First half', 'Second half'];
  protected readonly feedback = signal('');
  protected readonly error = signal('');
  protected readonly selected = signal<ReadonlySet<string>>(new Set());
  protected readonly search = linkedSignal(() => this.query().get('search') ?? '');
  protected readonly pendingDecline = signal<readonly LeaveRequest[] | null>(null);
  protected readonly applying = signal(false);
  protected readonly draft = signal({ employeeId: '', type: 'Casual leave', start: '', end: '', session: 'Full day' as Session, reason: '' });

  private readonly companyId = computed(() => this.workspace.company().id);
  private readonly storeKey = computed(() => `hr-xpert.leave.v1.${this.companyId()}`);
  private readonly employees = computed(() => this.people.list(this.companyId()));

  private readonly onBehalf = computed<LeaveRequest[]>(() => {
    this.revision();
    try {
      const saved = JSON.parse(localStorage.getItem(this.storeKey()) ?? '[]');
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });

  /** Requests from the leave module plus any applied on an employee's behalf here. */
  protected readonly requests = computed<LeaveRequest[]>(() => {
    const seeded = this.operations.records(this.companyId(), 'leave').map(record => {
      const start = seedDates(record.fields['start'] ?? '');
      const end = seedDates(record.fields['end'] ?? '') || start;
      return { id: record.id, employeeId: '', name: record.name, team: record.context.split(' · ')[0], type: record.fields['type'] ?? 'Leave', start, end,
        days: Number.parseFloat(record.fields['days'] ?? '1') || 1, session: 'Full day' as Session, reason: record.note ?? '', status: record.status, byHr: false };
    });
    const extra = this.onBehalf().map(request => ({ ...request, status: this.operations.statusOf(this.companyId(), request.id) ?? request.status }));
    return [...extra, ...seeded];
  });

  protected readonly tab = computed<TabId>(() => {
    const value = this.query().get('tab') as TabId | null;
    return value && tabIds.includes(value) ? value : 'Pending';
  });
  protected readonly counts = computed(() => {
    const count = (status: string) => this.requests().filter(request => request.status === status).length;
    return { Pending: count('Pending'), Approved: count('Approved'), Declined: count('Declined') };
  });
  protected readonly outToday = computed(() => this.requests().filter(request => request.status === 'Approved' && request.start <= TODAY && request.end >= TODAY).length);
  protected readonly tabs = computed<UiTab[]>(() => [
    { id: 'Pending', label: 'Pending', icon: 'clock', badge: String(this.counts().Pending), badgeTone: 'warning' },
    { id: 'Approved', label: 'Approved', icon: 'check-circle', badge: String(this.counts().Approved) },
    { id: 'Declined', label: 'Declined', icon: 'x' },
    { id: 'balances', label: 'Balances', icon: 'wallet' },
    { id: 'calendar', label: 'Team calendar', icon: 'calendar' },
  ]);

  protected readonly visible = computed(() => {
    const query = this.search().trim().toLowerCase();
    return this.requests().filter(request => request.status === this.tab() && (!query || `${request.name} ${request.team} ${request.type} ${request.id}`.toLowerCase().includes(query)));
  });
  protected readonly allSelected = computed(() => this.visible().length > 0 && this.visible().every(request => this.selected().has(request.id)));

  // ---- Balances ----
  protected readonly balances = computed(() => {
    const query = this.search().trim().toLowerCase();
    return this.employees().filter(employee => !query || `${employeeName(employee)} ${employee.id}`.toLowerCase().includes(query)).map(employee => ({
      id: employee.id,
      name: employeeName(employee),
      team: String(employee.department ?? ''),
      items: this.types.map(type => {
        const used = hash(employee.id + type.code) % (type.quota + 1) / 2;
        const taken = this.requests().filter(request => request.employeeId === employee.id && request.type === type.name && request.status !== 'Declined').reduce((sum, request) => sum + request.days, 0);
        const left = Math.max(0, type.quota - Math.round(used) - taken);
        return { code: type.code, name: type.name, quota: type.quota, left, percent: Math.round(left / type.quota * 100) };
      }),
    }));
  });

  // ---- Team calendar ----
  protected readonly calendarMonth = signal(TODAY.slice(0, 7));
  protected readonly calendarTitle = computed(() => monthAndYear.format(parse(`${this.calendarMonth()}-01`)));
  protected readonly calendarDays = computed(() => {
    const [year, monthIndex] = this.calendarMonth().split('-').map(Number);
    const count = new Date(Date.UTC(year, monthIndex, 0)).getUTCDate();
    return Array.from({ length: count }, (_, index) => {
      const date = `${this.calendarMonth()}-${String(index + 1).padStart(2, '0')}`;
      return { date, day: index + 1, weekday: 'SMTWTFS'[parse(date).getUTCDay()], off: parse(date).getUTCDay() === 0, today: date === TODAY, holiday: date.endsWith('-12-25') || date.endsWith('-01-26') };
    });
  });
  protected readonly calendarRows = computed(() => {
    const query = this.search().trim().toLowerCase();
    const requests = this.requests().filter(request => request.status !== 'Declined');
    const names = Array.from(new Set(requests.map(request => request.name)))
      .filter(name => !query || name.toLowerCase().includes(query));
    return names.map(name => ({
      name,
      cells: this.calendarDays().map(item => {
        const match = requests.find(request => request.name === name && request.start <= item.date && request.end >= item.date && !item.off);
        return { ...item, request: match, code: match ? this.code(match.type) : '' };
      }),
    })).filter(row => row.cells.some(cell => cell.request));
  });

  protected code(type: string): string {
    return this.types.find(item => item.name === type)?.code ?? (type.includes('Half') ? 'HD' : 'LV');
  }

  protected range(request: LeaveRequest): string {
    return request.start === request.end ? day.format(parse(request.start)) : `${day.format(parse(request.start))} – ${day.format(parse(request.end))}`;
  }

  protected initials(name: string): string {
    return name.split(/\s+/).map(part => part.charAt(0)).join('').slice(0, 2).toUpperCase();
  }

  protected selectTab(id: string): void {
    this.selected.set(new Set());
    this.error.set('');
    void this.router.navigate([], { relativeTo: this.route, queryParams: { tab: id === 'Pending' ? null : id }, replaceUrl: true });
  }

  protected clearSearch(): void {
    this.search.set('');
    if (this.query().has('search')) {
      void this.router.navigate([], { relativeTo: this.route, queryParams: { search: null }, queryParamsHandling: 'merge', replaceUrl: true });
    }
  }

  protected toggle(id: string, on: boolean): void {
    const next = new Set(this.selected());
    if (on) next.add(id); else next.delete(id);
    this.selected.set(next);
  }

  protected toggleAll(on: boolean): void {
    this.selected.set(on ? new Set(this.visible().map(request => request.id)) : new Set());
  }

  protected requestDecline(ids: readonly string[]): void {
    const targets = this.requests().filter(request => ids.includes(request.id));
    if (!targets.length) return;
    this.pendingDecline.set(targets);
    afterNextRender(() => this.declineDialog()?.nativeElement.showModal(), { injector: this.injector });
  }

  protected confirmDecline(): void {
    const targets = this.pendingDecline() ?? [];
    this.declineDialog()?.nativeElement.close();
    this.decide(targets.map(item => item.id), 'Declined');
  }

  protected decide(ids: readonly string[], status: 'Approved' | 'Declined'): void {
    if (!ids.length) return;
    const ok = ids.every(id => this.operations.update(this.companyId(), id, status));
    this.selected.set(new Set());
    this.error.set(ok ? '' : 'This browser could not save every decision.');
    this.feedback.set(ok ? `${ids.length} ${ids.length === 1 ? 'request' : 'requests'} ${status.toLowerCase()}.` : '');
  }

  protected shiftMonth(by: number): void {
    const [year, monthIndex] = this.calendarMonth().split('-').map(Number);
    this.calendarMonth.set(iso(new Date(Date.UTC(year, monthIndex - 1 + by, 1))).slice(0, 7));
  }

  protected patch(changes: Partial<ReturnType<typeof this.draft>>): void {
    this.draft.update(current => ({ ...current, ...changes }));
    this.error.set('');
  }

  protected readonly draftDays = computed(() => {
    const draft = this.draft();
    if (!draft.start || !(draft.end || draft.start)) return 0;
    const end = draft.end || draft.start;
    if (end < draft.start) return 0;
    return draft.session !== 'Full day' ? 0.5 : workingDays(draft.start, end);
  });
  protected readonly draftBalance = computed(() => {
    const draft = this.draft();
    return this.balances().find(row => row.id === draft.employeeId)?.items.find(item => item.name === draft.type)?.left;
  });

  protected apply(): void {
    const draft = this.draft();
    const employee = this.employees().find(item => item.id === draft.employeeId);
    const end = draft.session !== 'Full day' ? draft.start : draft.end || draft.start;
    const problem = !employee ? 'Choose the employee.'
      : !draft.start ? 'Choose the start date.'
      : end < draft.start ? 'The end date must be on or after the start date.'
      : !this.draftDays() ? 'The dates cover only weekly offs. Choose working days.'
      : this.draftBalance() !== undefined && this.draftDays() > this.draftBalance()! ? `Only ${this.draftBalance()} days of ${draft.type.toLowerCase()} are left.`
      : !draft.reason.trim() ? 'Enter a reason. It is shown to the approver.'
      : '';
    if (problem) return this.error.set(problem);
    const request: LeaveRequest = {
      id: `LV-${Date.now().toString(36).toUpperCase()}`, employeeId: employee!.id, name: employeeName(employee!), team: String(employee!.department ?? ''),
      type: draft.type, start: draft.start, end, days: this.draftDays(), session: draft.session, reason: draft.reason.trim(), status: 'Pending', byHr: true,
    };
    try {
      localStorage.setItem(this.storeKey(), JSON.stringify([request, ...this.onBehalf()]));
      this.revision.update(value => value + 1);
    } catch {
      return this.error.set('This browser could not save the request.');
    }
    this.applying.set(false);
    this.draft.set({ employeeId: '', type: 'Casual leave', start: '', end: '', session: 'Full day', reason: '' });
    this.feedback.set(`Leave applied for ${request.name}: ${request.days} ${request.days === 1 ? 'day' : 'days'}, waiting for approval.`);
    this.selectTab('Pending');
  }

  protected employeeOptions = computed(() => this.employees().map(employee => ({ id: employee.id, label: `${employeeName(employee)} · ${employee.id}` })));

  protected export(): void {
    downloadCsv(`${this.companyId()}-leave-balances`, [
      ['Employee', 'Code', ...this.types.map(type => `${type.name} left`)],
      ...this.balances().map(row => [row.name, row.id, ...row.items.map(item => item.left)]),
    ]);
    this.feedback.set('Leave balances exported to CSV.');
  }
}
