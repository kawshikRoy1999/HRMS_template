import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../auth/auth.service';
import { formatDate } from '../employees/master/employee-fields';
import { MasterStore } from '../masters/master-store';
import { IconComponent } from '../shared/icon.component';
import { SearchFieldComponent } from '../shared/ui/ui-fields';
import { ButtonDirective, ControlDirective, PanelDirective, StatusComponent } from '../shared/ui/ui-primitives';
import { TableRegionComponent } from '../shared/ui/ui-table';
import { WorkspaceService } from '../shared/workspace.service';
import { onboardingStatus } from './company-onboarding';
import { Client, ClientCompany, TenantStore } from './tenant.store';

@Component({
  selector: 'app-company-directory',
  imports: [RouterLink, IconComponent, ButtonDirective, ControlDirective, PanelDirective, StatusComponent, SearchFieldComponent, TableRegionComponent],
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

  protected readonly owner = this.auth.isPlatformOwner;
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

  protected openWorkspace(client: Client, company: ClientCompany): void {
    if (!this.auth.canManageCompany(company) || !this.workspace.openClient(client.id, company.id)) return;
    this.tenants.log(client.id, `Support access opened for ${company.name}.`, this.auth.adminSession()?.name);
    void this.router.navigate(['/overview']);
  }
}
