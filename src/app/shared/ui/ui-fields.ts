import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { IconComponent } from '../icon.component';

@Component({
  selector: 'app-search-field',
  imports: [IconComponent],
  template: '<app-icon name="search" aria-hidden="true" /><ng-content select="input" />',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SearchFieldComponent {}

@Component({
  selector: 'app-select-field',
  imports: [IconComponent],
  template: `
    @if (leadingIcon(); as icon) {
      <app-icon class="ui-select-prefix" [name]="icon" aria-hidden="true" />
    }
    <ng-content select="select" />
    <app-icon class="ui-select-chevron" name="chevron-down" aria-hidden="true" />
  `,
  host: { '[class.ui-select-has-prefix]': '!!leadingIcon()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SelectFieldComponent {
  readonly leadingIcon = input<string>();
}
