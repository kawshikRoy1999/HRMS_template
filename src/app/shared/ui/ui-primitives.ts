import { ChangeDetectionStrategy, Component, Directive, booleanAttribute, computed, input } from '@angular/core';
import { recordStatusTone, type StatusTone } from './status-tone';

export type { StatusTone } from './status-tone';

export type ButtonVariant = 'primary' | 'secondary' | 'quiet' | 'success' | 'danger';

@Directive({
  selector: 'button[appButton], a[appButton]',
  host: {
    '[class.ui-button]': '!iconOnly()',
    '[class.ui-icon-button]': 'iconOnly()',
    '[attr.data-variant]': 'appButton()',
  },
})
export class ButtonDirective {
  readonly appButton = input<ButtonVariant, ButtonVariant | ''>('secondary', {
    transform: variant => variant || 'secondary',
  });
  readonly iconOnly = input(false, { transform: booleanAttribute });
}

@Directive({
  selector: 'input[appControl], select[appControl], textarea[appControl]',
  host: { class: 'ui-control' },
})
export class ControlDirective {}

@Directive({
  selector: '[appPanel]',
  host: { class: 'ui-panel' },
})
export class PanelDirective {}

@Directive({ selector: 'header[appPageHeader]', host: { class: 'workspace-page-header' } })
export class PageHeaderDirective {}

@Directive({
  selector: 'dialog[appDialog]',
  host: { class: 'ui-dialog', '[style.--dialog-width]': 'appDialog()' },
})
export class DialogDirective {
  readonly appDialog = input('460px');
}

@Component({
  selector: 'app-status',
  template: '@if (status(); as label) { {{ label }} } @else { <ng-content /> }',
  host: { class: 'ui-status-chip', '[attr.data-tone]': 'resolvedTone()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatusComponent {
  readonly status = input('');
  readonly tone = input<StatusTone>();
  protected readonly resolvedTone = computed(() => this.tone() ?? recordStatusTone(this.status()));
}
