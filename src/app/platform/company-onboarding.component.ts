import { afterNextRender, ChangeDetectionStrategy, Component, computed, ElementRef, inject, Injector, linkedSignal, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MasterFormComponent } from '../masters/master-form.component';
import { MasterField, masterCatalogs } from '../masters/master-schema';
import { MasterStore, MasterValues } from '../masters/master-store';
import { IconComponent } from '../shared/icon.component';
import { SelectFieldComponent } from '../shared/ui/ui-fields';
import { ButtonDirective, ControlDirective, PanelDirective, StatusComponent } from '../shared/ui/ui-primitives';
import { formatDate } from '../employees/master/employee-fields';
import { AdminRole, adminRoles, planById } from './platform-catalog';
import { companyAdmins, companyCatalog, companyInfo, onboardingStatus } from './company-onboarding';
import { ClientCompany, TenantStore, initialsOf, today } from './tenant.store';

const CODE = /^[A-Z0-9][A-Z0-9-]{1,15}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const accents: readonly ClientCompany['accent'][] = ['brand', 'info', 'warm'];

/**
 * Super admin → client → company onboarding. Captures the Company Information master (guide figures 6–8)
 * and invites the company's first administrator, who can open only this company.
 */
@Component({
  selector: 'app-company-onboarding',
  imports: [FormsModule, RouterLink, IconComponent, ButtonDirective, ControlDirective, PanelDirective, StatusComponent, SelectFieldComponent, MasterFormComponent],
  templateUrl: './company-onboarding.component.html',
  styleUrls: ['./platform.css', './client.component.css', './company-onboarding.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CompanyOnboardingComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly tenants = inject(TenantStore);
  private readonly masters = inject(MasterStore);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly params = toSignal(this.route.paramMap, { requireSync: true });

  protected readonly catalog = companyCatalog;
  protected readonly formatDate = formatDate;
  protected readonly roles = adminRoles.filter(item => item.role !== 'Client owner');
  protected readonly client = computed(() => this.tenants.client(this.params().get('id')));
  protected readonly company = computed(() => this.client()?.companies.find(item => item.id === this.params().get('companyId')));
  protected readonly isNew = computed(() => !this.params().get('companyId'));
  protected readonly plan = computed(() => planById(this.client()?.planId ?? ''));
  protected readonly atLimit = computed(() => this.isNew() && (this.client()?.companies.length ?? 0) >= (this.plan()?.maximumCompanies ?? 1));
  protected readonly status = computed(() => {
    const client = this.client();
    const company = this.company();
    return client && company ? onboardingStatus(this.masters, client, company) : { info: false, invited: false, active: false, done: 0 };
  });
  protected readonly admins = computed(() => {
    const client = this.client();
    const company = this.company();
    return client && company ? companyAdmins(client, company.id) : [];
  });

  protected readonly shortName = linkedSignal(() => this.company()?.shortName ?? '');
  protected readonly values = linkedSignal<MasterValues>(() => {
    const company = this.company();
    const defaults = this.masters.defaults(this.catalog);
    if (!company) return defaults;
    return { ...defaults, ...companyInfo(this.masters, company)?.values, CompanyCode: company.code, LegalName: company.name };
  });
  protected readonly invite = signal<{ name: string; email: string; role: AdminRole }>({ name: '', email: '', role: 'HR administrator' });
  protected readonly error = signal('');
  protected readonly feedback = signal<string>(this.router.currentNavigation()?.extras.state?.['companyFeedback'] ?? '');

  /** State and currency come from the platform catalogs shared by every client. */
  protected readonly optionsFor = (field: MasterField) => {
    const catalog = masterCatalogs.find(item => item.table === field.reference);
    const anchor = this.company() ?? this.client()?.companies[0];
    if (!catalog || !anchor) return [];
    const primary = catalog.fields.find(item => item.key === catalog.primary)!;
    return this.masters.records(anchor, catalog).map(record => ({ id: record.id, label: String(record.values[primary.key] ?? record.id) }));
  };

  protected patchInvite(changes: Partial<{ name: string; email: string; role: AdminRole }>): void {
    this.invite.update(current => ({ ...current, ...changes }));
    this.error.set('');
  }

  protected save(event: Event, form: HTMLFormElement): void {
    event.preventDefault();
    const client = this.client();
    if (!client) return;
    const existing = this.company();
    const values: MasterValues = Object.fromEntries(Object.entries(this.values()).map(([key, value]) => [key, typeof value === 'string' ? value.trim() : value]));
    const code = String(values['CompanyCode'] ?? '').toUpperCase();
    const name = String(values['LegalName'] ?? '');
    values['CompanyCode'] = code;
    const others = client.companies.filter(item => item.id !== existing?.id);
    const missing = this.catalog.fields.find(field => field.required && !values[field.key]);
    const invite = this.invite();
    const inviteName = invite.name.trim();
    const inviteEmail = invite.email.trim().toLowerCase();
    const wantsInvite = !!(inviteName || inviteEmail);
    const problem: [string, string] | null =
      this.atLimit() ? [`The ${this.plan()?.name} plan allows up to ${this.plan()?.maximumCompanies} companies. Change the client’s plan to add more.`, '']
      : missing ? [`Enter ${missing.label.toLowerCase()}. It is required before the company can be used.`, `#field-${missing.key}`]
      : !CODE.test(code) ? ['Enter a company short code of 2–16 capital letters, digits or hyphens.', '#field-CompanyCode']
      : others.some(item => item.code === code) ? ['This client already uses that company code.', '#field-CompanyCode']
      : others.some(item => item.name.toLowerCase() === name.toLowerCase()) ? ['This client already has a company with that name.', '#field-LegalName']
      : String(values['FinancialYearFrom']) > String(values['FinancialYearTo']) ? ['Financial year to must be after financial year from.', '#field-FinancialYearTo']
      : wantsInvite && !inviteName ? ['Enter the company administrator’s name.', '#invite-name']
      : wantsInvite && !EMAIL.test(inviteEmail) ? ['Enter a valid email address, for example name@company.com.', '#invite-email']
      : wantsInvite && client.admins.some(admin => admin.email.toLowerCase() === inviteEmail) ? ['This person is already an administrator of this client. Give them access on the Administrators tab.', '#invite-email']
      : !form.reportValidity() ? ['Check the highlighted field.', '']
      : null;
    if (problem) {
      this.error.set(problem[0]);
      if (problem[1]) afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>(problem[1])?.focus(), { injector: this.injector });
      return;
    }

    const shortName = this.shortName().trim() || name.split(/\s+/)[0];
    const company: ClientCompany = existing
      ? { ...existing, name, code, shortName, initials: initialsOf(shortName).charAt(0) }
      : { id: this.tenants.uniqueCompanyId(`${client.subdomain || client.code} ${code}`), name, code, shortName, initials: initialsOf(shortName).charAt(0), accent: accents[client.companies.length % accents.length], createdOn: today() };
    const admins = wantsInvite
      ? [...client.admins, { id: crypto.randomUUID(), name: inviteName, email: inviteEmail, role: invite.role, status: 'Invited' as const, mfaEnrolled: false, lastSignIn: '', companyIds: [company.id] }]
      : client.admins;
    const changes = [
      existing ? `Company information updated: ${name}.` : `Company onboarded: ${name} (${code}).`,
      ...(wantsInvite ? [`Company administrator invited: ${inviteName} for ${name}.`] : []),
    ];
    const companies = existing ? client.companies.map(item => item.id === existing.id ? company : item) : [...client.companies, company];
    const savedClient = this.tenants.save({ ...client, companies, admins }, changes);
    const record = (existing && companyInfo(this.masters, existing)) || companyInfo(this.masters, company);
    if (!savedClient || !this.masters.save(company, this.catalog, record?.id, values)) {
      this.error.set('This browser could not save the company. Allow local storage and try again.');
      return;
    }
    this.invite.set({ name: '', email: '', role: 'HR administrator' });
    const message = existing ? `${name} saved.` : `${name} onboarded.${wantsInvite ? ` ${inviteName} is invited as its administrator.` : ''}`;
    if (existing) {
      this.feedback.set(message);
      this.error.set('');
    } else {
      void this.router.navigate(['/superadmin/clients', client.id, 'companies', company.id], { state: { companyFeedback: message }, replaceUrl: true });
    }
  }
}
