import { ChangeDetectionStrategy, Component, ElementRef, afterRenderEffect, inject, input, model, viewChild } from '@angular/core';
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
    <div #panel class="ui-tabpanel" role="tabpanel" tabindex="0" [id]="idPrefix() + '-panel'" [attr.aria-labelledby]="idPrefix() + '-tab-' + selected()">
      <ng-content />
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TabsComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly panel = viewChild.required<ElementRef<HTMLDivElement>>('panel');
  readonly tabs = input.required<readonly UiTab[]>();
  readonly label = input.required<string>();
  readonly idPrefix = input('tabs');
  readonly selected = model.required<string>();

  constructor() {
    let previous: string | undefined;
    afterRenderEffect(onCleanup => {
      const selected = this.selected();
      const activeTab = this.host.nativeElement.querySelector<HTMLElement>(`#${CSS.escape(`${this.idPrefix()}-tab-${selected}`)}`);
      const tablist = activeTab?.parentElement;
      if (activeTab && tablist && tablist.scrollWidth > tablist.clientWidth) {
        const listRect = tablist.getBoundingClientRect();
        const tabRect = activeTab.getBoundingClientRect();
        if (tabRect.left < listRect.left) tablist.scrollLeft += tabRect.left - listRect.left - 4;
        else if (tabRect.right > listRect.right) tablist.scrollLeft += tabRect.right - listRect.right + 4;
      }
      const changed = previous !== undefined && previous !== selected;
      previous = selected;
      if (!changed) return;
      const panel = this.panel().nativeElement;
      const view = panel.ownerDocument.defaultView;
      if (!view || view.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const duration = Number.parseFloat(view.getComputedStyle(panel).getPropertyValue('--motion-content-duration'));
      if (!Number.isFinite(duration) || duration <= 0) return;
      const animation = panel.animate([{ opacity: .76 }, { opacity: 1 }], { duration, easing: 'ease-out' });
      onCleanup(() => animation.cancel());
    });
  }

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
