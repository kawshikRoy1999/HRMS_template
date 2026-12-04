import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { EmployeeStore, employeeName } from '../employees/employee.store';
import { IconComponent } from '../shared/icon.component';
import { WorkspaceService } from '../shared/workspace.service';
import { MasterCatalog, MasterField, masterCatalogs } from './master-schema';
import { MasterRecord, MasterStore, MasterValues } from './master-store';
import { ButtonDirective, ControlDirective, PanelDirective } from '../shared/ui/ui-primitives';
import { SearchFieldComponent, SelectFieldComponent } from '../shared/ui/ui-fields';
import { TableRegionComponent } from '../shared/ui/ui-table';

@Component({
  selector: 'app-masters',
  imports: [FormsModule, RouterLink, IconComponent, ButtonDirective, ControlDirective, PanelDirective, SearchFieldComponent, SelectFieldComponent, TableRegionComponent],
  templateUrl: './masters.component.html',
  styleUrl: './masters.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MastersComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly store = inject(MasterStore);
  private readonly people = inject(EmployeeStore);
  protected readonly company = inject(WorkspaceService).company;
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
    return catalog?.fields.filter(field => field.key !== catalog.primary && field.type !== 'textarea').slice(0, 3) ?? [];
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
