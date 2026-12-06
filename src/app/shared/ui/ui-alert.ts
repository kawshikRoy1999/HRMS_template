import { ChangeDetectionStrategy, Component, booleanAttribute, computed, input, output } from '@angular/core';
import { IconComponent } from '../icon.component';
import { ButtonDirective, StatusTone } from './ui-primitives';

const toneIcons: Record<StatusTone, string> = {
  neutral: 'info-mark',
  brand: 'info-mark',
  info: 'info-mark',
  success: 'check',
  warning: 'exclamation',
  danger: 'x',
};

@Component({
  selector: 'app-alert',
  imports: [ButtonDirective, IconComponent],
  host: { class: 'ui-banner', '[attr.data-tone]': 'tone()' },
  template: `
    <span class="ui-alert-icon"><app-icon [name]="resolvedIcon()" /></span>
    <div class="ui-alert-body">
      @if (heading()) { <strong class="ui-alert-heading">{{ heading() }}</strong> }
      <ng-content />
    </div>
    <ng-content select="[alertAction]" />
    @if (dismissible()) {
      <button type="button" appButton="quiet" iconOnly class="ui-alert-dismiss"
        [attr.aria-label]="dismissLabel()" (click)="dismissed.emit()"><app-icon name="x" /></button>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AlertComponent {
  readonly tone = input<StatusTone>('info');
  readonly heading = input('');
  readonly icon = input('');
  readonly dismissible = input(false, { transform: booleanAttribute });
  readonly dismissLabel = input('Dismiss alert');
  readonly dismissed = output<void>();
  protected readonly resolvedIcon = computed(() => this.icon() || toneIcons[this.tone()]);
}
