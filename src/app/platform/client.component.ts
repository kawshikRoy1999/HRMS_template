import { AlertComponent } from '../shared/ui/ui-alert';
import { DataTableComponent } from '../shared/ui/ui-data-table';
import { afterNextRender, ChangeDetectionStrategy, Component, computed, ElementRef, inject, Injector, linkedSignal, signal, viewChild } from '@angular/core';
import { brand } from '../shared/brand';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { EmployeeStore } from '../employees/employee.store';
import { formatDate } from '../core/date-format';
import { IconComponent } from '../shared/icon.component';
import { downloadCsv, fileSlug, printDocument } from '../shared/record-output';
import { WorkspaceService } from '../shared/workspace.service';
import { ButtonDirective, ControlDirective, DialogDirective, PanelDirective, StatusComponent, PageHeaderDirective } from '../shared/ui/ui-primitives';
import { DatePickerComponent, SelectFieldComponent, SelectOptionsComponent } from '../shared/ui/ui-fields';
import { FindItem, RecordAction, RecordToolbarComponent } from '../shared/ui/ui-record-toolbar';
import { TabsComponent, UiTab } from '../shared/ui/ui-tabs';
import {
  AdminRole, AdminStatus, ClientStatus, ModuleKey, adminRoles, backupFrequencies, billingCycles, companySizes, countries, dataRegions, industries,
  invoiceAmount, isolationModels, moduleReleases, monthlyRevenue, paymentMethods, planById, platformModules, platformPlans, rupees, ssoProviders, timeZones,
} from './platform-catalog';
import { dueLabel } from './subscription-presentation';
import { OnboardingStatus, onboardingStatus } from './company-onboarding';
import { MasterStore } from '../masters/master-store';
import { Client, ClientAdmin, ClientCompany, ClientSecurity, TenantStore, addDays, adminCompanyIds, addMonths, blankClient, companySubscription, initialsOf, planModules, today } from './tenant.store';

type TabId = 'profile' | 'subscription' | 'modules' | 'companies' | 'admins' | 'security' | 'activity';
type StatusAction = 'convert' | 'extend' | 'suspend' | 'reactivate' | 'cancel';
interface Issue { tab: TabId; field: string; message: string }

const tabIds: readonly TabId[] = ['profile', 'subscription', 'modules', 'companies', 'admins', 'security', 'activity'];
const CODE = /^[A-Z0-9][A-Z0-9-]{1,15}$/;
const SUBDOMAIN = /^[a-z0-9](?:[a-z0-9-]{1,28}[a-z0-9])$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const GSTIN = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const IPV4 = '(25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)';
const IP_OR_CIDR = new RegExp(`^${IPV4}(\\.${IPV4}){3}(/(3[0-2]|[12]?\\d))?$`);

