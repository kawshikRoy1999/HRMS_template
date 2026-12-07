import { AlertComponent } from '../shared/ui/ui-alert';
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
import { FilePickerComponent } from '../shared/ui/ui-file-picker';
import { ButtonDirective, ControlDirective, PanelDirective, StatusComponent, PageHeaderDirective } from '../shared/ui/ui-primitives';
import { formatDate } from '../core/date-format';
import { AdminRole, adminRoles, BillingCycle, billingCycles, invoiceAmount, ModuleKey, monthlyRevenue, planById, platformModules, platformPlans, rupees } from './platform-catalog';
import { EmployeeStore } from '../employees/employee.store';
import { importColumns, importTemplate, OnboardingDraftStore, OnboardingPlan, parseEmployeeCsv, saveCompanySetup, SetupTemplate, setupTemplates } from './onboarding-drafts';
import { companyAdmins, companyCatalog, companyInfo, onboardingStatus } from './company-onboarding';
import { ClientCompany, TenantStore, addDays, addMonths, initialsOf, planModules, today } from './tenant.store';

const CODE = /^[A-Z0-9][A-Z0-9-]{1,15}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export interface OnboardingStep { id: string; title: string; detail: string; icon: string; keys: string[]; group: string; newOnly?: boolean }

const identityKeys = ['CompanyCode', 'LegalName', 'TradeName', 'Constitution', 'IncorporationDate', 'FinancialYearFrom', 'FinancialYearTo', 'CurrencyId', 'TimeZoneId'];
const contactKeys = ['BranchCode', 'RegisteredAddress', 'CountryCode', 'StateProvinceId', 'City', 'PostalCode', 'Phone', 'Fax', 'PayrollEmail', 'Website', 'ContactPerson', 'ContactNo'];
const sectionKeys = (...sections: string[]) => companyCatalog.fields.filter(field => sections.includes(field.section ?? '')).map(field => field.key);

/** The Company Information screen split into short steps; the last two invite the administrator and review. */
export const onboardingSteps: readonly OnboardingStep[] = [
  { id: 'company', group: 'Company details', title: 'Company', detail: 'Name, code and financial year', icon: 'building', keys: identityKeys },
  { id: 'contact', group: 'Company details', title: 'Address & contact', detail: 'Registered office and contacts', icon: 'map-pin', keys: contactKeys },
  { id: 'statutory', group: 'Company details', title: 'Statutory', detail: 'PAN, TAN, PF, ESI and more', icon: 'file-text', keys: sectionKeys('Statutory registrations') },
  { id: 'settings', group: 'Company details', title: 'Settings', detail: 'Payroll options and backups', icon: 'settings', keys: sectionKeys('Misc. details / settings', 'Backup reminder setting') },
  { id: 'officer', group: 'Company details', title: 'Principal officer', detail: 'Signatory for returns', icon: 'user', keys: sectionKeys('Principal officer') },
  { id: 'plan', group: 'Plan & modules', title: 'Plan & modules', detail: 'Plan, billing, seats and modules', icon: 'wallet', keys: [], newOnly: true },
  { id: 'admin', group: 'First admin', title: 'First admin', detail: 'Who manages this company', icon: 'users', keys: [] },
  { id: 'setup', group: 'Setup & data', title: 'Setup & data', detail: 'Starter templates and employee import', icon: 'upload', keys: [], newOnly: true },
  { id: 'review', group: 'Review & activate', title: 'Review & activate', detail: 'Check and finish', icon: 'check-circle', keys: [] },
];

const accents: readonly ClientCompany['accent'][] = ['brand', 'info', 'warm'];

/**
 * Superadmin → company onboarding. Every new company receives its own plan, seat count and billing terms.
 */
