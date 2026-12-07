import { AlertComponent } from '../shared/ui/ui-alert';
import { DataTableComponent } from '../shared/ui/ui-data-table';
import { afterNextRender, ChangeDetectionStrategy, Component, computed, ElementRef, inject, Injector, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../auth/auth.service';
import { formatDate } from '../core/date-format';
import { MasterStore } from '../masters/master-store';
import { IconComponent } from '../shared/icon.component';
import { SearchFieldComponent } from '../shared/ui/ui-fields';
import { ButtonDirective, ControlDirective, DialogDirective, PanelDirective, StatusComponent, PageHeaderDirective } from '../shared/ui/ui-primitives';
import { WorkspaceService } from '../shared/workspace.service';
import { onboardingStatus } from './company-onboarding';
import { OnboardingDraftStore } from './onboarding-drafts';
import { planById } from './platform-catalog';
import { Client, ClientCompany, TenantStore, companyCreationLabel } from './tenant.store';

@Component({
  selector: 'app-company-directory',
  imports: [AlertComponent, PageHeaderDirective, RouterLink, IconComponent, ButtonDirective, ControlDirective, DialogDirective, PanelDirective, StatusComponent, SearchFieldComponent, DataTableComponent],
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
  private readonly injector = inject(Injector);
  private readonly discardDialog = viewChild<ElementRef<HTMLDialogElement>>('discardDialog');
  private readonly query = toSignal(inject(ActivatedRoute).queryParamMap, { requireSync: true });
  protected readonly pendingDiscard = signal<{ id: string; name: string } | null>(null);
  protected readonly feedback = signal('');

  protected readonly account = computed(() => this.tenants.client(this.auth.superAdminSession()?.clientId));
  protected readonly canCreate = computed(() => this.auth.canCreateCompany(this.account()));
  protected readonly creationLabel = computed(() => this.account() ? companyCreationLabel(this.account()!) : 'Account unavailable');
  protected readonly accessMessage = computed(() => {
    switch (this.query().get('access')) {
      case 'company-unavailable': return 'This company is unavailable to your account.';
      default: return '';
    }
  });
  protected readonly search = signal('');
  protected readonly formatDate = formatDate;
  protected readonly rows = computed(() => {
    const client = this.account();
    return (client?.companies ?? [])
    .map(company => ({ company, client: client!, status: onboardingStatus(this.masters, client!, company) }))
    .sort((left, right) => left.company.name.localeCompare(right.company.name));
  });
  protected readonly filtered = computed(() => {
    const query = this.search().trim().toLowerCase();
    return this.rows().filter(({ company }) => `${company.name} ${company.code} ${company.shortName}`.toLowerCase().includes(query));
  });

  /** Drafts are kept per browser and are scoped to the signed-in Superadmin. */
  protected readonly drafts = computed(() => this.draftStore.drafts().filter(draft => draft.savedBy === this.auth.superAdminSession()?.email));
  protected readonly planName = (id: string) => planById(id)?.name ?? id;

  protected requestDiscardDraft(id: string, name: string): void {
    this.pendingDiscard.set({ id, name });
    afterNextRender(() => this.discardDialog()?.nativeElement.showModal(), { injector: this.injector });
  }

  protected confirmDiscardDraft(): void {
    const draft = this.pendingDiscard();
    this.discardDialog()?.nativeElement.close();
    if (!draft) return;
    this.draftStore.discard(draft.id);
    this.feedback.set(`Draft for ${draft.name || 'untitled company'} discarded.`);
  }

  protected openWorkspace(client: Client, company: ClientCompany): void {
    if (!this.auth.canManageCompany(company) || !this.workspace.openClient(client.id, company.id)) return;
    this.tenants.log(client.id, `Company access opened for ${company.name}.`, this.auth.superAdminSession()?.name);
    void this.router.navigate(['/overview']);
  }
}