@Component({
  selector: 'app-client',
  imports: [AlertComponent, SelectOptionsComponent, PageHeaderDirective, FormsModule, RouterLink, IconComponent, ButtonDirective, ControlDirective, DialogDirective, PanelDirective, StatusComponent, DatePickerComponent, SelectFieldComponent, RecordToolbarComponent, DataTableComponent, TabsComponent],
  templateUrl: './client.component.html',
  styleUrls: ['./platform.css', './client.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClientComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly tenants = inject(TenantStore);
  private readonly people = inject(EmployeeStore);
  private readonly masters = inject(MasterStore);
  private readonly workspace = inject(WorkspaceService);
  private readonly params = toSignal(this.route.paramMap, { requireSync: true });
  private readonly query = toSignal(this.route.queryParamMap, { requireSync: true });
  private readonly statusDialog = viewChild<ElementRef<HTMLDialogElement>>('statusDialog');

  protected readonly isNew = computed(() => !this.params().get('id'));
  protected readonly saved = computed(() => this.isNew() ? undefined : this.tenants.client(this.params().get('id')));
  private readonly blank = blankClient();
  private readonly baseline = computed(() => this.saved() ?? this.blank);
  protected readonly draft = linkedSignal<Client>(() => structuredClone(this.baseline()));
  protected readonly dirty = computed(() => JSON.stringify(this.draft()) !== JSON.stringify(this.baseline()));
  /** Message passed from the previous screen (for example "client created"), shown once. */
  private readonly arrivalMessage: string = this.router.currentNavigation()?.extras.state?.['clientFeedback'] ?? '';
  protected readonly feedback = linkedSignal<unknown, string>({
    source: () => this.params().get('id'),
    computation: (_, previous) => previous === undefined ? this.arrivalMessage : '',
  });
  protected readonly error = linkedSignal<unknown, string>({ source: () => this.params().get('id'), computation: () => '' });
  protected readonly note = linkedSignal<unknown, string>({ source: () => this.params().get('id'), computation: () => '' });

  protected readonly tab = computed<TabId>(() => {
    const value = this.query().get('tab') as TabId | null;
    return value && tabIds.includes(value) ? value : 'profile';
  });
  protected readonly tabs = computed<UiTab[]>(() => {
    const client = this.draft();
    return [
      { id: 'profile', label: 'Profile', icon: 'building' },
      { id: 'subscription', label: 'Subscription', icon: 'wallet' },
      { id: 'modules', label: 'Modules', icon: 'layers', badge: String(client.modules.length) },
      { id: 'companies', label: 'Companies', icon: 'briefcase', badge: String(client.companies.length) },
      { id: 'admins', label: 'Administrators', icon: 'users', badge: String(client.admins.length), badgeTone: client.admins.some(admin => admin.role === 'Client owner' && admin.status !== 'Disabled') ? 'brand' : 'warning' },
      { id: 'security', label: 'Security & data', icon: 'shield' },
      ...(this.isNew() ? [] : [{ id: 'activity', label: 'Activity', icon: 'activity' }]),
    ];
  });

  // ---- Reference lists ----
  protected readonly brand = brand;
  protected readonly plans = platformPlans;
  protected readonly cycles = billingCycles;
  protected readonly industries = industries;
  protected readonly sizes = companySizes;
  protected readonly countries = countries;
  protected readonly timeZones = timeZones;
  protected readonly paymentMethods = paymentMethods;
  protected readonly isolationModels = isolationModels;
  protected readonly regions = dataRegions;
  protected readonly backupFrequencies = backupFrequencies;
  protected readonly ssoProviders = ssoProviders;
  protected readonly adminRoles = adminRoles;
  protected readonly adminStatuses: readonly AdminStatus[] = ['Invited', 'Active', 'Disabled'];
  protected readonly rupees = rupees;
  protected readonly formatDate = formatDate;
  protected readonly releases = moduleReleases.map(release => ({ release, modules: platformModules.filter(module => module.release === release) }));

  // ---- Derived values ----
  protected readonly plan = computed(() => planById(this.draft().planId));
  protected readonly seatsUsed = computed(() => this.people.seatsUsed(this.draft().companies.map(company => company.id)));
  protected readonly invoice = computed(() => invoiceAmount(this.draft().planId, this.draft().seats, this.draft().billingCycle));
  protected readonly mrr = computed(() => monthlyRevenue(this.draft().planId, this.draft().seats, this.draft().billingCycle));
  protected readonly cycleTerms = computed(() => billingCycles.find(item => item.cycle === this.draft().billingCycle) ?? billingCycles[0]);
  protected readonly seatPercent = computed(() => Math.min(100, Math.round(this.seatsUsed() / Math.max(1, this.draft().seats) * 100)));
  protected readonly due = computed(() => dueLabel(this.draft()));
  protected readonly isolationDetail = computed(() => isolationModels.find(model => model.id === this.draft().security.isolation)?.detail ?? '');
  protected readonly isCurrentWorkspace = computed(() => this.saved()?.id === this.workspace.client().id);

  // ---- Record toolbar ----
  protected readonly clients = this.tenants.clients;
  protected readonly toolbarActions = computed<RecordAction[]>(() => this.isNew()
    ? ['find', 'help', 'cancel', 'save']
    : ['navigate', 'find', 'print', 'excel', 'help', 'cancel', 'save']);
  protected readonly position = computed(() => this.clients().findIndex(client => client.id === this.saved()?.id));
  protected readonly findItems = computed<FindItem[]>(() => this.clients().map(client => ({
    id: client.id, label: client.name, detail: `${client.code} · ${planById(client.planId)?.name ?? client.planId} · ${client.status}`,
  })));
  protected readonly help = [
    'A client is one subscribing organisation (tenant). Its companies, employees and masters are visible only inside its own workspace.',
    'Profile, subscription, modules, companies, administrators and security are saved together with Save.',
    'Status changes (convert trial, suspend, reactivate, cancel) apply straight away and are recorded in Activity.',
    'Modules switch screens on or off in the client’s workspace. Core HR is always on; planned modules can’t be switched on until they ship.',
    'A company with employee records can’t be removed. Every client needs an active or invited client owner.',
    'Open workspace switches this app to the client’s workspace for support. It is logged in the client’s activity.',
  ];

  // ---- Status actions ----
  protected readonly pending = signal<StatusAction | null>(null);
  protected readonly reason = signal('');
  protected readonly reasonError = signal(false);
  protected readonly actions = computed<{ action: StatusAction; label: string; icon: string; danger?: boolean }[]>(() => {
    switch (this.saved()?.status) {
      case 'Trial': return [{ action: 'convert', label: 'Convert to paid', icon: 'check-circle' }, { action: 'extend', label: 'Extend trial', icon: 'calendar' }, { action: 'suspend', label: 'Suspend', icon: 'pause-circle' }, { action: 'cancel', label: 'Cancel', icon: 'x', danger: true }];
      case 'Active': return [{ action: 'suspend', label: 'Suspend', icon: 'pause-circle' }, { action: 'cancel', label: 'Cancel subscription', icon: 'x', danger: true }];
      case 'Suspended': return [{ action: 'reactivate', label: 'Reactivate', icon: 'play-circle' }, { action: 'cancel', label: 'Cancel subscription', icon: 'x', danger: true }];
      case 'Cancelled': return [{ action: 'reactivate', label: 'Reactivate', icon: 'play-circle' }];
      default: return [];
    }
  });
  protected readonly pendingCopy = computed(() => {
    const client = this.saved();
    if (!client) return null;
    const plan = planById(client.planId)?.name ?? client.planId;
    switch (this.pending()) {
      case 'convert': return { title: `Convert ${client.name} to paid?`, body: `The ${plan} plan starts today with ${client.seats} seats, billed ${client.billingCycle.toLowerCase()} at ${rupees.format(invoiceAmount(client.planId, client.seats, client.billingCycle))} per invoice (excl. GST).`, confirm: 'Convert to paid', done: 'converted to a paid subscription', reason: false };
      case 'extend': return { title: 'Extend the trial by 14 days?', body: `The trial will end on ${formatDate(addDays(client.trialEndsOn || today(), 14))} instead of ${formatDate(client.trialEndsOn)}.`, confirm: 'Extend trial', done: 'trial extended by 14 days', reason: false };
      case 'suspend': return { title: `Suspend ${client.name}?`, body: 'Its users can’t sign in and scheduled jobs stop until the client is reactivated. Data is kept.', confirm: 'Suspend client', done: 'suspended', reason: true };
      case 'reactivate': return { title: `Reactivate ${client.name}?`, body: 'Users can sign in again with their existing accounts. Billing resumes from today.', confirm: 'Reactivate', done: 'reactivated', reason: false };
      case 'cancel': return { title: `Cancel ${client.name}’s subscription?`, body: `Users lose access today. Data is retained for 90 days (until ${formatDate(addDays(today(), 90))}) so it can be exported or the client reactivated, then it is purged.`, confirm: 'Cancel subscription', done: 'subscription cancelled', reason: true };
      default: return null;
    }
  });

  // ---- Companies and administrators being added ----
  protected readonly newAdmin = signal<{ name: string; email: string; role: AdminRole; companyId: string }>({ name: '', email: '', role: 'HR administrator', companyId: '' });
  protected readonly adminError = signal('');

  protected selectTab(id: string): void {
    void this.router.navigate([], { relativeTo: this.route, queryParams: { tab: id === 'profile' ? null : id }, queryParamsHandling: 'merge', replaceUrl: true });
  }

  protected patch(changes: Partial<Client>): void {
    this.draft.update(client => ({ ...client, ...changes }));
    this.error.set('');
  }

  protected patchSecurity(changes: Partial<ClientSecurity>): void {
    this.draft.update(client => ({ ...client, security: { ...client.security, ...changes } }));
    this.error.set('');
  }

  protected number(value: unknown): number {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }

  protected changePlan(planId: string): void {
    const plan = planById(planId);
    if (!plan) return;
    const client = this.draft();
    this.patch({ planId, modules: planModules(planId), seats: Math.max(client.seats, plan.minimumSeats) });
    this.note.set(`Modules were reset to the ${plan.name} plan${client.seats < plan.minimumSeats ? ` and seats raised to its minimum of ${plan.minimumSeats}` : ''}. Review the Modules tab before saving.`);
  }

  // ---- Modules ----
  protected enabled(key: ModuleKey): boolean {
    return this.draft().modules.includes(key);
  }

  protected inPlan(key: ModuleKey): boolean {
    return !!this.plan()?.modules.includes(key);
  }

  protected toggleModule(key: ModuleKey, on: boolean): void {
    const next = new Set(this.draft().modules);
    if (on) next.add(key); else next.delete(key);
    this.patch({ modules: platformModules.filter(module => next.has(module.key)).map(module => module.key) });
  }

  protected resetModules(): void {
    this.patch({ modules: planModules(this.draft().planId) });
    this.note.set('');
  }

  // ---- Companies ----
  protected employeesIn(companyId: string): number {
    return this.people.list(companyId).length;
  }

  protected removeCompany(company: ClientCompany): void {
    if (this.employeesIn(company.id) || this.draft().companies.length <= 1) return;
    this.patch({
      companies: this.draft().companies.filter(item => item.id !== company.id),
      admins: this.draft().admins.map(admin => admin.companyIds?.includes(company.id) ? { ...admin, companyIds: admin.companyIds.filter(id => id !== company.id) } : admin),
    });
  }

  protected onboarding(company: ClientCompany): OnboardingStatus {
    const client = this.saved();
    return client ? onboardingStatus(this.masters, client, company) : { info: false, invited: false, active: false, done: 0 };
  }

  /** Onboarding opens another page, so unsaved client changes must be saved or discarded first. */
  protected guardLeave(event: Event): void {
    const client = this.draft();
    if (!this.dirty() && !((event.currentTarget as HTMLElement).getAttribute('aria-disabled'))) return;
    event.preventDefault();
    this.error.set(this.dirty() ? 'Save or discard your changes before opening a company.' : `The ${this.plan()?.name} plan allows up to ${this.plan()?.maximumCompanies} companies for ${client.name}. Change the plan to add more.`);
  }

  // ---- Administrators ----
  protected updateAdmin(id: string, changes: Partial<ClientAdmin>): void {
    this.patch({ admins: this.draft().admins.map(admin => admin.id === id ? { ...admin, ...changes } : admin) });
  }

  protected accessLabel(client: Client, admin: ClientAdmin): string {
    const ids = adminCompanyIds(admin);
    return ids ? client.companies.filter(company => ids.includes(company.id)).map(company => company.name).join(', ') || 'no companies' : 'all companies';
  }

  protected toggleAccess(adminId: string, companyId: string, on: boolean): void {
    const admin = this.draft().admins.find(item => item.id === adminId);
    if (!admin) return;
    const next = new Set(admin.companyIds ?? []);
    if (on) next.add(companyId); else next.delete(companyId);
    this.updateAdmin(adminId, { companyIds: this.draft().companies.map(company => company.id).filter(id => next.has(id)) });
  }

  protected removeAdmin(id: string): void {
    this.patch({ admins: this.draft().admins.filter(admin => admin.id !== id) });
  }

  protected addAdmin(): void {
    const input = this.newAdmin();
    const name = input.name.trim();
    const email = input.email.trim().toLowerCase();
    const problem = !name ? 'Enter the administrator’s name.'
      : !EMAIL.test(email) ? 'Enter a valid email address, for example name@company.com.'
      : this.draft().admins.some(admin => admin.email.toLowerCase() === email) ? 'This person is already an administrator of this client.'
      : '';
    this.adminError.set(problem);
    if (problem) {
      this.focus(!name ? '#new-admin-name' : '#new-admin-email');
      return;
    }
    this.patch({ admins: [...this.draft().admins, { id: crypto.randomUUID(), name, email, role: input.role, status: 'Invited', mfaEnrolled: false, lastSignIn: '', ...(input.companyId && input.role !== 'Client owner' ? { companyIds: [input.companyId] } : {}) }] });
    this.newAdmin.set({ name: '', email: '', role: 'HR administrator', companyId: '' });
    this.focus('#new-admin-name');
  }

  // ---- Save ----
  protected save(event: Event): void {
    event.preventDefault();
    const client = this.normalized();
    const issue = this.validate(client);
    if (issue) {
      this.error.set(issue.message);
      if (this.tab() !== issue.tab) this.selectTab(issue.tab);
      this.focus(`#${issue.field}`);
      return;
    }
    const saved = this.tenants.save(client, this.changes(this.saved(), client));
    if (!saved) {
      this.error.set('This browser could not save the client. Allow local storage and try again.');
      return;
    }
    const message = this.isNew() ? `${saved.name} created. Its workspace is ready with ${saved.companies.length === 1 ? 'one company' : `${saved.companies.length} companies`}.` : 'Changes saved.';
    if (this.isNew()) {
      void this.router.navigate(['/superadmin/clients', saved.id], { state: { clientFeedback: message } });
    } else {
      this.feedback.set(message);
      this.note.set('');
    }
  }

  protected discard(): void {
    if (this.isNew()) {
      void this.router.navigate(['/superadmin/clients']);
      return;
    }
    this.draft.set(structuredClone(this.baseline()));
    this.error.set('');
    this.note.set('');
  }

  private normalized(): Client {
    const client = structuredClone(this.draft());
    const trim = (value: string) => value.trim();
    Object.assign(client, {
      name: trim(client.name), legalName: trim(client.legalName), code: trim(client.code).toUpperCase(), subdomain: trim(client.subdomain).toLowerCase(),
      gstin: trim(client.gstin).toUpperCase(), address: trim(client.address), billingContact: trim(client.billingContact), billingEmail: trim(client.billingEmail).toLowerCase(),
      billingPhone: trim(client.billingPhone), accountManager: trim(client.accountManager), notes: trim(client.notes),
    });
    client.companies = client.companies.map(company => ({ ...company, name: trim(company.name), shortName: trim(company.shortName) || trim(company.name) }));
    client.security.ipAllowlist = client.security.ipAllowlist.split(/[\n,]+/).map(trim).filter(Boolean).join('\n');
    if (client.status !== 'Trial') client.trialEndsOn = client.trialEndsOn || '';
    // A new client gets its first company from the client details.
    if (!client.companies.length && client.name && CODE.test(client.code)) {
      const shortName = client.name.split(/\s+/)[0];
      client.companies = [{ id: this.tenants.uniqueCompanyId(client.subdomain || client.code), name: client.legalName || client.name, shortName, code: client.code, initials: initialsOf(shortName).charAt(0), accent: 'brand', createdOn: today(), subscription: companySubscription({ status: client.status, statusReason: client.statusReason, planId: client.planId, billingCycle: client.billingCycle, seats: client.seats, startDate: client.startDate, trialEndsOn: client.trialEndsOn, renewalDate: client.renewalDate, autoRenew: client.autoRenew, paymentMethod: client.paymentMethod, modules: client.modules }) }];
    }
    return client;
  }

  private validate(client: Client): Issue | undefined {
    const others = this.clients().filter(item => item.id !== client.id);
    const plan = planById(client.planId);
    const security = client.security;
    const badIp = security.ipAllowlist.split('\n').filter(Boolean).find(line => !IP_OR_CIDR.test(line));
    const owners = client.admins.filter(admin => admin.role === 'Client owner' && admin.status !== 'Disabled');
    const emails = client.admins.map(admin => admin.email.toLowerCase());
    const checks: [boolean, TabId, string, string][] = [
      [!client.name, 'profile', 'client-name', 'Enter the client name.'],
      [!client.legalName, 'profile', 'client-legal-name', 'Enter the registered legal name.'],
      [!CODE.test(client.code), 'profile', 'client-code', 'Enter a client code of 2–16 capital letters, digits or hyphens.'],
      [others.some(item => item.code === client.code), 'profile', 'client-code', 'Another client already uses this code.'],
      [!SUBDOMAIN.test(client.subdomain), 'profile', 'client-subdomain', 'Enter a workspace address of 3–30 lowercase letters, digits or hyphens.'],
      [others.some(item => item.subdomain === client.subdomain), 'profile', 'client-subdomain', 'Another client already uses this workspace address.'],
      [!!client.gstin && !GSTIN.test(client.gstin), 'profile', 'client-gstin', 'Enter a 15-character GSTIN, for example 29ABCDE1234F1Z5.'],
      [!client.billingContact, 'profile', 'client-billing-contact', 'Enter the billing contact.'],
      [!EMAIL.test(client.billingEmail), 'profile', 'client-billing-email', 'Enter a valid billing email address.'],
      [!plan, 'subscription', 'client-plan', 'Choose a plan.'],
      [!Number.isInteger(client.seats) || client.seats < (plan?.minimumSeats ?? 1), 'subscription', 'client-seats', `Licensed seats must be a whole number of at least ${plan?.minimumSeats ?? 1} on the ${plan?.name ?? 'chosen'} plan.`],
      [!client.startDate, 'subscription', 'client-start', 'Enter the subscription start date.'],
      [client.status === 'Trial' && (!client.trialEndsOn || client.trialEndsOn < client.startDate), 'subscription', 'client-trial-end', 'Enter a trial end date on or after the start date.'],
      [!client.renewalDate || client.renewalDate < client.startDate, 'subscription', 'client-renewal', 'Enter a renewal date on or after the start date.'],
      [!client.companies.length, 'companies', 'new-company-name', 'Add at least one company.'],
      [client.companies.length > (plan?.maximumCompanies ?? 1), 'companies', 'new-company-name', `The ${plan?.name} plan allows up to ${plan?.maximumCompanies} companies. Remove a company or change the plan.`],
      [client.companies.some(company => !company.name), 'companies', 'new-company-name', 'Every company needs a name.'],
      [!owners.length, 'admins', 'new-admin-name', 'Add a client owner (active or invited). They manage this client’s users and billing.'],
      [new Set(emails).size !== emails.length, 'admins', 'new-admin-email', 'Each administrator needs a different email address.'],
      [security.isolation === 'Dedicated database' && client.planId !== 'enterprise', 'security', 'client-isolation', 'A dedicated database is available on the Enterprise plan only.'],
      [!Number.isInteger(security.retentionDays) || security.retentionDays < 7 || security.retentionDays > 3650, 'security', 'client-retention', 'Keep backups for 7 to 3,650 days.'],
      [!Number.isInteger(security.sessionTimeout) || security.sessionTimeout < 5 || security.sessionTimeout > 720, 'security', 'client-session', 'Set a session timeout of 5 to 720 minutes.'],
      [!!badIp, 'security', 'client-ip', `“${badIp}” isn’t a valid IPv4 address or CIDR range, for example 203.0.113.0/24.`],
      [security.apiAccess && (!Number.isInteger(security.apiRateLimit) || security.apiRateLimit < 60 || security.apiRateLimit > 100000), 'security', 'client-rate', 'Set an API limit of 60 to 100,000 requests a minute.'],
    ];
    const failed = checks.find(([bad]) => bad);
    return failed ? { tab: failed[1], field: failed[2], message: failed[3] } : undefined;
  }

  /** Human-readable activity entries for what changed. */
  private changes(before: Client | undefined, after: Client): string[] {
    if (!before) return [`Subscription started: ${planById(after.planId)?.name} plan, ${after.seats} seats, ${after.status === 'Trial' ? `trial until ${formatDate(after.trialEndsOn)}` : after.billingCycle.toLowerCase() + ' billing'}.`];
    const out: string[] = [];
    const label = (key: string) => platformModules.find(module => module.key === key)?.label ?? key;
    if (before.planId !== after.planId) out.push(`Plan changed from ${planById(before.planId)?.name} to ${planById(after.planId)?.name}.`);
    if (before.seats !== after.seats) out.push(`Licensed seats changed from ${before.seats} to ${after.seats}.`);
    if (before.billingCycle !== after.billingCycle) out.push(`Billing cycle changed from ${before.billingCycle} to ${after.billingCycle}.`);
    if (before.renewalDate !== after.renewalDate || before.trialEndsOn !== after.trialEndsOn || before.startDate !== after.startDate || before.autoRenew !== after.autoRenew || before.paymentMethod !== after.paymentMethod) out.push('Subscription dates or payment terms updated.');
    const added = after.modules.filter(key => !before.modules.includes(key));
    const removed = before.modules.filter(key => !after.modules.includes(key));
    if (added.length) out.push(`Modules switched on: ${added.map(label).join(', ')}.`);
    if (removed.length) out.push(`Modules switched off: ${removed.map(label).join(', ')}.`);
    after.companies.filter(company => !before.companies.some(item => item.id === company.id)).forEach(company => out.push(`Company added: ${company.name}.`));
    before.companies.filter(company => !after.companies.some(item => item.id === company.id)).forEach(company => out.push(`Company removed: ${company.name}.`));
    after.admins.filter(admin => !before.admins.some(item => item.id === admin.id)).forEach(admin => out.push(`Administrator invited: ${admin.name} (${admin.role}).`));
    before.admins.filter(admin => !after.admins.some(item => item.id === admin.id)).forEach(admin => out.push(`Administrator removed: ${admin.name}.`));
    after.admins.forEach(admin => {
      const old = before.admins.find(item => item.id === admin.id);
      if (old && (old.role !== admin.role || old.status !== admin.status)) out.push(`Administrator ${admin.name} is now ${admin.role}, ${admin.status.toLowerCase()}.`);
      if (old && (old.companyIds ?? []).join() !== (admin.companyIds ?? []).join()) out.push(`Administrator ${admin.name} can now open ${this.accessLabel(after, admin)}.`);
    });
    if (JSON.stringify(before.security) !== JSON.stringify(after.security)) out.push('Security and data settings updated.');
    const profileKeys: (keyof Client)[] = ['name', 'legalName', 'code', 'subdomain', 'industry', 'size', 'country', 'timeZone', 'gstin', 'address', 'billingContact', 'billingEmail', 'billingPhone', 'accountManager', 'notes'];
    if (profileKeys.some(key => before[key] !== after[key])) out.push('Client profile updated.');
    return out;
  }

  // ---- Status changes ----
  protected openStatus(action: StatusAction): void {
    if (this.dirty()) {
      this.error.set('Save or cancel your changes before changing the client’s status.');
      return;
    }
    this.pending.set(action);
    this.reason.set('');
    this.reasonError.set(false);
    this.statusDialog()?.nativeElement.showModal();
  }

  protected confirmStatus(): void {
    const client = this.saved();
    const action = this.pending();
    const copy = this.pendingCopy();
    if (!client || !action || !copy) return;
    const reason = this.reason().trim();
    if (copy.reason && !reason) {
      this.reasonError.set(true);
      this.focus('#status-reason');
      return;
    }
    const plan = planById(client.planId)?.name;
    let ok = false;
    if (action === 'extend') {
      const end = addDays(client.trialEndsOn || today(), 14);
      ok = !!this.tenants.save({ ...client, trialEndsOn: end, renewalDate: end }, [`Trial extended to ${formatDate(end)}.`]);
    } else if (action === 'convert') {
      const terms = billingCycles.find(item => item.cycle === client.billingCycle) ?? billingCycles[0];
      const start = today();
      ok = !!this.tenants.save({ ...client, status: 'Active', statusReason: '', startDate: start, trialEndsOn: '', renewalDate: addMonths(start, terms.months) },
        [`Trial converted to Active on the ${plan} plan (${client.billingCycle.toLowerCase()} billing, ${client.seats} seats).`]);
    } else {
      const status: ClientStatus = action === 'suspend' ? 'Suspended' : action === 'cancel' ? 'Cancelled' : 'Active';
      const message = action === 'suspend' ? `Suspended: ${reason}` : action === 'cancel' ? `Subscription cancelled: ${reason}. Data retained until ${formatDate(addDays(today(), 90))}.` : `Reactivated from ${client.status.toLowerCase()}.`;
      ok = this.tenants.setStatus(client.id, status, action === 'reactivate' ? '' : reason, message);
    }
    this.statusDialog()?.nativeElement.close();
    if (!ok) {
      this.error.set('This browser could not save the change. Allow local storage and try again.');
      return;
    }
    this.feedback.set(`${client.name}: ${copy.done}.`);
  }

  /** Platform support access: switch this app into the client's workspace. Logged on the client. */
  protected openWorkspace(): void {
    const client = this.saved();
    if (!client || client.status === 'Cancelled') return;
    if (!this.workspace.openClient(client.id)) return;
    this.tenants.log(client.id, 'Support access: the platform administrator opened the client’s workspace.');
    void this.router.navigateByUrl('/overview');
  }

  // ---- Toolbar handlers ----
  protected moveTo(index: number): void {
    const client = this.clients()[index];
    if (client) void this.router.navigate(['/superadmin/clients', client.id], { queryParams: { tab: this.tab() === 'profile' ? null : this.tab() } });
  }

  protected openClient(id: string): void {
    void this.router.navigate(['/superadmin/clients', id]);
  }

  protected exportExcel(): void {
    const client = this.saved();
    if (!client) return;
    const plan = planById(client.planId);
    downloadCsv(`client-${fileSlug(client.name)}`, [
      ['Section', 'Field', 'Value'],
      ...this.summary(client).flatMap(section => section.rows.map(row => [section.title, ...row])),
      ...client.companies.map(company => ['Companies', company.name, `${company.code} · ${this.employeesIn(company.id)} employees`]),
      ...client.admins.map(admin => ['Administrators', admin.name, `${admin.email} · ${admin.role} · ${admin.status} · ${this.accessLabel(client, admin)}`]),
      ['Modules', 'Enabled', client.modules.map(key => platformModules.find(module => module.key === key)?.label ?? key).join(', ')],
      ['Plan', 'Price per seat', plan?.pricePerSeat ?? ''],
    ]);
  }

  protected print(): void {
    const client = this.saved();
    if (!client) return;
    printDocument(client.name, `${client.code} · ${client.status} · ${planById(client.planId)?.name} plan`, [
      ...this.summary(client),
      { title: 'Companies', columns: ['Company', 'Code', 'Employees', 'Created'], rows: client.companies.map(company => [company.name, company.code, this.employeesIn(company.id), formatDate(company.createdOn)]) },
      { title: 'Administrators', columns: ['Name', 'Email', 'Role', 'Company access', 'Status'], rows: client.admins.map(admin => [admin.name, admin.email, admin.role, this.accessLabel(client, admin), admin.status]) },
      { title: 'Modules', rows: platformModules.filter(module => client.modules.includes(module.key)).map(module => [module.label, module.release]) },
    ]);
  }

  private summary(client: Client): { title: string; rows: [string, string | number | boolean][] }[] {
    const plan = planById(client.planId);
    return [
      { title: 'Profile', rows: [['Client name', client.name], ['Legal name', client.legalName], ['Client code', client.code], ['Workspace', `${client.subdomain}.${brand.domain}`], ['Industry', client.industry], ['Size', client.size], ['GSTIN', client.gstin], ['Billing contact', client.billingContact], ['Billing email', client.billingEmail], ['Billing phone', client.billingPhone]] },
      { title: 'Subscription', rows: [['Status', client.status], ['Plan', plan?.name ?? client.planId], ['Billing cycle', client.billingCycle], ['Licensed seats', client.seats], ['Seats used', this.people.seatsUsed(client.companies.map(company => company.id))], ['Start date', formatDate(client.startDate)], ['Trial ends', formatDate(client.trialEndsOn)], ['Renewal date', formatDate(client.renewalDate)], ['Auto-renew', client.autoRenew], ['Invoice amount', rupees.format(invoiceAmount(client.planId, client.seats, client.billingCycle))]] },
      { title: 'Security & data', rows: [['Data isolation', client.security.isolation], ['Data region', client.security.region], ['Backups', `${client.security.backupFrequency}, kept ${client.security.retentionDays} days`], ['MFA required', client.security.mfaRequired], ['Single sign-on', client.security.sso], ['Session timeout', `${client.security.sessionTimeout} minutes`], ['Mobile app', client.security.mobileApp], ['API access', client.security.apiAccess]] },
    ];
  }

  protected when(at: string): string {
    const date = new Date(at);
    return Number.isNaN(date.getTime()) ? at : date.toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  }

  private focus(selector: string): void {
    afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>(selector)?.focus(), { injector: this.injector });
  }
}
