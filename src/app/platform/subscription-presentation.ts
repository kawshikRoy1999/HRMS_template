import { formatDate } from '../core/date-format';
import { daysUntil, type CompanySubscription } from './tenant.store';

type SubscriptionTerms = Pick<CompanySubscription, 'status' | 'trialEndsOn' | 'renewalDate'>;

/** Days left before a trial ends or a subscription renews, as a short phrase. */
export function dueLabel(subscription: SubscriptionTerms): { date: string; detail: string; urgent: boolean } {
  const date = subscription.status === 'Trial' ? subscription.trialEndsOn : subscription.renewalDate;
  const days = daysUntil(date);
  if (!date || Number.isNaN(days) || subscription.status === 'Cancelled') return { date: date ? formatDate(date) : '—', detail: '', urgent: false };
  const what = subscription.status === 'Trial' ? 'Trial ends' : 'Renews';
  const detail = days < 0 ? `${subscription.status === 'Trial' ? 'Trial ended' : 'Renewal overdue'} ${-days} d ago` : days === 0 ? `${what} today` : `${what} in ${days} d`;
  return { date: formatDate(date), detail, urgent: days <= 14 };
}
