import { moduleForRoute } from '../platform/platform-catalog';
import { afterNextRender, ChangeDetectionStrategy, Component, computed, ElementRef, inject, Injector, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EmployeeStore } from '../employees/employee.store';
import { OperationStatusService } from '../operations/operation-status.service';
import { IconComponent } from '../shared/icon.component';
import { WorkspaceService } from '../shared/workspace.service';
import { ButtonDirective, ControlDirective, DialogDirective, PanelDirective, PageHeaderDirective } from '../shared/ui/ui-primitives';
import { SelectFieldComponent } from '../shared/ui/ui-fields';
import { ChartComponent } from '../shared/ui/ui-chart';
import { type ApexOptions } from 'apexcharts';
import { DataTableColumn, DataTableComponent } from '../shared/ui/ui-data-table';


type AttendanceMetric = 'Present' | 'On leave';

interface AttendanceDay {
  date: string;
  present: number;
  onLeave: number;
}

interface AttendancePeriod {
  label: string;
  dates: string[];
  counts: ([number, number] | null)[];
}

interface Activity {
  initials: string;
  person: string;
  detail: string;
  module: string;
  time: string;
  route: string;
  record?: string;
}

const periods: AttendancePeriod[] = [
  {
    label: 'Nov 20 – 30, 2026',
    dates: ['Nov 20', 'Nov 23', 'Nov 24', 'Nov 25', 'Nov 26', 'Nov 27', 'Nov 30'],
    counts: [[6, 3], [8, 2], [7, 3], [10, 1], [8, 2], [9, 1], null],
  },
  {
    label: 'Nov 11 – 19, 2026',
    dates: ['Nov 11', 'Nov 12', 'Nov 13', 'Nov 16', 'Nov 17', 'Nov 18', 'Nov 19'],
    counts: [[7, 2], [9, 1], [8, 2], [9, 2], [10, 1], [8, 2], [11, 1]],
  },
];

const activities: Record<'acme' | 'northstar', Activity[]> = {
  acme: [
    { initials: 'AS', person: 'Ananya Sharma', detail: 'submitted a leave request', module: 'Leave', time: 'Nov 30, 10:24 AM', route: '/leave', record: 'LV-1048' },
    { initials: 'RV', person: 'Rahul Verma', detail: 'was added to the employee directory', module: 'People', time: 'Nov 30, 9:16 AM', route: '/employees/EMP-1011' },
    { initials: 'VS', person: 'Vikram Singh', detail: 'requested an attendance correction', module: 'Attendance', time: 'Nov 30, 8:55 AM', route: '/approvals', record: 'AT-9031' },
  ],
  northstar: [
    { initials: 'SK', person: 'Sana Khan', detail: 'was added to the employee directory', module: 'People', time: 'Nov 30, 9:30 AM', route: '/employees/EMP-2003' },
  ],
};

