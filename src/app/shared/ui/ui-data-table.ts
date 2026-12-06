import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, TemplateRef, input, output } from '@angular/core';
import { PaginationComponent, SortButtonComponent, TableFooterDirective } from './ui-table';

export type TableSortDirection = 'ascending' | 'descending';

export interface DataTableColumn<Row> {
  readonly key: string;
  readonly label: string;
  readonly value?: (row: Row) => string | number;
  readonly cell?: TemplateRef<{ $implicit: Row }>;
  readonly rowHeader?: boolean;
  readonly numeric?: boolean;
  readonly sortable?: boolean;
}

/** Controlled presentation. The caller owns data, filters, selections and record mutations. */
@Component({
  selector: 'app-data-table',
  imports: [NgTemplateOutlet, TableFooterDirective, PaginationComponent, SortButtonComponent],
  template: `
    <div class="ui-table-region" role="region" tabindex="0" [attr.aria-label]="label()" [attr.aria-busy]="loading() || null"
      [style.--table-min-width]="minWidth() ?? (columns() ? '30rem' : '34rem')">
      @if (columns(); as tableColumns) {
        <table>
          <thead><tr>
            @for (column of tableColumns; track column.key) {
              @let direction = sort()?.key === column.key ? sort()?.direction ?? null : null;
              <th scope="col" [class.numeric]="column.numeric" [attr.aria-sort]="direction">
                @if (column.sortable) {
                  <button appSortButton [direction]="direction" (click)="sortChange.emit(column.key)">{{ column.label }}</button>
                } @else { {{ column.label }} }
              </th>
            }
          </tr></thead>
          <tbody>
            @if (loading() || error()) {
              <tr><td [attr.colspan]="tableColumns.length"><span role="status" [class.ui-table-loading]="loading() && !error()">{{ error() || 'Loading records…' }}</span></td></tr>
            } @else {
              @for (row of rows(); track identify(row)) {
                <tr>
                  @for (column of tableColumns; track column.key) {
                    @if (column.rowHeader) {
                      <th scope="row" [class.numeric]="column.numeric"><ng-container *ngTemplateOutlet="cell; context: { $implicit: row, column }" /></th>
                    } @else {
                      <td [class.numeric]="column.numeric"><ng-container *ngTemplateOutlet="cell; context: { $implicit: row, column }" /></td>
                    }
                  }
                </tr>
              } @empty {
                <tr><td [attr.colspan]="tableColumns.length"><span role="status">{{ emptyMessage() }}</span></td></tr>
              }
            }
          </tbody>
        </table>
      } @else {
        <ng-content select="table" />
      }
    </div>
    @if (pagination(); as pages) {
      <footer appTableFooter>
        <app-pagination [label]="label() + ' pagination'" [page]="pages.page" [pageCount]="pages.pageCount" (pageChange)="pageChange.emit($event)" />
      </footer>
    }
    <ng-template #cell let-row let-column="column">
      @if (column.cell; as template) { <ng-container *ngTemplateOutlet="template; context: { $implicit: row }" /> }
      @else { {{ column.value?.(row) }} }
    </ng-template>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DataTableComponent<Row> {
  readonly label = input.required<string>();
  readonly columns = input<readonly DataTableColumn<Row>[]>();
  readonly rows = input<readonly Row[]>([]);
  readonly rowKey = input<(row: Row) => string | number>();
  readonly minWidth = input<string>();
  readonly pagination = input<{ page: number; pageCount: number }>();
  readonly sort = input<{ key: string; direction: TableSortDirection }>();
  readonly loading = input(false);
  readonly error = input('');
  readonly emptyMessage = input('No records to display.');
  readonly pageChange = output<number>();
  readonly sortChange = output<string>();

  protected identify(row: Row): Row | string | number {
    return this.rowKey()?.(row) ?? row;
  }
}