@Component({
  selector: 'app-company-onboarding',
  imports: [AlertComponent, PageHeaderDirective, FormsModule, RouterLink, IconComponent, ButtonDirective, ControlDirective, PanelDirective, StatusComponent, SelectFieldComponent, MasterFormComponent, FilePickerComponent],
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
  private readonly drafts = inject(OnboardingDraftStore);
  private readonly employees = inject(EmployeeStore);
  private readonly draft = this.drafts.get(this.route.snapshot.queryParamMap.get('draft'));
  private draftId = this.draft?.id ?? '';
  private readonly params = toSignal(this.route.paramMap, { requireSync: true });

  protected readonly catalog = companyCatalog;
  protected readonly formatDate = formatDate;
  protected readonly roles = adminRoles.filter(item => item.role !== 'Client owner');
  private readonly target = computed(() => this.tenants.companies().find(item => item.company.id === this.params().get('companyId')));
  /** Existing company account, or the signed-in Superadmin's account when creating a new company. */
  protected readonly client = computed(() => this.target()?.client ?? this.tenants.client(this.auth.superAdminSession()?.clientId));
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

  protected readonly shortName = linkedSignal(() => this.company()?.shortName ?? this.draft?.shortName ?? '');
  protected readonly values = linkedSignal<MasterValues>(() => {
    const company = this.company();
    const defaults = this.masters.defaults(this.catalog);
    if (!company) return { ...defaults, ...this.draft?.values };
    return { ...defaults, ...companyInfo(this.masters, company)?.values, CompanyCode: company.code, LegalName: company.name };
  });
  protected readonly invite = signal<{ name: string; email: string; role: AdminRole }>(this.draft?.invite ?? { name: '', email: '', role: 'HR administrator' });

  // Plan & modules (new companies only)
  protected readonly plans = platformPlans;
  protected readonly cycles = billingCycles;
  protected readonly rupees = rupees;
  protected readonly selectableModules = platformModules.filter(module => module.available);
  protected readonly plan = signal<OnboardingPlan>(this.draft?.plan ?? { planId: 'starter', billingCycle: 'Monthly', seats: 25, start: 'trial', trialDays: 30, modules: planModules('starter') });
  protected readonly chosenPlan = computed(() => planById(this.plan().planId)!);
  protected readonly estimate = computed(() => {
    const { planId, seats, billingCycle } = this.plan();
    return { invoice: invoiceAmount(planId, seats, billingCycle), monthly: monthlyRevenue(planId, seats, billingCycle), perSeat: this.chosenPlan().pricePerSeat };
  });

  // Setup & data (new companies only)
  protected readonly templates = setupTemplates;
  protected readonly chosenTemplates = signal<SetupTemplate[]>(this.draft?.templates ?? setupTemplates.map(item => item.key));
  protected readonly csv = signal(this.draft?.csv ?? '');
  protected readonly csvName = signal(this.draft?.csvName ?? '');
  protected readonly imported = computed(() => parseEmployeeCsv(this.csv()));
  protected readonly importColumns = importColumns.join(', ');
  protected readonly templateHref = 'data:text/csv;charset=utf-8,' + encodeURIComponent(importTemplate);
  protected readonly error = signal('');
  protected readonly steps = computed(() => this.isNew() ? onboardingSteps
    : onboardingSteps.filter(step => !step.newOnly).map(step => step.id === 'review' ? { ...step, title: 'Review', group: 'Review' } : step));
  protected readonly stepIndex = linkedSignal<unknown, number>({ source: () => this.params().get('companyId'), computation: () => this.isNew() ? Math.min(this.draft?.step ?? 0, onboardingSteps.length - 1) : 0 });
  /** Furthest step reached; a new company can only jump back to steps already seen. Existing companies are open. */
  protected readonly reached = linkedSignal<unknown, number>({ source: () => this.params().get('companyId'), computation: () => this.isNew() ? Math.min(this.draft?.step ?? 0, onboardingSteps.length - 1) : onboardingSteps.length - 1 });
  protected readonly step = computed(() => this.steps()[this.stepIndex()]);
  protected readonly stepState = computed(() => this.steps().map(step => {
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
    return this.steps().filter(step => step.keys.length).map(step => ({
      step,
      rows: this.catalog.fields.filter(field => step.keys.includes(field.key) && values[field.key] !== '' && values[field.key] !== undefined && field.type !== 'image' && field.type !== 'password')
        .map(field => [field.label, this.display(field, values[field.key])]),
    }));
  });
  protected readonly feedback = signal<string>(this.router.currentNavigation()?.extras.state?.['companyFeedback'] ?? (this.draft ? `Resumed the draft saved on ${formatDate(this.draft.savedOn)}.` : ''));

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
    if (index < 0 || index >= this.steps().length || index > this.reached()) return;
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
    if (this.step().id === 'plan') {
      const problem = this.planProblem();
      if (problem) return this.fail(problem, '#plan-seats');
    }
    if (this.step().id === 'setup' && this.csv() && (this.imported().missingColumns.length || !this.imported().rows.length)) {
      return this.fail('Fix the employee file or remove it to continue.', '#import-file');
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
    const saved = this.tenants.save({ ...client, admins }, [`Demo workspace access activated for ${admin.name} at ${company.name}.`], { actor: this.auth.superAdminSession()?.name });
    if (!saved) {
      this.error.set('This browser could not activate the account. Try again with local storage available.');
      return;
    }
    this.error.set('');
    this.feedback.set(`${admin.name} can now use the demo password on the company sign-in page.`);
    this.focusStep();
  }

  protected patchPlan(changes: Partial<OnboardingPlan>): void {
    this.plan.update(current => {
      const next = { ...current, ...changes };
      if (changes.planId && changes.planId !== current.planId) {
        const plan = planById(changes.planId)!;
        next.modules = planModules(plan.id);
        next.seats = Math.max(next.seats, plan.minimumSeats);
      }
      return next;
    });
    this.error.set('');
  }

  protected toggleModule(key: ModuleKey, on: boolean): void {
    if (platformModules.find(module => module.key === key)?.locked) return;
    this.patchPlan({ modules: on ? [...this.plan().modules, key] : this.plan().modules.filter(item => item !== key) });
  }

  protected toggleTemplate(key: SetupTemplate, on: boolean): void {
    this.chosenTemplates.update(list => on ? [...list, key] : list.filter(item => item !== key));
  }

  protected async readCsv(file: File): Promise<void> {
    if (file.size > 1_000_000) return this.fail('Choose a CSV file under 1 MB.', '#import-file');
    this.csv.set(await file.text());
    this.csvName.set(file.name);
    this.error.set('');
  }

  protected clearCsv(): void {
    this.csv.set('');
    this.csvName.set('');
  }

  protected moduleName(key: ModuleKey): string {
    return platformModules.find(module => module.key === key)?.label ?? key;
  }

  private planProblem(): string {
    const plan = this.plan();
    const min = this.chosenPlan().minimumSeats;
    if (!Number.isInteger(plan.seats) || plan.seats < min) return `The ${this.chosenPlan().name} plan needs at least ${min} seats.`;
    if (plan.seats > 100000) return 'Enter 100,000 seats or fewer.';
    if (this.imported().rows.length > plan.seats) return `The import has ${this.imported().rows.length} employees but only ${plan.seats} seats.`;
    return '';
  }

  /** Stores the unfinished onboarding in this browser; it shows on the Companies list until activated or discarded. */
  protected saveDraft(): void {
    const session = this.auth.superAdminSession();
    if (!session || !this.isNew()) return;
    const values = this.values();
    this.draftId ||= crypto.randomUUID();
    const ok = this.drafts.save({
      id: this.draftId, name: String(values['LegalName'] ?? '').trim(), code: String(values['CompanyCode'] ?? '').trim().toUpperCase(),
      savedOn: today(), savedBy: session.email, step: this.reached(), shortName: this.shortName(), values, invite: this.invite(),
      plan: this.plan(), templates: this.chosenTemplates(), csv: this.csv(), csvName: this.csvName(),
    });
    if (!ok) return this.fail('This browser could not save the draft. Allow local storage and try again.', '#step-title');
    this.error.set('');
    this.feedback.set('Draft saved. Resume it from the Companies list.');
    void this.router.navigate([], { queryParams: { draft: this.draftId }, replaceUrl: true });
  }

  protected save(event: Event, form: HTMLFormElement): void {
    event.preventDefault();
    const session = this.auth.superAdminSession();
    const existing = this.company();
    const client = this.client();
    if (!session || !client || (!this.isNew() && (!existing || !this.auth.canManageCompany(existing)))) return;
    if (this.isNew() && !this.auth.canCreateCompany(client)) {
      this.fail(this.auth.companyCreationProblem(client), '#step-title');
      return;
    }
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
      : this.invitationProblem(inviteName, inviteEmail) ?? (this.isNew() && this.planProblem() ? [this.planProblem(), '#plan-seats'] : null) ?? (!form.reportValidity() ? ['Check the highlighted field.', ''] : null);
    if (problem) {
      this.error.set(problem[0]);
      const key = problem[1].replace('#field-', '');
      const owner = problem[1].startsWith('#invite') ? this.steps().findIndex(step => step.id === 'admin') : problem[1] === '#plan-seats' ? this.steps().findIndex(step => step.id === 'plan') : this.steps().findIndex(step => step.keys.includes(key));
      if (owner >= 0) this.stepIndex.set(owner);
      if (problem[1]) afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>(problem[1])?.focus(), { injector: this.injector });
      return;
    }

    const shortName = this.shortName().trim() || name.split(/\s+/)[0];
    const company: ClientCompany = existing
      ? { ...existing, name, code, shortName, initials: initialsOf(shortName).charAt(0) }
      : { id: this.tenants.uniqueCompanyId(code), name, code, shortName, initials: initialsOf(shortName).charAt(0), accent: accents[this.tenants.companies().length % accents.length], createdOn: today(), onboardedBy: session.email, subscription: this.planTerms() };
    const admins = wantsInvite
      ? [...client.admins, { id: crypto.randomUUID(), name: inviteName, email: inviteEmail, role: invite.role, status: 'Invited' as const, mfaEnrolled: false, lastSignIn: '', companyIds: [company.id] }]
      : client.admins;
    const changes = [
      existing ? `Company information updated: ${name}.` : `Company onboarded: ${name} (${code}).`,
      ...(wantsInvite ? [`Company administrator invitation recorded for ${inviteName} at ${name}.`] : []),
    ];
    const companies = existing ? client.companies.map(item => item.id === existing.id ? company : item) : [...client.companies, company];
    const record = existing ? companyInfo(this.masters, existing) : undefined;
    const savedClient = this.tenants.save({ ...client, companies, admins }, changes, {
      actor: session.name,
      complete: () => this.masters.save(company, this.catalog, (record ?? companyInfo(this.masters, company))?.id, values),
    });
    if (!savedClient) {
      this.error.set('This browser could not save the company. Allow local storage and try again.');
      return;
    }
    this.invite.set({ name: '', email: '', role: 'HR administrator' });
    let setupNote = '';
    if (!existing) {
      const employees = this.imported().rows;
      const added = employees.length ? this.employees.importEmployees(company.id, employees) : 0;
      const templates = this.chosenTemplates();
      if (templates.length) saveCompanySetup(company.id, templates, String(values['StateProvinceId'] ?? ''));
      if (added || templates.length) this.tenants.log(savedClient.id, `Workspace set up: ${templates.length} template(s), ${added} employee(s) imported.`, session.name);
      if (this.draftId) this.drafts.discard(this.draftId);
      setupNote = added ? ` ${added} employees imported.` : '';
    }
    const message = `${name} ${existing ? 'saved' : 'activated'}.${setupNote}${wantsInvite ? ` Activate ${inviteName}’s demo account in the Administrator step.` : ''}`;
    if (existing) {
      this.feedback.set(message);
      this.error.set('');
    } else {
      void this.router.navigate(['/superadmin/companies', company.id], { state: { companyFeedback: message }, replaceUrl: true });
    }
  }

  private planTerms() {
    const plan = this.plan();
    const start = today();
    const months = billingCycles.find(item => item.cycle === plan.billingCycle)?.months ?? 1;
    const trial = plan.start === 'trial';
    return {
      planId: plan.planId, billingCycle: plan.billingCycle as BillingCycle, seats: plan.seats, modules: [...new Set<ModuleKey>([...platformModules.filter(module => module.locked).map(module => module.key), ...plan.modules])],
      status: trial ? 'Trial' as const : 'Active' as const, statusReason: '', startDate: start,
      trialEndsOn: trial ? addDays(start, plan.trialDays) : '', renewalDate: trial ? addDays(start, plan.trialDays) : addMonths(start, months),
      autoRenew: true, paymentMethod: 'Bank transfer (invoice)',
    };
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
