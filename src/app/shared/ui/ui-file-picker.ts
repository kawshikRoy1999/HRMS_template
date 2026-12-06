import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { IconComponent } from '../icon.component';
import { ButtonDirective } from './ui-primitives';

@Component({
  selector: 'app-file-picker',
  imports: [ButtonDirective, IconComponent],
  template: `
    <input #picker type="file" hidden [attr.accept]="accept() || null" [disabled]="disabled()" (change)="pick(picker)" />
    <button type="button" [appButton]="mode() === 'icon' ? 'quiet' : 'secondary'" [iconOnly]="mode() === 'icon'"
      [attr.id]="buttonId() || null" [disabled]="disabled()" [attr.aria-label]="label()"
      [attr.aria-describedby]="describedBy()" [attr.title]="mode() === 'icon' ? label() : null"
      [class.ui-file-drop]="mode() === 'drop'" [class.is-dragging]="dragging()"
      [class.has-file]="!!fileName()" (click)="picker.click()"
      (dragover)="over($event)" (dragleave)="dragging.set(false)" (drop)="drop($event)">
      <app-icon [name]="fileName() && mode() === 'drop' ? 'file-text' : 'upload'" aria-hidden="true" />
      @if (mode() === 'drop') {
        <span class="ui-file-copy">
          <strong>{{ fileName() || label() }}</strong>
          <small>{{ dragging() ? 'Drop to select' : fileName() ? 'Choose or drop a replacement' : 'or drop a file here' }}</small>
        </span>
      } @else if (mode() === 'button') {
        {{ label() }}
      }
    </button>
    @if (mode() === 'drop') {
      <span class="sr-only" role="status">{{ fileName() ? fileName() + ' selected.' : '' }}</span>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FilePickerComponent {
  readonly label = input.required<string>();
  readonly buttonId = input('');
  readonly accept = input('');
  readonly describedBy = input<string | null>(null);
  readonly fileName = input('');
  readonly disabled = input(false);
  readonly mode = input<'button' | 'drop' | 'icon'>('button');
  readonly fileSelected = output<File>();
  protected readonly dragging = signal(false);

  protected pick(input: HTMLInputElement): void {
    const file = input.files?.[0];
    input.value = '';
    if (file && !this.disabled()) this.fileSelected.emit(file);
  }

  protected over(event: DragEvent): void {
    const transfer = event.dataTransfer;
    if (this.mode() !== 'drop' || !transfer?.types.includes('Files')) return;
    event.preventDefault();
    transfer.dropEffect = this.disabled() ? 'none' : 'copy';
    this.dragging.set(!this.disabled());
  }

  protected drop(event: DragEvent): void {
    if (this.mode() !== 'drop') return;
    event.preventDefault();
    this.dragging.set(false);
    const file = event.dataTransfer?.files[0];
    if (file && !this.disabled()) this.fileSelected.emit(file);
  }
}
