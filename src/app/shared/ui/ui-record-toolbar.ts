import { TooltipDirective } from './ui-tooltip';
import { afterNextRender, ChangeDetectionStrategy, Component, computed, ElementRef, inject, Injector, input, output, signal, viewChild } from '@angular/core';
import { IconComponent } from '../icon.component';
import { ButtonDirective, ControlDirective, DialogDirective } from './ui-primitives';
import { SearchFieldComponent } from './ui-fields';

/** The standard master toolbar from the guide (7.2). Each screen picks the actions it supports. */
export type RecordAction = 'navigate' | 'find' | 'add' | 'edit' | 'save' | 'cancel' | 'delete' | 'print' | 'excel' | 'help';

export interface FindItem {
  id: string;
  label: string;
  detail?: string;
}

/**
 * Shared record toolbar: Top / Previous / Next / Bottom, Find, Add, Edit, Save, Cancel,
 * Delete, Print, Excel and Help. Owns the Find, Delete-confirm, Discard-changes and Help dialogs,
 * so every screen behaves the same. Keyboard: Alt+Home / Alt+PageUp / Alt+PageDown / Alt+End move
 * between records, Alt+F opens Find.
 */
@Component({
  selector: 'app-record-toolbar',
  imports: [TooltipDirective, IconComponent, ButtonDirective, ControlDirective, DialogDirective, SearchFieldComponent],
  host: { '(document:keydown)': 'onShortcut($event)' },
  template: `
    <div class="ui-record-toolbar" role="toolbar" [attr.aria-label]="noun() + ' toolbar'" (keydown)="onArrow($event)">
      @if (has('navigate') && total() > 0) {
        <div class="ui-toolbar-group" role="group" aria-label="Record navigation">
          <button type="button" appButton="quiet" iconOnly appTooltip="Top (Alt+Home)" aria-label="First record" [disabled]="position() <= 0" (click)="go(0)"><app-icon name="chevrons-left" /></button>
          <button type="button" appButton="quiet" iconOnly appTooltip="Previous (Alt+Page Up)" aria-label="Previous record" [disabled]="position() <= 0" (click)="go(position() - 1)"><app-icon name="chevron-left" /></button>
          <span class="ui-toolbar-position" aria-live="polite">{{ position() >= 0 ? position() + 1 : '–' }} <span>of {{ total() }}</span></span>
          <button type="button" appButton="quiet" iconOnly appTooltip="Next (Alt+Page Down)" aria-label="Next record" [disabled]="position() < 0 || position() >= total() - 1" (click)="go(position() + 1)"><app-icon name="chevron-right" /></button>
          <button type="button" appButton="quiet" iconOnly appTooltip="Bottom (Alt+End)" aria-label="Last record" [disabled]="position() < 0 || position() >= total() - 1" (click)="go(total() - 1)"><app-icon name="chevrons-right" /></button>
        </div>
      }
      <div class="ui-toolbar-group" role="group" aria-label="Record actions">
        @if (has('find')) { <button type="button" appButton="quiet" appTooltip="Find (Alt+F)" (click)="openFind()"><app-icon name="search" /> Find</button> }
        @if (has('add')) { <button type="button" appButton="quiet" (click)="guard(add)"><app-icon name="plus" /> Add</button> }
        @if (has('edit')) { <button type="button" appButton="quiet" (click)="edit.emit()"><app-icon name="pencil" /> Edit</button> }
        @if (has('delete')) { <button type="button" appButton="quiet" class="ui-toolbar-danger" [disabled]="!deleteName()" (click)="openDelete()"><app-icon name="trash" /> Delete</button> }
      </div>
      <div class="ui-toolbar-group" role="group" aria-label="Output">
        @if (has('print')) { <button type="button" appButton="quiet" (click)="print.emit()"><app-icon name="printer" /> Print</button> }
        @if (has('excel')) { <button type="button" appButton="quiet" appTooltip="Export to Excel (CSV)" (click)="excel.emit()"><app-icon name="download" /> Excel</button> }
        @if (has('help')) { <button type="button" appButton="quiet" iconOnly appTooltip="Help" aria-label="Help for this screen" (click)="helpDialog.showModal()"><app-icon name="circle-help" /></button> }
      </div>
      @if (has('cancel') || has('save')) {
        <div class="ui-toolbar-group ui-toolbar-commit" role="group" aria-label="Save changes">
          @if (dirty()) { <span class="ui-toolbar-dirty">Unsaved changes</span> }
          @if (has('cancel')) { <button type="button" appButton="secondary" (click)="guard(cancel)"><app-icon name="x" /> Cancel</button> }
          @if (has('save')) { <button type="submit" appButton="primary" [attr.form]="formId() || null" (click)="formId() ? null : save.emit()"><app-icon name="check" /> Save</button> }
        </div>
      }
    </div>

    <dialog #findDialog appDialog="480px" aria-labelledby="find-title" (close)="query.set('')">
      <header class="ui-toolbar-dialog-header">
        <h2 id="find-title">Find {{ noun() }}</h2>
        <button type="button" appButton="secondary" iconOnly aria-label="Close find" (click)="findDialog.close()"><app-icon name="x" /></button>
      </header>
      <div class="ui-toolbar-dialog-body">
        <app-search-field>
          <input appControl type="search" id="find-query" [placeholder]="'Search ' + plural()" autocomplete="off" aria-controls="find-results"
            [value]="query()" (input)="query.set($any($event.target).value)" (keydown.enter)="pickFirst($event)">
        </app-search-field>
        <ul class="ui-find-results" id="find-results" [attr.aria-label]="matches().length + ' matching ' + plural()">
          @for (item of matches(); track item.id) {
            <li><button type="button" (click)="pick(item)"><strong>{{ item.label }}</strong>@if (item.detail) { <small>{{ item.detail }}</small> }</button></li>
          } @empty {
            <li class="ui-find-empty">No matching {{ plural() }}.</li>
          }
        </ul>
        @if (filtered().length > matches().length) { <p class="ui-field-hint">Showing {{ matches().length }} of {{ filtered().length }}. Type more to narrow the list.</p> }
      </div>
    </dialog>

    <dialog #deleteDialog appDialog="440px" aria-labelledby="delete-title">
      <div class="ui-toolbar-confirm">
        <span class="ui-tone ui-toolbar-confirm-icon" data-tone="danger"><app-icon name="trash" /></span>
        <div>
          @if (deleteBlocked()) {
            <h2 id="delete-title">{{ deleteName() }} can't be deleted</h2>
            <p>{{ deleteBlocked() }}</p>
          } @else {
            <h2 id="delete-title">Delete {{ deleteName() }}?</h2>
            <p>This {{ noun() }} is removed permanently. This can't be undone.</p>
          }
        </div>
      </div>
      <footer class="ui-toolbar-dialog-footer">
        @if (deleteBlocked()) {
          <button type="button" appButton="primary" (click)="deleteDialog.close()">OK</button>
        } @else {
          <button type="button" appButton="secondary" (click)="deleteDialog.close()">Cancel</button>
          <button type="button" appButton="danger" (click)="deleteDialog.close(); remove.emit()"><app-icon name="trash" /> Delete</button>
        }
      </footer>
    </dialog>

    <dialog #discardDialog appDialog="420px" aria-labelledby="discard-title">
      <div class="ui-toolbar-confirm">
        <span class="ui-tone ui-toolbar-confirm-icon" data-tone="warning"><app-icon name="triangle-alert" /></span>
        <div><h2 id="discard-title">Discard unsaved changes?</h2><p>Changes to this {{ noun() }} have not been saved.</p></div>
      </div>
      <footer class="ui-toolbar-dialog-footer">
        <button type="button" appButton="secondary" (click)="discardDialog.close()">Keep editing</button>
        <button type="button" appButton="primary" (click)="discardDialog.close(); runPending()">Discard changes</button>
      </footer>
    </dialog>

    <dialog #helpDialog appDialog="520px" aria-labelledby="help-title">
      <header class="ui-toolbar-dialog-header">
        <h2 id="help-title">{{ helpTitle() }}</h2>
        <button type="button" appButton="secondary" iconOnly aria-label="Close help" (click)="helpDialog.close()"><app-icon name="x" /></button>
      </header>
      <div class="ui-toolbar-dialog-body ui-toolbar-help">
        <ul>@for (line of help(); track $index) { <li>{{ line }}</li> }</ul>
        <h3>Keyboard</h3>
        <dl>
          <div><dt>Alt+Home / Alt+End</dt><dd>First / last record</dd></div>
          <div><dt>Alt+Page Up / Page Down</dt><dd>Previous / next record</dd></div>
          <div><dt>Alt+F</dt><dd>Find a record</dd></div>
        </dl>
      </div>
    </dialog>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RecordToolbarComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly findDialog = viewChild<ElementRef<HTMLDialogElement>>('findDialog');
  private readonly deleteDialog = viewChild<ElementRef<HTMLDialogElement>>('deleteDialog');
  private readonly discardDialog = viewChild<ElementRef<HTMLDialogElement>>('discardDialog');


  readonly actions = input.required<readonly RecordAction[]>();
  /** Singular / plural names, e.g. "branch" / "branches". */
  readonly noun = input('record');
  readonly plural = input('records');
  /** Zero-based index of the open record, or -1 on a list or a new record. */
  readonly position = input(-1);
  readonly total = input(0);
  readonly findItems = input<readonly FindItem[]>([]);
  /** Name shown in the delete confirmation. Empty disables Delete. */
  readonly deleteName = input('');
  /** When set, Delete explains why the record can't be removed instead of deleting it. */
  readonly deleteBlocked = input('');
  readonly dirty = input(false);
  /** Id of the form the Save button submits. Without it, Save emits `save`. */
  readonly formId = input('');
  readonly helpTitle = input('About this screen');
  readonly help = input<readonly string[]>([]);

  readonly move = output<number>();
  readonly found = output<string>();
  readonly add = output<void>();
  readonly edit = output<void>();
  readonly save = output<void>();
  readonly cancel = output<void>();
  readonly remove = output<void>();
  readonly print = output<void>();
  readonly excel = output<void>();

  protected readonly query = signal('');
  protected readonly filtered = computed(() => {
    const words = this.query().toLowerCase().trim().split(/\s+/).filter(Boolean);
    return this.findItems().filter(item => words.every(word => `${item.label} ${item.detail ?? ''} ${item.id}`.toLowerCase().includes(word)));
  });
  protected readonly matches = computed(() => this.filtered().slice(0, 50));
  private pending: (() => void) | null = null;

  protected has(action: RecordAction): boolean {
    return this.actions().includes(action);
  }

  protected go(index: number): void {
    const target = Math.max(0, Math.min(this.total() - 1, index));
    if (target === this.position()) return;
    this.guardFn(() => this.move.emit(target));
  }

  protected guard(event: { emit: () => void }): void {
    this.guardFn(() => event.emit());
  }

  protected runPending(): void {
    const action = this.pending;
    this.pending = null;
    action?.();
  }

  protected openFind(): void {
    const dialog = this.findDialog()?.nativeElement;
    if (!dialog || dialog.open) return;
    dialog.showModal();
    afterNextRender(() => dialog.querySelector<HTMLInputElement>('#find-query')?.focus(), { injector: this.injector });
  }

  protected pick(item: FindItem): void {
    this.findDialog()?.nativeElement.close();
    this.guardFn(() => this.found.emit(item.id));
  }

  protected pickFirst(event: Event): void {
    event.preventDefault();
    const first = this.matches()[0];
    if (first) this.pick(first);
  }

  protected openDelete(): void {
    this.deleteDialog()?.nativeElement.showModal();
  }

  /** Arrow keys move focus between toolbar buttons (WAI-ARIA toolbar pattern). */
  protected onArrow(event: KeyboardEvent): void {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    const buttons = [...this.host.nativeElement.querySelectorAll<HTMLButtonElement>('.ui-record-toolbar button:not(:disabled)')];
    const index = buttons.indexOf(event.target as HTMLButtonElement);
    if (index < 0) return;
    event.preventDefault();
    buttons[(index + (event.key === 'ArrowRight' ? 1 : -1) + buttons.length) % buttons.length].focus();
  }

  protected onShortcut(event: KeyboardEvent): void {
    if (!event.altKey || event.ctrlKey || event.metaKey) return;
    if (this.host.nativeElement.ownerDocument.querySelector('dialog[open]')) return;
    const navigate = this.has('navigate') && this.total() > 0;
    const keys: Record<string, () => void> = {
      Home: () => navigate && this.go(0),
      End: () => navigate && this.go(this.total() - 1),
      PageUp: () => navigate && this.position() > 0 && this.go(this.position() - 1),
      PageDown: () => navigate && this.position() >= 0 && this.go(this.position() + 1),
      f: () => this.has('find') && this.openFind(),
      F: () => this.has('find') && this.openFind(),
    };
    const run = keys[event.key];
    if (!run) return;
    event.preventDefault();
    run();
  }

  private guardFn(action: () => void): void {
    if (!this.dirty()) { action(); return; }
    this.pending = action;
    this.discardDialog()?.nativeElement.showModal();
  }
}
