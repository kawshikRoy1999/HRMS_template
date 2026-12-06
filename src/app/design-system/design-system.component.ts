import { TooltipDirective } from '../shared/ui/ui-tooltip';
import { AlertComponent } from '../shared/ui/ui-alert';
import { ChangeDetectionStrategy, Component, afterNextRender, computed, inject, signal } from '@angular/core';
import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import { FormControl, ReactiveFormsModule, FormsModule, Validators } from '@angular/forms';
import { IconComponent } from '../shared/icon.component';
import { DatePickerComponent, SearchFieldComponent, SelectFieldComponent, SelectOptionsComponent } from '../shared/ui/ui-fields';
import { FilePickerComponent } from '../shared/ui/ui-file-picker';
import { ChartComponent } from '../shared/ui/ui-chart';
import { type ApexOptions } from 'apexcharts';
import { ButtonDirective, ButtonVariant, ControlDirective, DialogDirective, PageHeaderDirective, PanelDirective, StatusComponent } from '../shared/ui/ui-primitives';
import { DataTableColumn, DataTableComponent, TableSortDirection } from '../shared/ui/ui-data-table';
import { TabsComponent } from '../shared/ui/ui-tabs';
import { pageCount, pageOffset } from '../shared/ui/pagination';
import { categories, examples } from './catalog';

interface Token { name: string; value: string; swatch: boolean; usage: string; }
interface SampleRow { id: number; name: string; department: string; }

const sampleRows: readonly SampleRow[] = [
  { id: 1, name: 'Janaki Sen', department: 'Finance' },
  { id: 2, name: 'Rohan Bhat', department: 'Engineering' },
  { id: 3, name: 'Maya Rao', department: 'People' },
  { id: 4, name: 'Arun Sharma', department: 'Finance' },
  { id: 5, name: 'Meera Bose', department: 'Engineering' },
];