@Component({
  selector: 'app-dashboard',
  imports: [PageHeaderDirective, RouterLink, IconComponent, ButtonDirective, ControlDirective, DialogDirective, PanelDirective, SelectFieldComponent, DataTableComponent, ChartComponent],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardComponent {
  protected readonly attendanceColumns: readonly DataTableColumn<AttendanceDay>[] = [
    { key: 'date', label: 'Workday', rowHeader: true, value: day => day.date },
    { key: 'present', label: 'Present', value: day => day.present },
    { key: 'leave', label: 'On leave', value: day => day.onLeave },
  ];
  protected readonly attendanceDayKey = (day: AttendanceDay) => day.date;
  private readonly workspace = inject(WorkspaceService);
  private readonly operations = inject(OperationStatusService);
  private readonly employeeStore = inject(EmployeeStore);
  private readonly companyId = computed(() => this.workspace.company().id);
  protected readonly companyName = computed(() => this.workspace.company().name);
  protected readonly canOpenApprovals = computed(() => this.workspace.entitled(moduleForRoute('/approvals')?.key));
  private readonly novemberPayroll = computed(() => this.operations.records(this.companyId(), 'payroll')
    .find(record => record.id === 'PR-2026-11'));
  private readonly snapshotAttendance = computed(() => {
    const records = this.operations.records(this.companyId(), 'attendance').filter(record => record.date === '2026-11-30');
    return {
      present: records.filter(record => record.status === 'Present').length,
      onLeave: records.filter(record => record.status === 'On leave').length,
      size: records.length,
    };
  });

  protected readonly periods = periods;
  protected readonly periodIndex = signal(0);
  protected readonly attendanceMetric = signal<AttendanceMetric>('Present');
  protected readonly highlightedDay = signal<number | null>(null);
  protected readonly hasAttendanceHistory = computed(() => this.companyId() === 'acme');
  protected readonly activity = computed(() => activities[this.companyId() as keyof typeof activities] ?? []);
  protected readonly dailyAttendance = computed<AttendanceDay[]>(() => {
    const period = periods[this.periodIndex()];
    const snapshot = this.snapshotAttendance();
    return period.dates.map((date, index) => {
      const [present, onLeave] = period.counts[index] ?? [snapshot.present, snapshot.onLeave];
      return { date, present, onLeave };
    });
  });

  protected readonly metrics = computed(() => {
    const attendance = this.snapshotAttendance();
    const employees = this.employeeStore.employees();
    const onboarding = employees.filter(employee => employee.status === 'Onboarding').length;
    const payroll = this.novemberPayroll();
    const approvals = this.operations.records(this.companyId(), 'approvals').filter(record => record.status === 'Pending').length;
    return [
      { label: 'Total employees', value: employees.length, detail: `${onboarding} onboarding`, icon: 'users', theme: 'brand', route: '/employees' },
      { label: 'Present Nov 30', value: attendance.size ? attendance.present : '—', detail: attendance.size ? 'Completed attendance records' : 'No attendance recorded', icon: 'clock', theme: 'success', route: '/attendance', query: { status: 'Present', period: '2026-11' } },
      { label: 'Pending approvals', value: approvals, detail: 'Awaiting a decision', icon: 'clipboard-check', theme: 'warning', route: '/approvals', query: { status: 'Pending' } },
      { label: 'November payroll', value: payroll ? '₹18.64L' : '—', detail: payroll ? `${payroll.status} · Net pay` : 'No payroll run', icon: 'wallet', theme: 'info', route: '/payroll', query: payroll ? { record: payroll.id } : undefined },
    ].filter(metric => this.workspace.entitled(moduleForRoute(metric.route)?.key));
  });

  protected readonly queues = computed(() => {
    const company = this.companyId();
    const payroll = this.novemberPayroll();
    const pendingApprovals = this.operations.records(company, 'approvals').filter(record => record.status === 'Pending');
    const pendingLeave = pendingApprovals.filter(record => record.id.startsWith('LV-')).length;
    const pendingAttendance = pendingApprovals.length - pendingLeave;
    return [
      { label: pendingLeave === 1 ? 'Leave request' : 'Leave requests', detail: 'Awaiting approval', count: pendingLeave, icon: 'calendar', theme: 'brand', route: '/leave', query: { status: 'Pending' } },
      { label: pendingAttendance === 1 ? 'Attendance correction' : 'Attendance corrections', detail: pendingAttendance === 1 ? 'Exception to review' : 'Exceptions to review', count: pendingAttendance, icon: 'clock', theme: 'warning', route: '/approvals', query: { status: 'Pending' } },
      { label: 'Payroll review', detail: 'November 2026 pay run', count: payroll && ['Draft', 'In review'].includes(payroll.status) ? 1 : 0, icon: 'wallet', theme: 'info', route: '/payroll', query: { record: payroll?.id } },
    ].filter(queue => queue.count > 0 && this.workspace.entitled(moduleForRoute(queue.route)?.key));
  });

  // ---- People widgets (approve in place, out today, coming up) ----
  private readonly injector = inject(Injector);
  private readonly declineDialog = viewChild<ElementRef<HTMLDialogElement>>('declineDialog');
  protected readonly pendingDecline = signal<{ id: string; name: string; summary: string } | null>(null);
  protected readonly decisionNote = signal<{ text: string; tone: 'success' | 'danger' } | null>(null);
  protected readonly waiting = computed(() => this.workspace.entitled('leave')
    ? this.operations.records(this.companyId(), 'approvals').filter(record => record.status === 'Pending').slice(0, 4)
    : []);
  protected readonly outToday = computed(() => this.operations.records(this.companyId(), 'leave')
    .filter(record => record.status === 'Approved').slice(0, 4)
    .map(record => ({ name: record.name, team: record.context.split(' · ')[0], type: record.fields['type'] ?? 'Leave' })));
  protected readonly comingUp = computed(() => {
    const employees = this.employeeStore.list(this.companyId());
    const anniversaries = employees.filter(employee => employee.dateOfJoining?.slice(5, 7) === '12' && employee.dateOfJoining < '2026-01-01').slice(0, 2);
    const joiners = employees.filter(employee => employee.status === 'Onboarding');
    return [
      ...(anniversaries.length ? [{ icon: 'star', theme: 'brand', title: 'Work anniversary', detail: anniversaries.map(employee => `${employee.firstName} ${employee.lastName}`).join(', ') + ' · this month' }] : []),
      ...(joiners.length ? [{ icon: 'user-plus', theme: 'success', title: `${joiners.length} new ${joiners.length === 1 ? 'joiner' : 'joiners'}`, detail: 'Onboarding in progress' }] : []),
      { icon: 'calendar', theme: 'info', title: 'Christmas holiday', detail: 'Friday, 25 Dec · all branches' },
      { icon: 'lock', theme: 'warning', title: 'Attendance lock', detail: 'November attendance closes 2 Dec for December payroll' },
    ];
  });

  protected initials(name: string): string {
    return name.split(/\s+/).map(part => part.charAt(0)).join('').slice(0, 2).toUpperCase();
  }

  protected requestDecline(item: { id: string; name: string; fields: Record<string, string> }): void {
    const summary = [item.fields['type'], item.fields['days'] || item.fields['amount']].filter(Boolean).join(' · ');
    this.pendingDecline.set({ id: item.id, name: item.name, summary });
    afterNextRender(() => this.declineDialog()?.nativeElement.showModal(), { injector: this.injector });
  }

  protected confirmDecline(): void {
    const target = this.pendingDecline();
    this.declineDialog()?.nativeElement.close();
    if (!target) return;
    this.decide(target.id, target.name, 'Declined');
  }

  protected decide(id: string, name: string, status: 'Approved' | 'Declined'): void {
    const saved = this.operations.update(this.companyId(), id, status);
    this.decisionNote.set({
      text: saved ? `${name}’s request ${status.toLowerCase()}.` : 'This browser could not save the decision.',
      tone: saved && status === 'Approved' ? 'success' : 'danger',
    });
  }

  protected readonly attendanceColors = ['--chart-present', '--chart-on-leave'];
  protected readonly attendanceOptions = computed<ApexOptions>(() => {
    const days = this.dailyAttendance();
    const present = days.map(day => day.present);
    const leave = days.map(day => day.onLeave);
    const max = Math.max(4, Math.ceil(Math.max(...present, ...leave) / 4) * 4);
    return {
      chart: { type: 'area', height: 224 },
      series: [{ name: 'Present', data: present }, { name: 'On leave', data: leave }],
      xaxis: { categories: days.map(day => day.date), tooltip: { enabled: false } },
      yaxis: { min: 0, max, tickAmount: 4 },
      stroke: { curve: 'smooth', width: this.attendanceMetric() === 'Present' ? [2.5, 2] : [2, 2.5], dashArray: [0, 4] },
      fill: { type: 'gradient', gradient: { opacityFrom: .24, opacityTo: .03 } },
      tooltip: { shared: true, intersect: false },
      dataLabels: { enabled: false },
      legend: { show: false },
    };
  });

  protected readonly chartLegend = computed(() => this.attendanceMetric() === 'Present' ? 'Employees present' : 'Employees on leave');
  protected readonly chartStats = computed(() => {
    const key = this.attendanceMetric() === 'Present' ? 'present' : 'onLeave';
    const days = this.dailyAttendance();
    const selected = days[this.highlightedDay() ?? 3];
    const peak = days.reduce((highest, day) => day[key] > highest[key] ? day : highest, days[0]);
    const average = Math.round(days.reduce((total, day) => total + day[key], 0) / days.length);
    return { selected: `${selected[key]} · ${selected.date}`, average, peak: `${peak[key]} · ${peak.date}` };
  });

  /** One keyboard focus target keeps chart navigation quick and avoids tabbing through every data point. */
  protected moveChartHighlight(event: KeyboardEvent): void {
    const count = this.dailyAttendance().length;
    const current = this.highlightedDay() ?? 3;
    const next = event.key === 'ArrowLeft' ? Math.max(0, current - 1)
      : event.key === 'ArrowRight' ? Math.min(count - 1, current + 1)
      : event.key === 'Home' ? 0
      : event.key === 'End' ? count - 1
      : event.key === 'Escape' ? null
      : undefined;
    if (next === undefined) return;
    event.preventDefault();
    this.highlightedDay.set(next);
  }

  protected changePeriod(event: Event): void {
    this.periodIndex.set(Number((event.target as HTMLSelectElement).value));
    this.highlightedDay.set(null);
  }

  protected changeAttendanceMetric(metric: AttendanceMetric): void {
    this.attendanceMetric.set(metric);
  }
}
