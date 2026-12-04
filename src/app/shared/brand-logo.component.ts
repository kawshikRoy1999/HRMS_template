import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Brand mark drawn from theme tokens. Its colours change with src/styles.css,
 * and browserTheme() builds the favicon from the same shape.
 */
export const BRAND_MARK_PATHS = {
  spark: 'M22 9.5c1.2 7.1 5.4 11.3 12.5 12.5C27.4 23.2 23.2 27.4 22 34.5 20.8 27.4 16.6 23.2 9.5 22 16.6 20.8 20.8 16.6 22 9.5Z',
  star: 'm29.5 8 .9 2.8 2.8.9-2.8.9-.9 2.8-.9-2.8-2.8-.9 2.8-.9Z',
} as const;

let nextId = 0;

@Component({
  selector: 'app-brand-logo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg viewBox="0 0 44 44" [attr.width]="size()" [attr.height]="size()" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient [attr.id]="gradientId" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" style="stop-color: var(--brand-800)" />
          <stop offset=".58" style="stop-color: var(--brand-600)" />
          <stop offset="1" style="stop-color: var(--brand-400)" />
        </linearGradient>
      </defs>
      <rect width="44" height="44" [attr.fill]="'url(#' + gradientId + ')'" />
      <path [attr.d]="paths.spark" style="fill: var(--on-accent)" />
      <path [attr.d]="paths.star" style="fill: var(--brand-200)" />
    </svg>
  `,
  styles: `:host { display: inline-grid; flex: none; } svg { display: block; }`,
})
export class BrandLogoComponent {
  readonly size = input(28);
  protected readonly paths = BRAND_MARK_PATHS;
  protected readonly gradientId = `brand-gradient-${nextId++}`;
}