@Component({
  selector: 'app-design-system',
  imports: [TooltipDirective, AlertComponent, FormsModule, ReactiveFormsModule, NgTemplateOutlet, IconComponent, ControlDirective, ButtonDirective, PageHeaderDirective, PanelDirective, DialogDirective, StatusComponent, SelectFieldComponent, SelectOptionsComponent, SearchFieldComponent, DatePickerComponent, FilePickerComponent, DataTableComponent, TabsComponent, ChartComponent],
  templateUrl: './design-system.component.html',
  styleUrl: './design-system.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DesignSystemComponent {
  private readonly doc = inject(DOCUMENT);
  protected readonly categories = categories;
  protected readonly chosen = signal('colours');
  protected readonly category = signal('');
  protected readonly search = signal('');
  protected readonly matches = computed(() => {
    const text = this.search().toLowerCase().trim();
    return examples.filter(item => (!this.category() || item.category === this.category())
      && (item.name + ' ' + item.summary).toLowerCase().includes(text));
  });
  protected readonly example = computed(() => {
    const matches = this.matches();
    return matches.find(item => item.id === this.chosen()) ?? matches.at(0);
  });
  protected readonly groups = computed(() => categories.map(category => ({
    category, items: this.matches().filter(item => item.category === category),
  })).filter(group => group.items.length));
  private readonly tokens = signal<readonly Token[]>([]);
  protected readonly colours = computed(() => this.tokens().filter(token => token.swatch));
  protected readonly spacing = computed(() => this.tokens().filter(token => token.name.startsWith('--space-')));
  protected readonly typeTokens = computed(() => this.tokens().filter(token => /^--(?:font|line)-/.test(token.name)));
  protected readonly edges = computed(() => this.tokens().filter(token => /^(?:--stroke-|--radius|--shadow-)/.test(token.name)));
  protected readonly icons = ['grid', 'search', 'calendar', 'building', 'check-circle', 'download'];
  protected readonly sampleChart: ApexOptions = {
    chart: { type: 'area', height: 190 },
    series: [{ name: 'New hires', data: [4, 7, 5] }],
    xaxis: { categories: ['Jan', 'Feb', 'Mar'] },
    yaxis: { min: 0, max: 8, tickAmount: 4 },
    stroke: { curve: 'smooth' },
    dataLabels: { enabled: false },
  };
  protected readonly tab = signal('details');
  protected readonly tabs = [{ id: 'details', label: 'Details' }, { id: 'activity', label: 'Activity' }];
  protected readonly variants: readonly ButtonVariant[] = ['primary', 'secondary', 'quiet', 'success', 'danger'];
  protected readonly variant = signal<ButtonVariant>('primary');
  protected readonly disabled = signal(false);
  protected readonly busy = signal(false);
  protected readonly status = signal('');
  private notificationOrigin?: HTMLElement;
  protected readonly alertSamples = [
    { tone: 'success', heading: 'Changes saved', message: 'The sample payroll settings were updated.' },
    { tone: 'warning', heading: 'Review incomplete records', message: 'Verify the missing employee details before closing payroll.' },
    { tone: 'danger', heading: 'Import failed', message: 'The file is missing the Employee ID column.' },
  ] as const;
  protected readonly dismissedAlertSamples = signal<readonly string[]>([]);
  protected readonly email = new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email] });
  protected readonly department = new FormControl('', { nonNullable: true });
  protected readonly departmentSearch = signal('');
  protected readonly departments = ['Finance', 'Engineering', 'People'];
  protected readonly choices = [...this.departments, { value: 'Closed', label: 'Closed team', disabled: true }];
  protected readonly multiple = signal(false);
  protected readonly multiSelection = new FormControl<string[]>([], { nonNullable: true });
  protected readonly date = new FormControl('', { nonNullable: true });
  protected readonly sampleFileName = signal('');
  protected readonly monthMode = signal(false);
  protected readonly rows = signal(sampleRows);
  protected readonly query = signal('');
  protected readonly page = signal(1);
  protected readonly sort = signal<{ key: string; direction: TableSortDirection }>({ key: 'name', direction: 'ascending' });
  protected readonly tableState = signal('Loaded');
  protected readonly tableStates = ['Loaded', 'Loading', 'Empty', 'Error'];
  protected readonly columns: readonly DataTableColumn<SampleRow>[] = [
    { key: 'name', label: 'Name', rowHeader: true, sortable: true, value: row => row.name },
    { key: 'department', label: 'Department', sortable: true, value: row => row.department },
  ];
  protected readonly identify = (row: SampleRow) => row.id;
  private readonly filtered = computed(() => {
    const { direction, key } = this.sort();
    const query = this.query().trim().toLowerCase();
    const value = (row: SampleRow) => key === 'name' ? row.name : row.department;
    return this.rows().filter(row => `${row.name} ${row.department}`.toLowerCase().includes(query))
      .sort((a, b) => value(a).localeCompare(value(b)) * (direction === 'ascending' ? 1 : -1));
  });
  protected readonly tableRows = computed(() => {
    const start = pageOffset(this.page(), 3);
    return this.tableState() === 'Empty' ? [] : this.filtered().slice(start, start + 3);
  });
  protected readonly pagination = computed(() => ({ page: this.page(), pageCount: pageCount(this.filtered().length, 3) }));
  protected readonly draft = new FormControl('', { nonNullable: true, validators: Validators.required });
  protected readonly editing = signal<number | null>(null);
  protected readonly code = computed(() => this.example()?.id === 'buttons'
    ? `<button type="button" appButton="${this.variant()}"${this.disabled() || this.busy() ? ' disabled' : ''}${this.busy() ? ' aria-busy="true"' : ''}>${this.busy() ? 'Saving…' : 'Save changes'}</button>`
    : this.example()?.code ?? '');

  constructor() {
    afterNextRender(() => this.tokens.set(readTokens(this.doc)));
  }

  protected setQuery(next: string): void {
    this.query.set(next);
    this.page.set(1);
  }

  protected sortBy(key: string): void {
    const previous = this.sort();
    this.sort.set({ key, direction: previous.key === key && previous.direction === 'ascending' ? 'descending' : 'ascending' });
    this.page.set(1);
  }

  protected saveSample(event: Event): void {
    event.preventDefault();
    const name = this.draft.value.trim();
    if (!name) {
      this.draft.markAsTouched();
      return;
    }
    const editing = this.editing();
    if (editing === null) {
      const id = Math.max(0, ...this.rows().map(row => row.id)) + 1;
      this.rows.update(rows => [...rows, { id, name, department: 'People' }]);
    } else {
      this.rows.update(rows => rows.map(row => row.id === editing ? { ...row, name } : row));
    }
    this.editing.set(null);
    this.draft.reset();
    this.notify(editing === null ? 'Sample record added.' : 'Sample record updated.');
  }

  protected editLastSample(): void {
    const row = this.rows().at(-1);
    if (!row) return;
    this.editing.set(row.id);
    this.draft.setValue(row.name);
  }

  protected removeSample(dialog: HTMLDialogElement): void {
    this.rows.update(rows => rows.slice(0, -1));
    this.editing.set(null);
    this.draft.reset();
    this.page.set(1);
    dialog.close();
    this.notify('Last sample record removed.');
  }

  protected async copy(value: string): Promise<void> {
    try {
      await this.doc.defaultView?.navigator.clipboard.writeText(value);
      this.notify('Copied to clipboard.');
    } catch {
      this.notify('Clipboard unavailable. Select the displayed text to copy it.');
    }
  }

  protected notify(message: string): void {
    const origin = this.doc.activeElement;
    if (origin instanceof HTMLElement && !origin.closest('.ui-notification-viewport')) this.notificationOrigin = origin;
    this.status.set(message);
  }

  protected dismissNotification(): void {
    this.status.set('');
    if (this.notificationOrigin?.isConnected) this.notificationOrigin.focus();
  }
}

function readTokens(doc: Document): Token[] {
  const view = doc.defaultView;
  if (!view) return [];
  const root = view.getComputedStyle(doc.documentElement);
  const names = new Set<string>();
  for (const sheet of Array.from(doc.styleSheets)) {
    try {
      for (const rule of Array.from(sheet.cssRules)) {
        if (!(rule instanceof CSSStyleRule) || !rule.selectorText.split(',').some(selector => selector.trim() === ':root')) continue;
        for (const property of Array.from(rule.style)) if (property.startsWith('--')) names.add(property);
      }
    } catch { /* A cross-origin stylesheet has no readable CSS rules. */ }
  }
  return Array.from(names, name => {
    const value = root.getPropertyValue(name).trim();
    const swatch = CSS.supports('color', value) || (value.includes('gradient(') && CSS.supports('background-image', value));
    return { name, value, swatch, usage: tokenUsage(name) };
  });
}

function tokenUsage(name: string): string {
  if (name.startsWith('--palette-')) return 'Primitive palette';
  if (name.startsWith('--gradient-')) return 'Theme gradients';
  if (/^--(?:success|warning|error|info|neutral|tone)-?/.test(name)) return 'Semantic status';
  if (/^--(?:field|checkbox|option|dropdown)-/.test(name)) return 'Form controls';
  if (/^--(?:chart|scrollbar|table)-/.test(name)) return 'Data display';
  if (/^--(?:brand|accent|highlight|focus|selection)-?/.test(name)) return 'Brand and interaction';
  return 'Workspace surfaces and text';
}
