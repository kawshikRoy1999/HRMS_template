import { ChangeDetectionStrategy, Component, Directive, input, output } from '@angular/core';
import { IconComponent } from '../icon.component';
import { IconButtonDirective } from './ui-primitives';

@Component({
  selector: 'app-table-region',
  template: '<ng-content select="table" />',
  host: {
    role: 'region',
    tabindex: '0',
    '[attr.aria-label]': 'label()',
    '[style.--table-min-width]': 'minWidth()',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TableRegionComponent {
  readonly label = input.required<string>();
  readonly minWidth = input('34rem');
}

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
  imports: [IconComponent, IconButtonDirective],
  template: `
    <button type="button" appIconButton="outline" aria-label="Previous page" [disabled]="page() <= 1" (click)="pageChange.emit(page() - 1)"><app-icon name="chevron-left" /></button>
    <span>Page {{ page() }} of {{ pageCount() }}</span>
    <button type="button" appIconButton="outline" aria-label="Next page" [disabled]="page() >= pageCount()" (click)="pageChange.emit(page() + 1)"><app-icon name="chevron-right" /></button>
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
