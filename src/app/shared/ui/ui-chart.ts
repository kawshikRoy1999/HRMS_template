import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterRenderEffect, inject, input, signal, viewChild } from '@angular/core';
import ApexCharts, { type ApexOptions } from 'apexcharts';
import { ThemeService } from '../../core/theme.service';

@Component({
  selector: 'app-chart',
  template: `
    <div #surface class="chart-surface" aria-hidden="true"></div>
    @if (failed()) { <p class="ui-field-hint" role="status">Chart unavailable.</p> }
  `,
  styles: `
    :host { display: block; min-inline-size: 0; }
    .chart-surface { inline-size: 100%; min-inline-size: 0; contain: inline-size; overflow: clip; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChartComponent {
  readonly options = input.required<ApexOptions>();
  readonly colorTokens = input<readonly string[]>(['--chart-line']);
  private readonly surface = viewChild.required<ElementRef<HTMLDivElement>>('surface');
  private readonly theme = inject(ThemeService);
  private chart?: ApexCharts;
  private updates = Promise.resolve();
  private version = 0;
  protected readonly failed = signal(false);

  constructor() {
    const destroy = inject(DestroyRef);
    afterRenderEffect(() => {
      const options = this.options();
      const colorTokens = this.colorTokens();
      const mode = this.theme.mode();
      const surface = this.surface().nativeElement;
      const version = ++this.version;
      this.updates = this.updates.then(async () => {
        if (destroy.destroyed || version !== this.version) return;
        const view = surface.ownerDocument.defaultView;
        if (!view) return;
        const theme = view.getComputedStyle(surface);
        const color = (token: string) => theme.getPropertyValue(token).trim();
        const reducedMotion = view.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const config: ApexOptions = {
          ...options,
          chart: {
            width: '100%',
            background: 'transparent',
            fontFamily: theme.fontFamily,
            foreColor: color('--muted'),
            parentHeightOffset: 0,
            toolbar: { show: false },
            zoom: { enabled: false },
            ...options.chart,
            animations: { enabled: !reducedMotion, speed: 220, animateGradually: { enabled: false }, ...options.chart?.animations },
          },
          colors: colorTokens.map(color),
          grid: { borderColor: color('--border'), strokeDashArray: 3, ...options.grid },
          theme: { mode, ...options.theme },
          tooltip: {
            theme: mode,
            ...options.tooltip,
            fixed: { enabled: true, position: 'topRight', offsetX: -4, offsetY: 4, ...options.tooltip?.fixed },
          },
        };
        if (this.chart) {
          await this.chart.updateOptions(config, false, !reducedMotion, false);
        } else {
          this.chart = new ApexCharts(surface, config);
          await this.chart.render();
        }
        if (!destroy.destroyed) this.failed.set(false);
      }).catch(() => {
        if (destroy.destroyed) return;
        this.chart?.destroy();
        this.chart = undefined;
        this.failed.set(true);
      });
    });
    destroy.onDestroy(() => this.chart?.destroy());
  }
}
