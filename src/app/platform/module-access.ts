import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { brand } from '../shared/brand';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, CanActivateFn, Router, RouterLink } from '@angular/router';
import { WorkspaceService } from '../shared/workspace.service';
import { IconComponent } from '../shared/icon.component';
import { ButtonDirective, PanelDirective } from '../shared/ui/ui-primitives';
import { moduleByKey, moduleForRoute, planById } from './platform-catalog';

/** Blocks workspace pages whose module isn't in the selected company's subscription. */
export const moduleGuard: CanActivateFn = route => {
  const module = moduleForRoute(route.routeConfig?.path ?? '');
  if (!module || inject(WorkspaceService).entitled(module.key)) return true;
  return inject(Router).createUrlTree(['/not-included', module.key]);
};

@Component({
  imports: [RouterLink, IconComponent, ButtonDirective, PanelDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section appPanel class="not-included" aria-labelledby="not-included-title">
      <span class="ui-tone" data-tone="warning"><app-icon name="lock" /></span>
      <div>
        @if (module()?.available === false) {
          <h1 id="not-included-title">{{ module()?.label ?? 'This module' }} is coming in {{ module()?.release === 'Phase 2' ? 'Phase 2' : 'a later release' }}</h1>
          <p>It isn’t available in this version yet. Everything else in your plan works as normal.</p>
        } @else {
          <h1 id="not-included-title">{{ module()?.label ?? 'This module' }} isn’t part of your subscription</h1>
          <p>{{ company().name }} is on the {{ plan()?.name ?? 'current' }} plan, which doesn’t include {{ module()?.label ?? 'this module' }}. Contact your {{ brandName }} account manager to add it to this company’s subscription.</p>
        }
        <div class="actions">
          <a appButton="primary" routerLink="/overview"><app-icon name="home" /> Go to overview</a>
        </div>
      </div>
    </section>
  `,
  styles: `
    .not-included { display: flex; gap: 14px; max-width: 720px; padding: 18px var(--panel-padding); }
    .not-included > span { display: grid; flex: none; place-items: center; width: 38px; height: 38px; font-size: 19px; }
    h1 { margin: 0; font-size: 19px; letter-spacing: -.02em; }
    p { margin: 6px 0 0; color: var(--muted); line-height: 1.5; }
    .actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 14px; }
  `,
})
export class ModuleUnavailableComponent {
  private readonly workspace = inject(WorkspaceService);
  private readonly params = toSignal(inject(ActivatedRoute).paramMap, { requireSync: true });
  protected readonly brandName = brand.name;
  protected readonly company = this.workspace.company;
  protected readonly module = computed(() => {
    const key = this.params().get('module') ?? '';
    return moduleByKey(key) ?? moduleForRoute(key);
  });
  protected readonly plan = computed(() => planById(this.company().subscription.planId));
}
