import { AlertComponent } from '../shared/ui/ui-alert';
import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { EmployeeStore } from '../employees/employee.store';
import { formatDate } from '../core/date-format';
import { IconComponent } from '../shared/icon.component';
import { DatePickerComponent, SelectFieldComponent } from '../shared/ui/ui-fields';
import { DataTableComponent } from '../shared/ui/ui-data-table';
import { ButtonDirective, ControlDirective, PanelDirective, PageHeaderDirective, StatusComponent } from '../shared/ui/ui-primitives';
import { billingCycles, clientStatuses, monthlyRevenue, planById, platformPlans, rupees } from './platform-catalog';
import { Client, ClientCompany, CompanySubscription, TenantStore, TenantSuperAdmin, blankClient, companyCreationLabel, companySubscription, initialsOf } from './tenant.store';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
type CompanyLimit = 'unlimited' | '1' | '5' | '10' | '25';

/** Platform Owner view of one customer account: account policy, account Superadmins and company subscriptions. */
@Component({
  selector: 'app-customer-account',
  imports: [AlertComponent, FormsModule, RouterLink, IconComponent, ButtonDirective, ControlDirective, PanelDirective, PageHeaderDirective, StatusComponent, SelectFieldComponent, DatePickerComponent, DataTableComponent],
  templateUrl: './customer-account.component.html',
  styleUrls: ['./platform.css', './client.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CustomerAccountComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly tenants = inject(TenantStore);
  private readonly people = inject(EmployeeStore);
  private readonly params = toSignal(this.route.paramMap, { requireSync: true });

  protected readonly plans = platformPlans;
  protected readonly cycles = billingCycles;
  protected readonly statuses = clientStatuses;
  protected readonly rupees = rupees;
  protected readonly formatDate = formatDate;
  protected readonly limits: readonly { value: CompanyLimit; label: string }[] = [
    { value: '1', label: '1 company' }, { value: '5', label: '5 companies' }, { value: '10', label: '10 companies' },
    { value: '25', label: '25 companies' }, { value: 'unlimited', label: 'Unlimited companies' },
  ];

  protected readonly isNew = computed(() => this.params().get('id') === 'new');
  protected readonly account = computed(() => this.isNew() ? undefined : this.tenants.client(this.params().get('id')));
  protected readonly draft = linkedSignal<Client>(() => structuredClone(this.account() ?? blankClient()));
  protected readonly firstSuperadmin = signal({ name: '', email: '' });
  protected readonly addSuperadmin = signal({ name: '', email: '' });
  protected readonly subscriptionDraft = signal<{ companyId: string; terms: CompanySubscription } | null>(null);
  protected readonly feedback = signal('');
  protected readonly error = signal('');
  protected readonly creationLabel = computed(() => companyCreationLabel(this.draft()));
  protected readonly accountLimit = computed<CompanyLimit>(() => {
    const value = this.draft().companyPolicy.maxCompanies;
    return value === null ? 'unlimited' : ([1, 5, 10, 25].includes(value) ? String(value) : '25') as CompanyLimit;
  });
  protected readonly subscriptionRows = computed(() => this.draft().companies.map(company => ({
    company,
    used: this.people.seatsUsed([company.id]),
    plan: planById(company.subscription.planId)?.name ?? company.subscription.planId,
    mrr: company.subscription.status === 'Active' ? monthlyRevenue(company.subscription.planId, company.subscription.seats, company.subscription.billingCycle) : 0,
  })));

  protected patch(changes: Partial<Client>): void {
    this.draft.update(account => ({ ...account, ...changes }));
    this.error.set('');
  }

  protected setCompanyCreation(enabled: boolean): void {
    this.patch({ companyPolicy: { ...this.draft().companyPolicy, canCreateCompanies: enabled } });
  }

  protected setCompanyLimit(value: string): void {
    this.patch({ companyPolicy: { ...this.draft().companyPolicy, maxCompanies: value === 'unlimited' ? null : Number(value) } });
  }

  protected saveAccount(event: Event): void {
    event.preventDefault();
    const account = structuredClone(this.draft());
    account.name = account.name.trim();
    account.legalName = account.legalName.trim();
    account.code = account.code.trim().toUpperCase();
    account.billingContact = account.billingContact.trim();
    account.billingEmail = account.billingEmail.trim().toLowerCase();
    if (!account.name || !account.legalName || !/^[A-Z0-9][A-Z0-9-]{1,15}$/.test(account.code)) {
      this.error.set('Enter a customer account name, legal name and a 2–16 character account code.');
      return;
    }
    if (!EMAIL.test(account.billingEmail)) {
      this.error.set('Enter a valid billing contact email.');
      return;
    }
    if (this.isNew()) {
      const first = this.firstSuperadmin();
      if (!first.name.trim() || !EMAIL.test(first.email.trim())) {
        this.error.set('Add the first Superadmin name and valid work email for this customer account.');
        return;
      }
      account.superAdmins = [{
        id: crypto.randomUUID(), name: first.name.trim(), email: first.email.trim().toLowerCase(), status: 'Active', mfaEnrolled: false, lastSignIn: '',
      }];
    }
    const duplicate = this.tenants.clients().find(item => item.id !== account.id && (item.code.toUpperCase() === account.code || item.name.toLowerCase() === account.name.toLowerCase()));
    if (duplicate) {
      this.error.set(`Another customer account already uses ${duplicate.code === account.code ? 'that account code' : 'that name'}.`);
      return;
    }
    const saved = this.tenants.save(account, [this.isNew() ? 'Customer account created.' : 'Customer account profile or company-creation policy updated.'], { actor: 'Platform Owner' });
    if (!saved) {
      this.error.set('This browser could not save the customer account. Allow local storage and try again.');
      return;
    }
    this.error.set('');
    this.feedback.set(this.isNew() ? `${saved.name} was created. Its Superadmin can now sign in at /superadmin/login with the demo Superadmin password.` : 'Customer account saved.');
    if (this.isNew()) void this.router.navigate(['/platform/accounts', saved.id], { replaceUrl: true });
  }

  protected addAccountSuperadmin(): void {
    const account = this.account();
    const person = this.addSuperadmin();
    if (!account || !person.name.trim() || !EMAIL.test(person.email.trim())) {
      this.error.set('Enter a Superadmin name and valid work email.');
      return;
    }
    const email = person.email.trim().toLowerCase();
    if (this.tenants.clients().some(client => client.superAdmins.some(admin => admin.email.toLowerCase() === email))) {
      this.error.set('That email is already assigned to a Superadmin.');
      return;
    }
    const next: TenantSuperAdmin = { id: crypto.randomUUID(), name: person.name.trim(), email, status: 'Active', mfaEnrolled: false, lastSignIn: '' };
    const saved = this.tenants.save({ ...account, superAdmins: [...account.superAdmins, next] }, [`Superadmin added: ${next.name}.`], { actor: 'Platform Owner' });
    if (!saved) return this.error.set('This browser could not add the Superadmin. Try again with local storage available.');
    this.addSuperadmin.set({ name: '', email: '' });
    this.error.set('');
    this.feedback.set(`${next.name} can sign in at /superadmin/login with the Superadmin demo password.`);
  }

  protected toggleSuperadmin(person: TenantSuperAdmin): void {
    const account = this.account();
    if (!account) return;
    const status = person.status === 'Disabled' ? 'Active' as const : 'Disabled' as const;
    const saved = this.tenants.save({ ...account, superAdmins: account.superAdmins.map(item => item.id === person.id ? { ...item, status } : item) }, [`Superadmin ${person.name} ${status === 'Active' ? 'enabled' : 'disabled'}.`], { actor: 'Platform Owner' });
    if (!saved) return this.error.set('This browser could not update the Superadmin.');
    this.feedback.set(`${person.name} is now ${status.toLowerCase()}.`);
  }

  protected editSubscription(company: ClientCompany): void {
    this.subscriptionDraft.set({ companyId: company.id, terms: structuredClone(company.subscription) });
    this.error.set('');
  }

  protected patchSubscription(changes: Partial<CompanySubscription>): void {
    this.subscriptionDraft.update(current => {
      if (!current) return current;
      const terms = { ...current.terms, ...changes };
      if (changes.planId && changes.planId !== current.terms.planId) {
        const plan = planById(changes.planId);
        if (plan) {
          terms.seats = Math.max(terms.seats, plan.minimumSeats);
          terms.modules = companySubscription({ planId: plan.id }).modules;
        }
      }
      return { ...current, terms };
    });
  }

  protected saveSubscription(): void {
    const account = this.account();
    const edit = this.subscriptionDraft();
    if (!account || !edit) return;
    const plan = planById(edit.terms.planId);
    if (!plan || !Number.isInteger(edit.terms.seats) || edit.terms.seats < plan.minimumSeats) {
      this.error.set(`Enter at least ${plan?.minimumSeats ?? 1} seats for the selected plan.`);
      return;
    }
    const company = account.companies.find(item => item.id === edit.companyId);
    if (!company) return;
    const saved = this.tenants.save({ ...account, companies: account.companies.map(item => item.id === company.id ? { ...item, subscription: edit.terms } : item) }, [
      `${company.name} subscription updated: ${plan.name}, ${edit.terms.seats} seats, ${edit.terms.billingCycle.toLowerCase()} billing.`,
    ], { actor: 'Platform Owner' });
    if (!saved) return this.error.set('This browser could not update the company subscription.');
    this.subscriptionDraft.set(null);
    this.error.set('');
    this.feedback.set(`${company.name} subscription saved.`);
  }

  protected planName(id: string): string {
    return planById(id)?.name ?? id;
  }

  protected initials(name: string): string {
    return initialsOf(name);
  }
}
