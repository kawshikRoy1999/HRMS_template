import { ChangeDetectionStrategy, Component, Directive, input } from '@angular/core';

export type ButtonVariant = 'primary' | 'secondary' | 'quiet';
export type StatusTone = 'neutral' | 'brand' | 'success' | 'warning' | 'danger';

@Directive({
  selector: 'button[appButton], a[appButton]',
  host: { class: 'ui-button', '[attr.data-variant]': 'appButton()' },
})
export class ButtonDirective {
  readonly appButton = input<ButtonVariant>('secondary');
}

@Directive({
  selector: 'button[appIconButton]',
  host: { class: 'ui-icon-button', '[attr.data-variant]': 'appIconButton()' },
})
export class IconButtonDirective {
  readonly appIconButton = input<'outline' | 'quiet'>('outline');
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

@Directive({
  selector: 'dialog[appDialog]',
  host: { class: 'ui-dialog', '[style.--dialog-width]': 'appDialog()' },
})
export class DialogDirective {
  readonly appDialog = input('460px');
}

@Component({
  selector: 'app-status, app-status-chip',
  template: '<ng-content />',
  host: { class: 'ui-status-chip', '[attr.data-tone]': 'tone()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatusComponent {
  readonly tone = input<StatusTone>('neutral');
}
