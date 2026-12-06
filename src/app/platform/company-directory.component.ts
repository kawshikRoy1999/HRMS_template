import { AlertComponent } from '../shared/ui/ui-alert';
import { DataTableComponent } from '../shared/ui/ui-data-table';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../auth/auth.service';
import { formatDate } from '../core/date-format';
import { MasterStore } from '../masters/master-store';
import { IconComponent } from '../shared/icon.component';
import { SearchFieldComponent } from '../shared/ui/ui-fields';
import { ButtonDirective, ControlDirective, PanelDirective, StatusComponent, PageHeaderDirective } from '../shared/ui/ui-primitives';
import { WorkspaceService } from '../shared/workspace.service';
import { onboardingStatus } from './company-onboarding';
import { OnboardingDraftStore } from './onboarding-drafts';
import { planById } from './platform-catalog';
import { Client, ClientCompany, TenantStore } from './tenant.store';

@Component({
  selector: 'app-company-directory',
  imports: [AlertComponent, PageHeaderDirective, RouterLink, IconComponent, ButtonDirective, ControlDirective, PanelDirective, StatusComponent, SearchFieldComponent, DataTableComponent],
  templateUrl: './company-directory.component.html',
  styleUrl: './platform.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CompanyDirectoryComponent {
  private readonly auth = inject(AuthService);
  private readonly tenants = inject(TenantStore);
  private readonly masters = inject(MasterStore);
  private readonly workspace = inject(WorkspaceService);
  private readonly router = inject(Router);
  private readonly draftStore = inject(OnboardingDraftStore);
  private readonly query = toSignal(inject(ActivatedRoute).queryParamMap, { requireSync: true });

  protected readonly owner = this.auth.isPlatformOwner;
  protected readonly accessMessage = computed(() => {
    switch (this.query().get('access')) {
      case 'owner-required': return 'This page is available to the platform owner.';
      case 'company-unavailable': return 'This company is unavailable to your account.';
      default: return '';
    }
  });
  protected readonly search = signal('');
  protected readonly formatDate = formatDate;
  protected readonly rows = computed(() => this.tenants.companies()
    .filter(({ company }) => this.auth.canManageCompany(company))
    .map(({ company, client }) => ({ company, client, status: onboardingStatus(this.masters, client, company) }))
    .sort((left, right) => left.company.name.localeCompare(right.company.name)));
  protected readonly filtered = computed(() => {
    const query = this.search().trim().toLowerCase();
    return this.rows().filter(({ company }) => `${company.name} ${company.code} ${company.shortName}`.toLowerCase().includes(query));
  });

  /** Drafts are kept per browser; delegates see only their own. */
  protected readonly drafts = computed(() => this.draftStore.drafts().filter(draft => this.owner() || draft.savedBy === this.auth.adminSession()?.email));
  protected readonly planName = (id: string) => planById(id)?.name ?? id;

  protected discardDraft(id: string, name: string): void {
    if (!confirm(`Discard the draft for ${name || 'this company'}? It cannot be recovered.`)) return;
    this.draftStore.discard(id);
  }

  protected openWorkspace(client: Client, company: ClientCompany): void {
    if (!this.auth.canManageCompany(company) || !this.workspace.openClient(client.id, company.id)) return;
    this.tenants.log(client.id, `Support access opened for ${company.name}.`, this.auth.adminSession()?.name);
    void this.router.navigate(['/overview']);
  }
}
