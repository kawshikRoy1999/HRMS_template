import { ChangeDetectionStrategy, Component, Directive, booleanAttribute, input } from '@angular/core';

export type ButtonVariant = 'primary' | 'secondary' | 'quiet' | 'danger';
export type StatusTone = 'neutral' | 'brand' | 'success' | 'warning' | 'danger';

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
  template: '<ng-content />',
  host: { class: 'ui-status-chip', '[attr.data-tone]': 'tone()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatusComponent {
  readonly tone = input<StatusTone>('neutral');
}
