import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EmployeeStore } from '../employees/employee.store';
import { formatDate } from '../core/date-format';
import { IconComponent } from '../shared/icon.component';
import { ButtonDirective, PanelDirective, PageHeaderDirective } from '../shared/ui/ui-primitives';
import { monthlyRevenue, rupees } from './platform-catalog';
import { SupportStore } from './support.store';
import { TenantStore, daysUntil } from './tenant.store';

const monthLabel = new Intl.DateTimeFormat('en-IN', { month: 'short', timeZone: 'UTC' });

/** Platform owner's landing page: revenue, growth and the clients that need attention. */
@Component({
  selector: 'app-platform-overview',
  imports: [PageHeaderDirective, RouterLink, IconComponent, ButtonDirective, PanelDirective],
  templateUrl: './platform-overview.component.html',
  styleUrls: ['./platform.css', './platform-overview.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PlatformOverviewComponent {
  private readonly tenants = inject(TenantStore);
  private readonly people = inject(EmployeeStore);
  private readonly support = inject(SupportStore);
  protected readonly rupees = rupees;
  protected readonly formatDate = formatDate;

  private readonly clients = computed(() => this.tenants.clients().map(client => ({
    client,
    mrr: client.status === 'Active' ? monthlyRevenue(client.planId, client.seats, client.billingCycle) : 0,
    employees: this.people.seatsUsed(client.companies.map(company => company.id)),
  })));

  protected readonly metrics = computed(() => {
    const rows = this.clients();
    const renewals = rows.filter(row => row.client.status === 'Active' && row.client.renewalDate && daysUntil(row.client.renewalDate) >= 0 && daysUntil(row.client.renewalDate) <= 30);
    return {
      mrr: rows.reduce((sum, row) => sum + row.mrr, 0),
      paying: rows.filter(row => row.client.status === 'Active').length,
      trials: rows.filter(row => row.client.status === 'Trial').length,
      companies: rows.reduce((sum, row) => sum + row.client.companies.length, 0),
      employees: rows.reduce((sum, row) => sum + row.employees, 0),
      renewals: renewals.length,
      renewalValue: renewals.reduce((sum, row) => sum + row.mrr * 12, 0),
      openTickets: this.support.tickets().filter(ticket => ticket.status !== 'Resolved').length,
    };
  });

  /** Revenue by month from each client's start date. A sample shape until billing data is connected. */
  protected readonly trend = computed(() => {
    const now = new Date();
    const months = Array.from({ length: 12 }, (_, index) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11 + index, 1)));
    const values = months.map(month => {
      const key = month.toISOString().slice(0, 7);
      return this.clients().filter(row => row.client.startDate && row.client.startDate.slice(0, 7) <= key && row.client.status !== 'Cancelled')
        .reduce((sum, row) => sum + monthlyRevenue(row.client.planId, row.client.seats, row.client.billingCycle), 0);
    });
    const max = Math.max(1, ...values);
    return months.map((month, index) => ({ label: monthLabel.format(month), value: values[index], height: Math.max(3, Math.round(values[index] / max * 100)), current: index === 11 }));
  });

  protected readonly attention = computed(() => this.clients().flatMap(({ client, employees }) => {
    const items: { id: string; name: string; text: string; tone: 'warning' | 'danger' }[] = [];
    if (client.status === 'Trial' && client.trialEndsOn && daysUntil(client.trialEndsOn) <= 14) items.push({ id: client.id, name: client.name, text: daysUntil(client.trialEndsOn) < 0 ? 'Trial ended' : `Trial ends in ${daysUntil(client.trialEndsOn)} d`, tone: 'warning' });
    if (client.status === 'Suspended') items.push({ id: client.id, name: client.name, text: `Suspended: ${client.statusReason || 'no reason recorded'}`, tone: 'danger' });
    if (employees > client.seats) items.push({ id: client.id, name: client.name, text: `${employees} employees on ${client.seats} seats`, tone: 'danger' });
    return items;
  }));

  protected readonly recent = computed(() => this.tenants.clients()
    .flatMap(client => client.activity.map(entry => ({ ...entry, client: client.name })))
    .sort((a, b) => b.at.localeCompare(a.at)).slice(0, 6));
}
