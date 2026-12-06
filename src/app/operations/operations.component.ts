import { AlertComponent } from '../shared/ui/ui-alert';
import { DataTableComponent } from '../shared/ui/ui-data-table';
import { pageCount, pageOffset } from '../shared/ui/pagination';
import { monthAndYear, paddedDay, parseDateOnly } from '../core/date-format';
import { Component, ElementRef, Injector, afterNextRender, afterRenderEffect, computed, effect, inject, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Params, Router, RouterLink } from '@angular/router';
import { IconComponent } from '../shared/icon.component';
import { WorkspaceService } from '../shared/workspace.service';
import { OperationAction, OperationKey, OperationRecord, modules } from './operation-data';
import { OperationStatusService } from './operation-status.service';
import { ButtonDirective, ControlDirective, DialogDirective, PanelDirective, StatusComponent, StatusTone, PageHeaderDirective } from '../shared/ui/ui-primitives';
import { SearchFieldComponent, SelectFieldComponent } from '../shared/ui/ui-fields';
import { PaginationComponent, SortButtonComponent, TableFooterDirective } from '../shared/ui/ui-table';

const PAGE_SIZE = 6;
const collator = new Intl.Collator('en-IN', { numeric: true, sensitivity: 'base' });
const detailLabels: Record<string, string> = {
  type: 'Request type', start: 'Starts', end: 'Ends', days: 'Duration', reviewer: 'Reviewer',
  workDate: 'Work date', category: 'Category', amount: 'Amount', assignedTo: 'Assigned to',
};

