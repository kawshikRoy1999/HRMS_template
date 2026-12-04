import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Brand mark drawn from theme tokens. Its colours change with src/styles.css,
 * and browserTheme() builds the favicon from the same shape.
 */
export const BRAND_MARK_PATHS = {
  /** A plain "W" monogram, drawn as a stroke. */
  monogram: 'M10 12.5 15.5 30 22 17.5 28.5 30 34 12.5',
  /** Short underline in the success accent. */
  rule: 'M10 34.5h9v2.5h-9Z',
} as const;

@Component({
  selector: 'app-brand-logo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg viewBox="0 0 44 44" [attr.width]="size()" [attr.height]="size()" aria-hidden="true" focusable="false">
      <rect width="44" height="44" style="fill: var(--brand-700)" />
      <path [attr.d]="paths.monogram" style="fill: none; stroke: var(--on-accent); stroke-width: 4; stroke-linejoin: miter; stroke-linecap: square" />
      <path [attr.d]="paths.rule" style="fill: var(--highlight)" />
    </svg>
  `,
  styles: `:host { display: inline-grid; flex: none; } svg { display: block; border-radius: var(--radius-sm); }`,
})
export class BrandLogoComponent {
  readonly size = input(28);
  protected readonly paths = BRAND_MARK_PATHS;
}
