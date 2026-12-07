import { TooltipDirective } from '../shared/ui/ui-tooltip';
import { AlertComponent } from '../shared/ui/ui-alert';
import { FormsModule } from '@angular/forms';
import { ChangeDetectionStrategy, Component, TemplateRef, computed, inject, signal, viewChild } from '@angular/core';
import { brand } from '../shared/brand';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { EmployeeStore } from '../employees/employee.store';
import { IconComponent } from '../shared/icon.component';
import { downloadCsv } from '../shared/record-output';
import { ButtonDirective, ControlDirective, PanelDirective, StatusComponent, PageHeaderDirective } from '../shared/ui/ui-primitives';
import { SearchFieldComponent, SelectFieldComponent, SelectOptionsComponent } from '../shared/ui/ui-fields';
import { DataTableColumn, DataTableComponent } from '../shared/ui/ui-data-table';
import { TabsComponent, UiTab } from '../shared/ui/ui-tabs';
import { clientStatuses, moduleReleases, monthlyRevenue, planById, platformModules, platformPlans, rupees } from './platform-catalog';
import { dueLabel } from './subscription-presentation';
import { Client, ClientActivity, ClientCompany, CompanySubscription, TenantStore, initialsOf } from './tenant.store';

type Section = 'clients' | 'plans' | 'activity';
type ActivityRow = ClientActivity & { client: Client };
type SubscriptionRow = { account: Client; company: ClientCompany; subscription: CompanySubscription; used: number; plan: string; mrr: number; due: ReturnType<typeof dueLabel>; overSeats: boolean };

@Component({
  selector: 'app-platform',
  imports: [TooltipDirective, AlertComponent, PageHeaderDirective, FormsModule, SelectOptionsComponent, RouterLink, IconComponent, ButtonDirective, ControlDirective, PanelDirective, StatusComponent, SearchFieldComponent, SelectFieldComponent, DataTableComponent, TabsComponent],
  templateUrl: './platform.component.html',
  styleUrl: './platform.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PlatformComponent {
  private readonly router = inject(Router);
  private readonly tenants = inject(TenantStore);
  private readonly people = inject(EmployeeStore);
  private readonly params = toSignal(inject(ActivatedRoute).paramMap, { requireSync: true });

  protected readonly feedback = this.router.currentNavigation()?.extras.state?.['platformFeedback'] as string | undefined;
  protected readonly section = computed<Section>(() => {
    const value = this.params().get('section');
    return value === 'plans' || value === 'activity' ? value : 'clients';
  });
  protected readonly unknownSection = computed(() => !!this.params().get('section') && !['clients', 'plans', 'activity'].includes(this.params().get('section')!));
  protected readonly tabs: UiTab[] = [
    { id: 'clients', label: 'Company subscriptions', icon: 'building' },
    { id: 'plans', label: 'Plans & modules', icon: 'layers' },
    { id: 'activity', label: 'Platform activity', icon: 'activity' },
  ];

  protected readonly brand = brand;
  protected readonly statuses = clientStatuses;
  protected readonly plans = platformPlans;
  protected readonly search = signal('');
  protected readonly statusFilter = signal('');
  protected readonly planFilter = signal('');

  /** The platform list is intentionally company-level: each row is one independently billed subscription. */
  protected readonly rows = computed<SubscriptionRow[]>(() => this.tenants.companies().map(({ client: account, company }) => {
    const subscription = company.subscription;
    const used = this.people.seatsUsed([company.id]);
    return {
      account, company, subscription, used,
      plan: planById(subscription.planId)?.name ?? subscription.planId,
      mrr: subscription.status === 'Active' ? monthlyRevenue(subscription.planId, subscription.seats, subscription.billingCycle) : 0,
      due: dueLabel(subscription),
      overSeats: used > subscription.seats,
    };
  }));
  protected readonly filtered = computed(() => {
    const words = this.search().toLowerCase().trim().split(/\s+/).filter(Boolean);
    return this.rows().filter(row => (!this.statusFilter() || row.subscription.status === this.statusFilter())
      && (!this.planFilter() || row.subscription.planId === this.planFilter())
      && words.every(word => `${row.account.name} ${row.account.code} ${row.company.name} ${row.company.code} ${row.account.billingContact} ${row.account.legalName}`.toLowerCase().includes(word)));
  });
  protected readonly metrics = computed(() => {
    const rows = this.rows();
    const live = rows.filter(row => row.subscription.status === 'Active' || row.subscription.status === 'Trial');
    return {
      active: rows.filter(row => row.subscription.status === 'Active').length,
      trials: rows.filter(row => row.subscription.status === 'Trial').length,
      seatsUsed: live.reduce((total, row) => total + row.used, 0),
      seatsLicensed: live.reduce((total, row) => total + row.subscription.seats, 0),
      mrr: rows.reduce((total, row) => total + row.mrr, 0),
      attention: rows.filter(row => row.subscription.status === 'Suspended' || row.overSeats || (row.subscription.status === 'Trial' && row.due.urgent)).length,
    };
  });

  protected readonly releases = moduleReleases.map(release => ({ release, modules: platformModules.filter(module => module.release === release) }));
  protected readonly planCompanies = computed(() => new Map(this.plans.map(plan => [plan.id, this.rows().filter(row => row.subscription.planId === plan.id && row.subscription.status !== 'Cancelled').length])));

  protected readonly activity = computed(() => this.tenants.clients()
    .flatMap(client => client.activity.map(entry => ({ ...entry, client })))
    .sort((first, second) => second.at.localeCompare(first.at)));
  private readonly activityClient = viewChild<TemplateRef<{ $implicit: ActivityRow }>>('activityClient');
  private readonly activityDate = viewChild<TemplateRef<{ $implicit: ActivityRow }>>('activityDate');
  protected readonly activityKey = (row: ActivityRow) => `${row.client.id}:${row.id}`;
  protected readonly activityColumns = computed<readonly DataTableColumn<ActivityRow>[]>(() => [
    { key: 'when', label: 'When', cell: this.activityDate() },
    { key: 'client', label: 'Client', cell: this.activityClient() },
    { key: 'event', label: 'Event', value: row => row.text },
    { key: 'actor', label: 'By', value: row => row.actor },
  ]);

  protected readonly rupees = rupees;

  protected includes(planId: string, key: string): boolean {
    return !!planById(planId)?.modules.some(module => module === key);
  }

  protected selectSection(id: string): void {
    void this.router.navigate(['/platform', id]);
  }

  protected readonly subscriptionCount = computed(() => this.rows().length);
  protected readonly initials = initialsOf;

  protected seatPercent(used: number, seats: number): number {
    return seats ? Math.min(100, Math.round(used / seats * 100)) : 0;
  }

  protected clearFilters(): void {
    this.search.set('');
    this.statusFilter.set('');
    this.planFilter.set('');
  }

  protected when(at: string): string {
    const date = new Date(at);
    return Number.isNaN(date.getTime()) ? at : date.toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  }

  protected exportClients(): void {
    downloadCsv('platform-clients', [
      ['Customer account', 'Company', 'Company code', 'Status', 'Plan', 'Billing cycle', 'Licensed seats', 'Seats used', 'Trial ends / renews', 'MRR (INR)', 'Billing contact', 'Billing email'],
      ...this.filtered().map(row => [row.account.name, row.company.name, row.company.code, row.subscription.status, row.plan, row.subscription.billingCycle,
        row.subscription.seats, row.used, row.due.date, row.mrr, row.account.billingContact, row.account.billingEmail]),
    ]);
  }
}
