import { ChangeDetectionStrategy, Component, Directive, input, output } from '@angular/core';
import { IconComponent } from '../icon.component';
import { ButtonDirective } from './ui-primitives';

@Component({
  selector: 'button[appSortButton]',
  imports: [IconComponent],
  template: `
    <ng-content />
    @if (direction(); as sort) {
      <app-icon [name]="sort === 'ascending' ? 'arrow-up' : 'arrow-down'" />
    } @else {
      <app-icon name="arrow-up-down" />
    }
  `,
  host: { type: 'button', class: 'ui-sort-button' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SortButtonComponent {
  readonly direction = input<'ascending' | 'descending' | null>(null);
}

@Directive({ selector: 'footer[appTableFooter]', host: { class: 'ui-table-footer' } })
export class TableFooterDirective {}

@Component({
  selector: 'app-pagination',
  imports: [IconComponent, ButtonDirective],
  template: `
    <button type="button" appButton="secondary" iconOnly aria-label="Previous page" [disabled]="page() <= 1" (click)="pageChange.emit(page() - 1)"><app-icon name="chevron-left" /></button>
    <span>Page {{ page() }} of {{ pageCount() }}</span>
    <button type="button" appButton="secondary" iconOnly aria-label="Next page" [disabled]="page() >= pageCount()" (click)="pageChange.emit(page() + 1)"><app-icon name="chevron-right" /></button>
  `,
  host: { role: 'navigation', '[attr.aria-label]': 'label()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PaginationComponent {
  readonly label = input.required<string>();
  readonly page = input.required<number>();
  readonly pageCount = input.required<number>();
  readonly pageChange = output<number>();
}
