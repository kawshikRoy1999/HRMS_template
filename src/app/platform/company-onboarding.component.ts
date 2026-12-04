import { afterNextRender, ChangeDetectionStrategy, Component, computed, ElementRef, inject, Injector, linkedSignal, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../auth/auth.service';
import { MasterFormComponent } from '../masters/master-form.component';
import { MasterField, masterCatalogs } from '../masters/master-schema';
import { MasterStore, MasterValues } from '../masters/master-store';
import { IconComponent } from '../shared/icon.component';
import { SelectFieldComponent } from '../shared/ui/ui-fields';
import { ButtonDirective, ControlDirective, PanelDirective, StatusComponent } from '../shared/ui/ui-primitives';
import { formatDate } from '../employees/master/employee-fields';
import { AdminRole, adminRoles } from './platform-catalog';
import { companyAdmins, companyCatalog, companyInfo, onboardingStatus } from './company-onboarding';
import { ClientCompany, TenantStore, blankClient, initialsOf, today } from './tenant.store';

const CODE = /^[A-Z0-9][A-Z0-9-]{1,15}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export interface OnboardingStep { id: string; title: string; detail: string; icon: string; keys: string[] }

const identityKeys = ['CompanyCode', 'LegalName', 'TradeName', 'Constitution', 'IncorporationDate', 'FinancialYearFrom', 'FinancialYearTo', 'CurrencyId', 'TimeZoneId'];
const contactKeys = ['BranchCode', 'RegisteredAddress', 'CountryCode', 'StateProvinceId', 'City', 'PostalCode', 'Phone', 'Fax', 'PayrollEmail', 'Website', 'ContactPerson', 'ContactNo'];
const sectionKeys = (...sections: string[]) => companyCatalog.fields.filter(field => sections.includes(field.section ?? '')).map(field => field.key);

/** The Company Information screen split into short steps; the last two invite the administrator and review. */
export const onboardingSteps: readonly OnboardingStep[] = [
  { id: 'company', title: 'Company', detail: 'Name, code and financial year', icon: 'building', keys: identityKeys },
  { id: 'contact', title: 'Address & contact', detail: 'Registered office and contacts', icon: 'map-pin', keys: contactKeys },
  { id: 'statutory', title: 'Statutory', detail: 'PAN, TAN, PF, ESI and more', icon: 'file-text', keys: sectionKeys('Statutory registrations') },
  { id: 'settings', title: 'Settings', detail: 'Payroll options and backups', icon: 'settings', keys: sectionKeys('Misc. details / settings', 'Backup reminder setting') },
  { id: 'officer', title: 'Principal officer', detail: 'Signatory for returns', icon: 'user', keys: sectionKeys('Principal officer') },
  { id: 'admin', title: 'Administrator', detail: 'Who manages this company', icon: 'users', keys: [] },
  { id: 'review', title: 'Review', detail: 'Check and finish', icon: 'check-circle', keys: [] },
];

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
  private readonly auth = inject(AuthService);
  private readonly masters = inject(MasterStore);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly params = toSignal(this.route.paramMap, { requireSync: true });

  protected readonly catalog = companyCatalog;
  protected readonly formatDate = formatDate;
  protected readonly roles = adminRoles.filter(item => item.role !== 'Client owner');
  private readonly target = computed(() => this.tenants.companies().find(item => item.company.id === this.params().get('companyId')));
  protected readonly client = computed(() => this.target()?.client);
  protected readonly company = computed(() => this.target()?.company);
  protected readonly isNew = computed(() => !this.params().get('companyId'));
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
  protected readonly steps = onboardingSteps;
  protected readonly stepIndex = linkedSignal<unknown, number>({ source: () => this.params().get('companyId'), computation: () => 0 });
  /** Furthest step reached; a new company can only jump back to steps already seen. Existing companies are open. */
  protected readonly reached = linkedSignal<unknown, number>({ source: () => this.params().get('companyId'), computation: () => this.isNew() ? 0 : onboardingSteps.length - 1 });
  protected readonly step = computed(() => this.steps[this.stepIndex()]);
  protected readonly stepState = computed(() => this.steps.map(step => {
    const values = this.values();
    const fields = this.catalog.fields.filter(field => step.keys.includes(field.key));
    const required = fields.filter(field => field.required);
    return {
      missing: required.filter(field => !values[field.key]).length,
      filled: fields.filter(field => values[field.key] !== '' && values[field.key] !== undefined && values[field.key] !== false).length,
      total: fields.length,
    };
  }));
  protected readonly summary = computed(() => {
    const values = this.values();
    return this.steps.filter(step => step.keys.length).map(step => ({
      step,
      rows: this.catalog.fields.filter(field => step.keys.includes(field.key) && values[field.key] !== '' && values[field.key] !== undefined && field.type !== 'image' && field.type !== 'password')
        .map(field => [field.label, this.display(field, values[field.key])]),
    }));
  });
  protected readonly feedback = signal<string>(this.router.currentNavigation()?.extras.state?.['companyFeedback'] ?? '');

  /** State and currency come from the platform catalogs shared by every client. */
  protected readonly optionsFor = (field: MasterField) => {
    const catalog = masterCatalogs.find(item => item.table === field.reference);
    if (!catalog?.shared) return [];
    const primary = catalog.fields.find(item => item.key === catalog.primary)!;
    return this.masters.records(undefined, catalog).map(record => ({ id: record.id, label: String(record.values[primary.key] ?? record.id) }));
  };

  protected display(field: MasterField, value: string | boolean | undefined): string {
    if (typeof value === 'boolean') return value ? 'Yes' : 'No';
    if (field.reference) return this.optionsFor(field).find(option => option.id === value)?.label ?? String(value);
    if (field.type === 'date' && value) return formatDate(value);
    return String(value ?? '');
  }

  protected goTo(index: number): void {
    if (index < 0 || index >= this.steps.length || index > this.reached()) return;
    this.stepIndex.set(index);
    this.error.set('');
    this.focusStep();
  }

  /** Checks the current step's fields (required and format) before moving on. */
  protected next(): void {
    if (this.step().id === 'admin') {
      const invite = this.invite();
      const problem = this.invitationProblem(invite.name.trim(), invite.email.trim().toLowerCase());
      if (problem) return this.fail(...problem);
    }
    const panel = this.host.nativeElement.querySelector<HTMLElement>('.step-body');
    const invalid = panel ? Array.from(panel.querySelectorAll<HTMLInputElement>('input, select, textarea')).find(control => !control.checkValidity()) : undefined;
    const missing = this.catalog.fields.find(field => this.step().keys.includes(field.key) && field.required && !String(this.values()[field.key] ?? '').trim());
    if (missing) return this.fail(`Enter ${missing.label.toLowerCase()} to continue.`, `#field-${missing.key}`);
    if (invalid) {
      invalid.reportValidity();
      return this.fail('Check the highlighted field to continue.', `#${invalid.id}`);
    }
    if (this.step().id === 'company') {
      const code = String(this.values()['CompanyCode'] ?? '').trim().toUpperCase();
      if (!CODE.test(code)) return this.fail('Enter a company short code of 2–16 capital letters, digits or hyphens.', '#field-CompanyCode');
      if (this.codeInUse(code)) return this.fail('That company code is already in use.', '#field-CompanyCode');
      if (String(this.values()['FinancialYearFrom']) > String(this.values()['FinancialYearTo'])) return this.fail('Financial year to must be after financial year from.', '#field-FinancialYearTo');
    }
    const index = this.stepIndex() + 1;
    this.reached.update(current => Math.max(current, index));
    this.goTo(index);
  }

  private fail(message: string, selector: string): void {
    this.error.set(message);
    afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>(selector)?.focus(), { injector: this.injector });
  }

  private focusStep(): void {
    afterNextRender(() => {
      const heading = this.host.nativeElement.querySelector<HTMLElement>('#step-title');
      heading?.focus();
      heading?.scrollIntoView({ block: 'nearest' });
    }, { injector: this.injector });
  }

  protected patchInvite(changes: Partial<{ name: string; email: string; role: AdminRole }>): void {
    this.invite.update(current => ({ ...current, ...changes }));
    this.error.set('');
  }

  protected activateAdministrator(id: string): void {
    const company = this.company();
    const client = this.client();
    const admin = this.admins().find(item => item.id === id && item.status === 'Invited');
    if (!company || !client || !admin || !this.auth.canManageCompany(company)) return;
    const admins = client.admins.map(item => item.id === admin.id ? { ...item, status: 'Active' as const } : item);
    const saved = this.tenants.save({ ...client, admins }, [`Demo workspace access activated for ${admin.name} at ${company.name}.`], { actor: this.auth.adminSession()?.name });
    if (!saved) {
      this.error.set('This browser could not activate the account. Try again with local storage available.');
      return;
    }
    this.error.set('');
    this.feedback.set(`${admin.name} can now use the demo password on the company sign-in page.`);
    this.focusStep();
  }

  protected save(event: Event, form: HTMLFormElement): void {
    event.preventDefault();
    const session = this.auth.adminSession();
    const existing = this.company();
    if (!session || (!this.isNew() && (!existing || !this.auth.canManageCompany(existing)))) return;
    const client = this.client() ?? blankClient();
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
      missing ? [`Enter ${missing.label.toLowerCase()}. It is required before the company can be used.`, `#field-${missing.key}`]
      : !CODE.test(code) ? ['Enter a company short code of 2–16 capital letters, digits or hyphens.', '#field-CompanyCode']
      : this.codeInUse(code) ? ['That company code is already in use.', '#field-CompanyCode']
      : others.some(item => item.name.toLowerCase() === name.toLowerCase()) ? ['This organisation already has a company with that name.', '#field-LegalName']
      : String(values['FinancialYearFrom']) > String(values['FinancialYearTo']) ? ['Financial year to must be after financial year from.', '#field-FinancialYearTo']
      : this.invitationProblem(inviteName, inviteEmail) ?? (!form.reportValidity() ? ['Check the highlighted field.', ''] : null);
    if (problem) {
      this.error.set(problem[0]);
      const key = problem[1].replace('#field-', '');
      const owner = problem[1].startsWith('#invite') ? this.steps.findIndex(step => step.id === 'admin') : this.steps.findIndex(step => step.keys.includes(key));
      if (owner >= 0) this.stepIndex.set(owner);
      if (problem[1]) afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>(problem[1])?.focus(), { injector: this.injector });
      return;
    }

    const shortName = this.shortName().trim() || name.split(/\s+/)[0];
    const company: ClientCompany = existing
      ? { ...existing, name, code, shortName, initials: initialsOf(shortName).charAt(0) }
      : { id: this.tenants.uniqueCompanyId(code), name, code, shortName, initials: initialsOf(shortName).charAt(0), accent: accents[this.tenants.companies().length % accents.length], createdOn: today(), onboardedBy: session.email };
    const admins = wantsInvite
      ? [...client.admins, { id: crypto.randomUUID(), name: inviteName, email: inviteEmail, role: invite.role, status: 'Invited' as const, mfaEnrolled: false, lastSignIn: '', companyIds: [company.id] }]
      : client.admins;
    const changes = [
      existing ? `Company information updated: ${name}.` : `Company onboarded: ${name} (${code}).`,
      ...(wantsInvite ? [`Company administrator invitation recorded for ${inviteName} at ${name}.`] : []),
    ];
    const companies = existing ? client.companies.map(item => item.id === existing.id ? company : item) : [...client.companies, company];
    const record = existing ? companyInfo(this.masters, existing) : undefined;
    const workspace = existing ? client : {
      ...client, code, name, legalName: name, subdomain: this.tenants.uniqueSubdomain(company.id),
      country: String(values['CountryCode']), timeZone: String(values['TimeZoneId']), address: String(values['RegisteredAddress'] ?? ''),
    };
    const savedClient = this.tenants.save({ ...workspace, companies, admins }, changes, {
      actor: session.name,
      complete: () => this.masters.save(company, this.catalog, (record ?? companyInfo(this.masters, company))?.id, values),
    });
    if (!savedClient) {
      this.error.set('This browser could not save the company. Allow local storage and try again.');
      return;
    }
    this.invite.set({ name: '', email: '', role: 'HR administrator' });
    const message = `${name} ${existing ? 'saved' : 'onboarded'}.${wantsInvite ? ` Activate ${inviteName}’s demo account in the Administrator step.` : ''}`;
    if (existing) {
      this.feedback.set(message);
      this.error.set('');
    } else {
      void this.router.navigate(['/superadmin/companies', company.id], { state: { companyFeedback: message }, replaceUrl: true });
    }
  }

  private codeInUse(code: string): boolean {
    if (code === this.company()?.code) return false;
    return this.tenants.companies().some(item => item.company.code.toUpperCase() === code);
  }

  private invitationProblem(name: string, email: string): [string, string] | null {
    if (!name && !email) return null;
    if (!name) return ['Enter the company administrator’s name.', '#invite-name'];
    if (!EMAIL.test(email)) return ['Enter a valid email address, for example name@company.com.', '#invite-email'];
    if (this.tenants.clients().some(tenant => tenant.admins.some(admin => admin.email.toLowerCase() === email))) {
      return ['That email already belongs to a workspace administrator. Use a different work email.', '#invite-email'];
    }
    return null;
  }
}
