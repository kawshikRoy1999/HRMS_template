import { ChangeDetectionStrategy, Component, ElementRef, inject, input, model } from '@angular/core';
import { IconComponent } from '../icon.component';

export interface UiTab {
  id: string;
  label: string;
  icon?: string;
  /** Small trailing marker, for example a count or "!" for incomplete. */
  badge?: string;
  badgeTone?: 'brand' | 'warning' | 'success';
}

/**
 * Accessible tab list (WAI-ARIA tabs pattern, automatic activation).
 * The projected content is the active panel; render it with @switch on `selected`.
 */
@Component({
  selector: 'app-tabs',
  imports: [IconComponent],
  template: `
    <div class="ui-tablist" role="tablist" [attr.aria-label]="label()" (keydown)="onKeydown($event)">
      @for (tab of tabs(); track tab.id) {
        <button type="button" role="tab" class="ui-tab"
          [id]="idPrefix() + '-tab-' + tab.id"
          [attr.aria-selected]="tab.id === selected()"
          [attr.aria-controls]="idPrefix() + '-panel'"
          [tabIndex]="tab.id === selected() ? 0 : -1"
          (click)="selected.set(tab.id)">
          @if (tab.icon) { <app-icon [name]="tab.icon" /> }
          <span>{{ tab.label }}</span>
          @if (tab.badge) { <span class="ui-tab-badge" [attr.data-tone]="tab.badgeTone ?? 'brand'">{{ tab.badge }}</span> }
        </button>
      }
    </div>
    <div class="ui-tabpanel" role="tabpanel" tabindex="0" [id]="idPrefix() + '-panel'" [attr.aria-labelledby]="idPrefix() + '-tab-' + selected()">
      <ng-content />
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TabsComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly tabs = input.required<readonly UiTab[]>();
  readonly label = input.required<string>();
  readonly idPrefix = input('tabs');
  readonly selected = model.required<string>();

  onKeydown(event: KeyboardEvent): void {
    const tabs = this.tabs();
    const index = tabs.findIndex(tab => tab.id === this.selected());
    const next = event.key === 'ArrowRight' ? index + 1
      : event.key === 'ArrowLeft' ? index - 1
      : event.key === 'Home' ? 0
      : event.key === 'End' ? tabs.length - 1
      : null;
    if (next === null) return;
    event.preventDefault();
    const tab = tabs[(next + tabs.length) % tabs.length];
    this.selected.set(tab.id);
    queueMicrotask(() => this.host.nativeElement.querySelector<HTMLElement>(`#${CSS.escape(this.idPrefix() + '-tab-' + tab.id)}`)?.focus());
  }
}
