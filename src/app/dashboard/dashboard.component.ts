import { moduleForRoute } from '../platform/platform-catalog';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EmployeeStore } from '../employees/employee.store';
import { OperationStatusService } from '../operations/operation-status.service';
import { IconComponent } from '../shared/icon.component';
import { WorkspaceService } from '../shared/workspace.service';
import { ButtonDirective, ControlDirective, PanelDirective, PageHeaderDirective } from '../shared/ui/ui-primitives';
import { SelectFieldComponent } from '../shared/ui/ui-fields';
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

const plot = { left: 54, right: 650, top: 18, bottom: 176 };

@Component({
  selector: 'app-dashboard',
  imports: [PageHeaderDirective, RouterLink, IconComponent, ButtonDirective, ControlDirective, PanelDirective, SelectFieldComponent, DataTableComponent],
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
  protected readonly plot = plot;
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
    const pendingLeave = this.operations.records(company, 'leave').filter(record => record.status === 'Pending').length;
    const missingPunch = this.operations.records(company, 'attendance').filter(record => record.status === 'Missing punch').length;
    return [
      { label: 'Leave requests', detail: 'Awaiting approval', count: pendingLeave, icon: 'calendar', theme: 'brand', route: '/leave', query: { status: 'Pending' } },
      { label: 'Attendance corrections', detail: 'Missing punches to review', count: missingPunch, icon: 'clock', theme: 'warning', route: '/attendance', query: { status: 'Missing punch' } },
      { label: 'Payroll review', detail: 'November 2026 pay run', count: payroll && ['Draft', 'In review'].includes(payroll.status) ? 1 : 0, icon: 'wallet', theme: 'info', route: '/payroll', query: { record: payroll?.id } },
    ].filter(queue => queue.count > 0 && this.workspace.entitled(moduleForRoute(queue.route)?.key));
  });

  // ---- People widgets (approve in place, out today, coming up) ----
  protected readonly decisionNote = signal('');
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
      { icon: 'lock', theme: 'warning', title: 'Attendance lock', detail: 'November locks on 2 Dec for payroll' },
    ];
  });

  protected initials(name: string): string {
    return name.split(/\s+/).map(part => part.charAt(0)).join('').slice(0, 2).toUpperCase();
  }

  protected decide(id: string, name: string, status: 'Approved' | 'Declined'): void {
    this.decisionNote.set(this.operations.update(this.companyId(), id, status)
      ? `${name}’s request ${status.toLowerCase()}.` : 'This browser could not save the decision.');
  }

  protected readonly chart = computed(() => {
    const metric = this.attendanceMetric();
    const days = this.dailyAttendance();
    const values = days.map(day => metric === 'Present' ? day.present : day.onLeave);
    const step = Math.max(metric === 'Present' ? 3 : 1, Math.ceil(Math.max(...values) / 4));
    const ticks = [4, 3, 2, 1, 0].map(multiplier => multiplier * step);
    const yFor = (value: number) => plot.bottom - value / ticks[0] * (plot.bottom - plot.top);
    const points = days.map((day, index) => {
      const value = values[index];
      return { date: day.date, value, x: plot.left + index * (plot.right - plot.left) / (days.length - 1), y: yFor(value) };
    });
    const line = points.slice(1).reduce((path, point, index) => {
      const previous = points[index];
      const center = (previous.x + point.x) / 2;
      return `${path} C ${center},${previous.y} ${center},${point.y} ${point.x},${point.y}`;
    }, `M ${points[0].x},${points[0].y}`);
    const legend = metric === 'Present' ? 'Employees present' : 'Employees on leave';
    return {
      line,
      fill: `${line} L ${plot.right},${plot.bottom} L ${plot.left},${plot.bottom} Z`,
      grid: ticks.map(value => ({ value, y: yFor(value) })),
      points,
      legend,
      label: `${legend} per workday. ${points.map(point => `${point.date}: ${point.value}`).join(', ')}.`,
    };
  });

  protected readonly callout = computed(() => {
    const points = this.chart().points;
    const point = points[this.highlightedDay() ?? 3];
    return {
      ...point,
      left: Math.min(Math.max(point.x - 42, plot.left), plot.right - 84),
      top: point.y < 52 ? point.y + 13 : point.y - 39,
    };
  });

  protected readonly chartStats = computed(() => {
    const points = this.chart().points;
    const selected = this.callout();
    const peak = points.reduce((highest, point) => point.value > highest.value ? point : highest, points[0]);
    const average = Math.round(points.reduce((total, point) => total + point.value, 0) / points.length);
    return { selected: `${selected.value} · ${selected.date}`, average, peak: `${peak.value} · ${peak.date}` };
  });

  /** One keyboard focus target keeps chart navigation quick and avoids tabbing through every data point. */
  protected moveChartHighlight(event: KeyboardEvent): void {
    const count = this.chart().points.length;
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

  protected changeAttendanceMetric(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.attendanceMetric.set(value === 'On leave' ? value : 'Present');
    this.highlightedDay.set(null);
  }
}