@Component({
  selector: 'app-operations',
  imports: [AlertComponent, PageHeaderDirective, IconComponent, RouterLink, ButtonDirective, ControlDirective, DialogDirective, PanelDirective, StatusComponent, SearchFieldComponent, SelectFieldComponent, PaginationComponent, SortButtonComponent, TableFooterDirective, DataTableComponent],
  templateUrl: './operations.component.html',
  styleUrl: './operations.component.css',
})
export class OperationsComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly operations = inject(OperationStatusService);
  private readonly detailDialog = viewChild<ElementRef<HTMLDialogElement>>('detailDialog');
  private readonly collectionTitle = viewChild<ElementRef<HTMLElement>>('collectionTitle');
  private readonly query = toSignal(this.route.queryParamMap, { initialValue: this.route.snapshot.queryParamMap });
  private readonly moduleKey = this.route.snapshot.data['module'] as OperationKey;
  private readonly baseStatuses = computed(() => this.module.records.map((record) => record.status));

  readonly workspace = inject(WorkspaceService);
  readonly module = modules[this.moduleKey];
  readonly confirming = signal<OperationAction | null>(null);
  readonly feedback = signal('');
  readonly records = computed(() => this.operations.records(this.workspace.company().id, this.moduleKey));
  readonly statuses = computed(() => this.records().length
    ? Array.from(new Set([
        ...this.baseStatuses(),
        ...this.records().map((record) => record.status),
        ...(this.module.actions ?? []).map((action) => action.to),
      ]))
    : []);
  readonly periods = computed(() => Array.from(new Set(this.records().map((record) => record.date.slice(0, 7)))).sort().reverse());
  readonly search = computed(() => this.query().get('search') ?? '');
  readonly status = computed(() => this.statuses().find((status) => status.toLowerCase() === this.query().get('status')?.toLowerCase()) ?? '');
  readonly period = computed(() => this.periods().find((period) => period === this.query().get('period')) ?? '');
  readonly sortKey = computed(() => this.query().get('sort') ?? 'date');
  readonly direction = computed(() => this.query().get('direction') === 'asc' ? 'asc' : 'desc');
  readonly hasFilters = computed(() => Boolean(this.search() || this.status() || this.period()));
  readonly filteredRecords = computed(() => {
    const query = this.search().trim().toLowerCase();
    const status = this.status();
    const period = this.period();
    const key = this.sortKey();
    const direction = this.direction() === 'asc' ? 1 : -1;
    return this.records().filter((record) => {
      const textMatches = !query || [record.name, record.id, record.context, ...Object.values(record.fields)]
        .some((value) => value.toLowerCase().includes(query));
      return textMatches && (!status || record.status === status) && (!period || record.date.startsWith(period));
    }).sort((first, second) => direction * this.compare(first, second, key));
  });
  readonly pageCount = computed(() => pageCount(this.filteredRecords().length, PAGE_SIZE));
  readonly page = computed(() => {
    const requested = Number.parseInt(this.query().get('page') ?? '1', 10);
    return Math.min(Math.max(1, requested || 1), this.pageCount());
  });
  readonly visibleRecords = computed(() => {
    const start = pageOffset(this.page(), PAGE_SIZE);
    return this.filteredRecords().slice(start, start + PAGE_SIZE);
  });
  readonly firstVisible = computed(() => this.visibleRecords().length ? pageOffset(this.page(), PAGE_SIZE) + 1 : 0);
  readonly lastVisible = computed(() => this.firstVisible() + Math.max(0, this.visibleRecords().length - 1));
  readonly selected = computed(() => this.records().find((record) => record.id === this.query().get('record')));
  readonly detailActions = computed(() => (this.module.actions ?? []).filter((action) => action.from === this.selected()?.status));

  constructor() {
    let openCompany = this.workspace.company().id;
    effect(() => {
      const company = this.workspace.company().id;
      if (company === openCompany) return;
      openCompany = company;
      this.confirming.set(null);
      this.feedback.set('');
      this.updateQuery({ record: null, search: null, status: null, period: null, page: null });
    });

    afterRenderEffect(() => {
      const dialog = this.detailDialog()?.nativeElement;
      if (!dialog) return;
      if (this.selected()) {
        if (!dialog.open) dialog.showModal();
      } else if (dialog.open) {
        dialog.close();
      }
    });
  }

  metricValue(statuses?: string[]): number {
    return statuses ? this.records().filter((record) => statuses.includes(record.status)).length : this.records().length;
  }

  formatDate(date: string): string {
    return paddedDay.format(parseDateOnly(date));
  }

  formatMonth(period: string): string {
    return monthAndYear.format(new Date(`${period}-01T00:00:00Z`));
  }

  details(record: OperationRecord): { label: string; value: string }[] {
    return Object.entries(record.fields).map(([key, value]) => ({
      label: this.module.columns.find((column) => column.key === key)?.label ?? detailLabels[key] ?? key,
      value,
    }));
  }

  statusTone(status: string): StatusTone {
    if (['Active', 'Acknowledged', 'Approved', 'Available', 'Completed', 'Generated', 'Paid', 'Passed', 'Present', 'Settled', 'Succeeded'].includes(status)) return 'success';
    if (['Draft', 'Late arrival', 'Pending', 'Ready'].includes(status)) return 'warning';
    if (['Declined', 'Denied', 'Failed', 'Missing punch'].includes(status)) return 'danger';
    if (['In review', 'Issued', 'Locked', 'On leave'].includes(status)) return 'brand';
    return 'neutral';
  }

  filter(key: 'search' | 'status' | 'period', value: string): void {
    this.updateQuery({ [key]: value || null, page: null });
  }

  clearFilters(): void {
    this.updateQuery({ search: null, status: null, period: null, page: null });
  }

  sortBy(key: string): void {
    const direction = this.sortKey() === key && this.direction() === 'asc' ? 'desc' : 'asc';
    this.updateQuery({ sort: key, direction, page: null });
  }

  sortState(key: string): 'ascending' | 'descending' | null {
    if (key !== this.sortKey()) return null;
    return this.direction() === 'asc' ? 'ascending' : 'descending';
  }

  dismissDetail(): void {
    this.confirming.set(null);
    if (this.query().has('record')) this.updateQuery({ record: null });
  }

  onDetailClose(): void {
    if (document.activeElement === document.body) this.collectionTitle()?.nativeElement.focus();
  }

  dismissWithKeyboard(event: Event): void {
    event.preventDefault();
    this.dismissDetail();
  }

  stageAction(action: OperationAction): void {
    this.confirming.set(action);
    this.focusDetail('[data-confirm-title]');
  }

  cancelAction(): void {
    const action = this.confirming();
    this.confirming.set(null);
    if (action) this.focusDetail(`[data-action="${action.label}"]`);
  }

  applyAction(record: OperationRecord, action: OperationAction): void {
    if (record.status !== action.from) return;
    const saved = this.operations.update(this.workspace.company().id, record.id, action.to);
    this.confirming.set(null);
    this.feedback.set(`${record.id} was marked ${action.to.toLowerCase()}.${saved ? '' : ' This change is saved until the workspace is refreshed.'}`);
    this.focusDetail('[data-action-feedback]');
  }

  changePage(page: number): void {
    this.updateQuery({ page: page === 1 ? null : page });
  }

  exportRecords(): void {
    const columns = this.module.columns;
    const csvRows = [
      ['ID', this.module.identityLabel, ...columns.map((column) => column.label), this.module.dateLabel, 'Status'],
      ...this.filteredRecords().map((record) => [record.id, record.name, ...columns.map((column) => record.fields[column.key] ?? ''), record.date, record.status]),
    ];
    const csv = csvRows.map((row) => row.map((value) => `"${value.replaceAll('"', '""')}"`).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8;' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${this.workspace.company().id}-${this.moduleKey}.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  private compare(first: OperationRecord, second: OperationRecord, key: string): number {
    const firstValue = key === 'name' || key === 'date' || key === 'status' ? first[key] : first.fields[key] ?? '';
    const secondValue = key === 'name' || key === 'date' || key === 'status' ? second[key] : second.fields[key] ?? '';
    const firstNumber = Number(firstValue.replace(/[₹,]/g, ''));
    const secondNumber = Number(secondValue.replace(/[₹,]/g, ''));
    return Number.isFinite(firstNumber) && Number.isFinite(secondNumber)
      ? firstNumber - secondNumber
      : collator.compare(firstValue, secondValue);
  }

  private updateQuery(queryParams: Params): void {
    void this.router.navigate([], { relativeTo: this.route, queryParams, queryParamsHandling: 'merge', replaceUrl: true });
  }

  private focusDetail(selector: string): void {
    afterNextRender(() => this.detailDialog()?.nativeElement.querySelector<HTMLElement>(selector)?.focus(), { injector: this.injector });
  }
}
