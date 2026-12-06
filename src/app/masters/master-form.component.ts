import { ChangeDetectionStrategy, Component, TemplateRef, computed, contentChild, input, model, output, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IconComponent } from '../shared/icon.component';
import { ButtonDirective, ControlDirective } from '../shared/ui/ui-primitives';
import { DatePickerComponent, SelectFieldComponent, SelectOptionsComponent } from '../shared/ui/ui-fields';
import { MasterCatalog, MasterField } from './master-schema';
import { MasterValues } from './master-store';

export type MasterOption = { id: string; label: string };

/**
 * The fields of one master catalog, grouped into the guide's sections. Used by the Masters screens and by
 * Super admin company onboarding, so both show the same form. A `#sectionExtra` template receives each
 * section name for screen-specific additions.
 */
@Component({
  selector: 'app-master-form',
  imports: [SelectOptionsComponent, FormsModule, NgTemplateOutlet, IconComponent, ButtonDirective, ControlDirective, DatePickerComponent, SelectFieldComponent],
  templateUrl: './master-form.component.html',
  styleUrl: './master-form.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MasterFormComponent {
  readonly catalog = input.required<MasterCatalog>();
  readonly values = model.required<MasterValues>();
  readonly options = input<(field: MasterField) => MasterOption[]>(() => []);
  /** Only these sections are shown (all when empty). */
  readonly only = input<string[]>([]);
  /** Only these fields are shown (all when empty), for forms split into steps. */
  readonly keys = input<string[]>([]);
  /** Hide the section heading when only one section is shown (the step already names it). */
  readonly compact = input(false);
  readonly problem = output<string>();
  protected readonly sectionExtra = contentChild<TemplateRef<unknown>>('sectionExtra');
  protected readonly revealed = signal<Record<string, boolean>>({});

  protected readonly sections = computed(() => {
    const keys = this.keys();
    const fields = this.catalog().fields.filter(field => !keys.length || keys.includes(field.key));
    const names = Array.from(new Set(fields.map(field => field.section ?? 'Record details'))).filter(name => !this.only().length || this.only().includes(name));
    return names.map(name => ({ name, fields: fields.filter(field => (field.section ?? 'Record details') === name) }));
  });
  protected readonly showLegend = computed(() => !this.compact() || this.sections().length > 1);

  protected change(field: MasterField, value: string | boolean | number | null): void {
    this.values.update(values => ({ ...values, [field.key]: typeof value === 'boolean' ? value : String(value ?? '') }));
    this.problem.emit('');
  }

  protected chosen(field: MasterField): string[] {
    return String(this.values()[field.key] ?? '').split(',').filter(Boolean);
  }

  protected toggleReveal(key: string): void {
    this.revealed.update(state => ({ ...state, [key]: !state[key] }));
  }

  protected toggleOption(field: MasterField, option: string, checked: boolean): void {
    const current = this.chosen(field);
    this.change(field, (field.options ?? []).filter(item => item === option ? checked : current.includes(item)).join(','));
  }

  protected async pickImage(field: MasterField, event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (!['image/png', 'image/jpeg'].includes(file.type) || file.size > 200 * 1024) {
      this.problem.emit(`${field.label}: choose a PNG or JPG image under 200 KB.`);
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

  protected step(field: MasterField): number | null {
    return field.type === 'number' ? 10 ** -(field.scale ?? 0) : null;
  }
}
