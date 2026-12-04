import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { EmployeeStore, employeeName } from '../employees/employee.store';
import { IconComponent } from '../shared/icon.component';
import { WorkspaceService } from '../shared/workspace.service';
import { MasterCatalog, MasterField, masterCatalogs, reservedAttendanceCodes } from './master-schema';
import { MasterRecord, MasterStore, MasterValues } from './master-store';
import { ButtonDirective, ControlDirective, IconButtonDirective, PanelDirective } from '../shared/ui/ui-primitives';
import { SearchFieldComponent, SelectFieldComponent } from '../shared/ui/ui-fields';
import { TableRegionComponent } from '../shared/ui/ui-table';
import { FindItem, RecordAction, RecordToolbarComponent } from '../shared/ui/ui-record-toolbar';
import { downloadCsv, fileSlug, printDocument } from '../shared/record-output';

@Component({
  selector: 'app-masters',
  imports: [FormsModule, RouterLink, IconComponent, ButtonDirective, ControlDirective, IconButtonDirective, PanelDirective, SearchFieldComponent, SelectFieldComponent, TableRegionComponent, RecordToolbarComponent],
  templateUrl: './masters.component.html',
  styleUrl: './masters.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MastersComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly store = inject(MasterStore);
  private readonly people = inject(EmployeeStore);
  private readonly workspace = inject(WorkspaceService);
  protected readonly company = this.workspace.company;
  private readonly params = toSignal(this.route.paramMap, { initialValue: this.route.snapshot.paramMap });
  protected readonly catalogSlug = computed(() => this.params().get('catalog'));
  protected readonly catalog = computed(() => masterCatalogs.find(item => item.slug === this.catalogSlug()));
  protected readonly recordId = computed(() => this.params().get('record'));
  protected readonly records = computed(() => {
    const catalog = this.catalog();
    return catalog ? this.store.records(this.company(), catalog) : [];
  });
  protected readonly record = computed(() => this.records().find(record => record.id === this.recordId()));
  protected readonly search = linkedSignal({ source: this.catalogSlug, computation: () => '' });
  protected readonly feedback = this.router.currentNavigation()?.extras.state?.['masterFeedback'] as string | undefined;
  protected readonly error = linkedSignal({ source: () => [this.params(), this.company()], computation: () => '' });
  protected readonly values = linkedSignal<MasterValues>(() => {
    const catalog = this.catalog();
    return this.record()?.values ?? (catalog ? this.store.defaults(catalog) : {});
  });
  protected readonly catalogGroups = computed(() => {
    const search = this.search().trim().toLowerCase();
    const matching = masterCatalogs.filter(catalog => `${catalog.title} ${catalog.group} ${catalog.table}`.toLowerCase().includes(search));
    return Array.from(new Set(matching.map(catalog => catalog.group)), name => ({ name, catalogs: matching.filter(catalog => catalog.group === name) }));
  });
  protected readonly columns = computed(() => {
    const catalog = this.catalog();
    return catalog?.fields.filter(field => field.key !== catalog.primary && !['textarea', 'image', 'password'].includes(field.type)).slice(0, 3) ?? [];
  });
  protected readonly matchingRecords = computed(() => {
    const catalog = this.catalog();
    const search = this.search().trim().toLowerCase();
    if (!catalog) return [];
    return this.records().filter(record => !search || catalog.fields.some(field => this.display(field, record.values[field.key]).toLowerCase().includes(search)));
  });

  protected options(field: MasterField): { id: string; label: string }[] {
    if (field.reference === 'Employee') return this.people.employees().map(employee => ({ id: employee.id, label: `${employeeName(employee)} · ${employee.id}` }));
    const catalog = masterCatalogs.find(item => item.table === field.reference);
    if (!catalog) return [];
    return this.store.records(this.company(), catalog)
      .filter(record => field.reference !== this.catalog()?.table || record.id !== this.recordId())
      .map(record => ({ id: record.id, label: this.recordLabel(catalog, record) }));
  }

  protected display(field: MasterField, value: string | boolean | undefined): string {
    if (value === '' || value === undefined) return '—';
    if (typeof value === 'boolean') return value ? 'Yes' : 'No';
    if (field.type === 'password') return '••••••';
    if (field.type === 'image') return 'Uploaded';
    if (field.type === 'multiselect') return value.split(',').filter(Boolean).join(', ');
    return field.reference ? this.options(field).find(option => option.id === value)?.label ?? value : value;
  }

  protected recordLabel(catalog: MasterCatalog, record: MasterRecord): string {
    const field = catalog.fields.find(item => item.key === catalog.primary);
    const label = field ? this.display(field, record.values[field.key]) : record.id;
    if (catalog.table === 'SalaryStructureTemplateLine' || catalog.table.endsWith('Slab')) {
      const context = catalog.fields[0];
      return `${label} · ${this.display(context, record.values[context.key])}`;
    }
    return label;
  }

  protected change(field: MasterField, value: string | boolean | number | null): void {
    this.values.update(values => ({ ...values, [field.key]: typeof value === 'boolean' ? value : String(value ?? '') }));
    this.error.set('');
  }

  protected save(event: SubmitEvent, form: HTMLFormElement, catalog: MasterCatalog): void {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const values = Object.fromEntries(Object.entries(this.values()).map(([key, value]) => [key, typeof value === 'string' ? value.trim() : value]));
    const invalid = catalog.fields.find(field => (field.required && !values[field.key]) ||
      (field.reference && values[field.key] && !this.options(field).some(option => option.id === values[field.key])));
    if (invalid) {
      this.error.set(`Choose or enter a valid value for ${invalid.label}.`);
      form.querySelector<HTMLElement>(`#field-${invalid.key}`)?.focus();
      return;
    }
    const ranges = [['StartDate', 'EndDate'], ['EffectiveFrom', 'EffectiveTo'], ['MinimumCTC', 'MaximumCTC'], ['LowerWage', 'UpperWage'], ['MinimumAmount', 'MaximumAmount'], ['WageFloor', 'WageCeiling']];
    const reversed = ranges.find(([from, to]) => values[from] && values[to] &&
      (from.includes('Date') || from === 'EffectiveFrom' ? String(values[from]) > String(values[to]) : Number(values[from]) > Number(values[to])));
    if (reversed) {
      const field = catalog.fields.find(field => field.key === reversed[1]);
      this.error.set(`Check ${field?.label}. It must be at least the starting value.`);
      form.querySelector<HTMLElement>(`#field-${reversed[1]}`)?.focus();
      return;
    }
    const id = this.record()?.id;
    const keyValue = (value: string | boolean | undefined) => String(value ?? '').toLowerCase();
    const duplicate = catalog.unique.find(keys => this.records().some(record => record.id !== id &&
      keys.every(key => keyValue(record.values[key]) === keyValue(values[key]))));
    if (duplicate) {
      const labels = duplicate.map(key => catalog.fields.find(field => field.key === key)?.label).join(', ');
      this.error.set(`A record already uses this value for ${labels}.`);
      form.querySelector<HTMLElement>(`#field-${duplicate[0]}`)?.focus();
      return;
    }
    if (catalog.table === 'LeaveSetup') {
      const shortName = String(values['ShortName'] ?? '').toUpperCase();
      values['ShortName'] = shortName;
      const first = shortName.charAt(0);
      if ('POWHUA'.includes(first) && first) {
        this.error.set(`Short name can't start with ${first}: it is reserved for ${reservedAttendanceCodes[first]}. Choose another first letter.`);
        form.querySelector<HTMLElement>('#field-ShortName')?.focus();
        return;
      }
    }
    if (catalog.table === 'Department' && this.hasDepartmentCycle(id, values['ParentDepartmentId'])) {
      this.error.set('Choose a parent outside this department’s reporting chain.');
      form.querySelector<HTMLElement>('#field-ParentDepartmentId')?.focus();
      return;
    }
    if (!this.store.save(this.company(), catalog, id, values)) {
      this.error.set('This browser could not save the record. Allow local storage and try again.');
      return;
    }
    void this.router.navigate(['/masters', catalog.slug], { state: { masterFeedback: id ? 'Changes saved.' : 'Record created.' } });
  }

  // ---- Standard master toolbar (guide 7.2) ----
  protected readonly toolbarActions = computed<RecordAction[]>(() => {
    if (!this.recordId()) return ['find', 'add', 'print', 'excel', 'help'];
    return this.record()
      ? ['navigate', 'find', 'add', 'delete', 'print', 'excel', 'help', 'cancel', 'save']
      : ['find', 'help', 'cancel', 'save'];
  });
  protected readonly position = computed(() => this.records().findIndex(record => record.id === this.recordId()));
  protected readonly findItems = computed<FindItem[]>(() => {
    const catalog = this.catalog();
    if (!catalog) return [];
    const detailField = this.columns()[0];
    return this.records().map(record => ({
      id: record.id,
      label: this.recordLabel(catalog, record),
      detail: detailField ? `${detailField.label}: ${this.display(detailField, record.values[detailField.key])}` : undefined,
    }));
  });
  protected readonly dirty = computed(() => {
    const catalog = this.catalog();
    if (!catalog || !this.recordId()) return false;
    const saved = this.record()?.values ?? this.store.defaults(catalog);
    const current = this.values();
    return catalog.fields.some(field => String(current[field.key] ?? '') !== String(saved[field.key] ?? ''));
  });
  protected readonly deleteBlocked = computed(() => {
    const catalog = this.catalog();
    const id = this.record()?.id;
    if (!catalog || !id) return '';
    const used = this.store.references(this.company(), catalog, id, masterCatalogs);
    return used.length ? `It is used by ${used.map(item => `${item.count} ${item.title.toLowerCase()}`).join(', ')}. Change or delete those records first.` : '';
  });
  protected readonly help = computed(() => {
    const catalog = this.catalog();
    if (!catalog) return [];
    const label = (key: string) => catalog.fields.find(field => field.key === key)?.label ?? key;
    return [
      ...(catalog.guide ? [`Guide reference: ${catalog.guide}.`] : []),
      `${catalog.title} belong to the ${catalog.group} group${catalog.shared ? ' and are shared by every client on the platform' : catalog.tenant ? ` and are shared by the companies of ${this.workspace.client().name} only` : ` and are kept per company (${this.company().name})`}.`,
      'Fields marked * are required. Save checks required values, linked records and date ranges.',
      ...catalog.unique.map(keys => `Each record needs a unique ${keys.map(label).join(' + ')}.`),
      'A record that other records point to can’t be deleted until those records change.',
      'Excel exports every column as a CSV file that opens in Excel. Print gives a clean copy without the app around it.',
    ];
  });

  protected scopeLabel(catalog: MasterCatalog): string {
    return catalog.shared ? 'Platform catalog shared by all clients' : catalog.tenant ? `${this.workspace.client().name} · all companies` : this.company().name;
  }

  protected noun(catalog: MasterCatalog): string {
    const title = catalog.title.toLowerCase();
    return title.endsWith('ies') ? `${title.slice(0, -3)}y` : /(ches|shes|sses)$/.test(title) ? title.slice(0, -2) : title.replace(/s$/, '');
  }

  protected openRecord(id: string): void {
    const catalog = this.catalog();
    if (catalog) void this.router.navigate(['/masters', catalog.slug, id]);
  }

  protected moveTo(index: number): void {
    const record = this.records()[index];
    if (record) this.openRecord(record.id);
  }

  protected addRecord(): void {
    const catalog = this.catalog();
    if (catalog) void this.router.navigate(['/masters', catalog.slug, 'new']);
  }

  protected backToList(): void {
    const catalog = this.catalog();
    if (catalog) void this.router.navigate(['/masters', catalog.slug]);
  }

  protected deleteRecord(): void {
    const catalog = this.catalog();
    const record = this.record();
    if (!catalog || !record || this.deleteBlocked()) return;
    if (!this.store.remove(this.company(), catalog, record.id)) {
      this.error.set('This browser could not delete the record. Allow local storage and try again.');
      return;
    }
    void this.router.navigate(['/masters', catalog.slug], { state: { masterFeedback: `${this.recordLabel(catalog, record)} deleted.` } });
  }

  protected exportExcel(): void {
    const catalog = this.catalog();
    if (!catalog) return;
    const rows = this.record() ? [this.record()!] : this.matchingRecords();
    const name = this.record() ? `${catalog.slug}-${fileSlug(this.recordLabel(catalog, this.record()!))}` : catalog.slug;
    downloadCsv(`${this.company().id}-${name}`, [
      catalog.fields.map(field => field.label),
      ...rows.map(record => catalog.fields.map(field => {
        const value = record.values[field.key];
        return typeof value === 'boolean' ? value : field.reference || ['password', 'image', 'multiselect'].includes(field.type) ? this.display(field, value).replace(/^—$/, '') : value;
      })),
    ]);
  }

  protected printRecords(): void {
    const catalog = this.catalog();
    if (!catalog) return;
    const subtitle = `${this.scopeLabel(catalog)} · ${catalog.group}`;
    const record = this.record();
    if (record) {
      printDocument(this.recordLabel(catalog, record), `${catalog.title} · ${subtitle}`, [
        { title: 'Record details', rows: catalog.fields.filter(field => field.type !== 'image').map(field => [field.label, this.display(field, record.values[field.key]).replace(/^—$/, '')]) },
      ]);
      return;
    }
    const columns = catalog.fields.filter(field => !['textarea', 'image', 'password'].includes(field.type)).slice(0, 7);
    printDocument(catalog.title, `${subtitle} · ${this.matchingRecords().length} records`, [{
      title: 'Records',
      columns: columns.map(field => field.label),
      rows: this.matchingRecords().map(item => columns.map(field => this.display(field, item.values[field.key]).replace(/^—$/, ''))),
    }]);
  }

  /** Fields grouped into the screen sections from the guide (tabs and panels), in schema order. */
  protected readonly sections = computed(() => {
    const catalog = this.catalog();
    if (!catalog) return [];
    const names = Array.from(new Set(catalog.fields.map(field => field.section ?? 'Record details')));
    return names.map(name => ({ name, fields: catalog.fields.filter(field => (field.section ?? 'Record details') === name) }));
  });
  protected readonly reservedCodes = Object.entries(reservedAttendanceCodes);
  protected readonly revealed = signal<Record<string, boolean>>({});
  protected readonly connection = linkedSignal<unknown, { tone: 'success' | 'warning' | 'danger'; text: string } | null>({ source: () => this.recordId(), computation: () => null });

  protected chosen(field: MasterField): string[] {
    return String(this.values()[field.key] ?? '').split(',').filter(Boolean);
  }

  protected toggleReveal(key: string): void {
    this.revealed.update(state => ({ ...state, [key]: !state[key] }));
  }

  protected toggleOption(field: MasterField, option: string, checked: boolean): void {
    const current = this.chosen(field);
    const next = (field.options ?? []).filter(item => item === option ? checked : current.includes(item));
    this.change(field, next.join(','));
  }

  protected async pickImage(field: MasterField, event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (!['image/png', 'image/jpeg'].includes(file.type) || file.size > 200 * 1024) {
      this.error.set(`${field.label}: choose a PNG or JPG image under 200 KB.`);
      return;
    }
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
    this.change(field, dataUrl);
  }

  protected image(field: MasterField): string {
    const value = this.values()[field.key];
    return typeof value === 'string' && value.startsWith('data:image/') ? value : '';
  }

  /**
   * Browsers can't open TCP sockets to attendance devices, so this checks the settings and
   * explains that the live handshake runs from the attendance connector service.
   */
  protected testConnection(): void {
    const values = this.values();
    const isFile = values['ConnectionType'] === 'Attendance file';
    if (isFile) {
      this.connection.set(values['PunchFilePath']
        ? { tone: 'success', text: 'Attendance file source is set. Punches are read from this file on the next import.' }
        : { tone: 'danger', text: 'Enter the attendance file path before testing.' });
      return;
    }
    const ip = String(values['HostName'] ?? '');
    const port = Number(values['Port']);
    const field = this.catalog()?.fields.find(item => item.key === 'HostName');
    if (!ip || !field?.pattern || !new RegExp(`^(?:${field.pattern})$`).test(ip)) {
      this.connection.set({ tone: 'danger', text: 'Enter a valid IP address, for example 192.168.1.201.' });
      return;
    }
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      this.connection.set({ tone: 'danger', text: 'Enter a port number between 1 and 65535 (most devices use 4370).' });
      return;
    }
    this.connection.set({ tone: 'warning', text: `Settings are valid for ${ip}:${port}. The live device handshake runs from the attendance connector service, which isn't connected in this demo.` });
  }

  protected step(field: MasterField): number | null {
    return field.type === 'number' ? 10 ** -(field.scale ?? 0) : null;
  }

  private hasDepartmentCycle(id: string | undefined, parent: string | boolean): boolean {
    const visited = new Set(id ? [id] : []);
    while (parent && typeof parent === 'string') {
      if (visited.has(parent)) return true;
      visited.add(parent);
      parent = this.records().find(record => record.id === parent)?.values['ParentDepartmentId'] ?? '';
    }
    return false;
  }
}
