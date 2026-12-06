import { formatDate } from '../core/date-format';
import type { StatusTone } from '../shared/ui/ui-primitives';
import type { ClientStatus } from './platform-catalog';
import { daysUntil, type Client } from './tenant.store';

export function statusTone(status: ClientStatus): StatusTone {
  return status === 'Active' ? 'success' : status === 'Trial' ? 'brand' : status === 'Suspended' ? 'warning' : 'danger';
}

/** Days left before a trial ends or a subscription renews, as a short phrase. */
export function dueLabel(client: Client): { date: string; detail: string; urgent: boolean } {
  const date = client.status === 'Trial' ? client.trialEndsOn : client.renewalDate;
  const days = daysUntil(date);
  if (!date || Number.isNaN(days) || client.status === 'Cancelled') return { date: date ? formatDate(date) : '—', detail: '', urgent: false };
  const what = client.status === 'Trial' ? 'Trial ends' : 'Renews';
  const detail = days < 0 ? `${client.status === 'Trial' ? 'Trial ended' : 'Renewal overdue'} ${-days} d ago` : days === 0 ? `${what} today` : `${what} in ${days} d`;
  return { date: formatDate(date), detail, urgent: days <= 14 };
}
