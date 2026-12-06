const workspaceLocale = 'en-IN';
const utc = 'UTC';

export const monthAndYear = new Intl.DateTimeFormat(workspaceLocale, { month: 'long', year: 'numeric', timeZone: utc });
export const paddedDay = new Intl.DateTimeFormat(workspaceLocale, { day: '2-digit', month: 'short', year: 'numeric', timeZone: utc });
const shortDate = new Intl.DateTimeFormat(workspaceLocale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: utc });

export function parseDateOnly(value: string): Date {
  return new Date(`${value}T00:00:00Z`);
}

export function formatDate(value: string): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? shortDate.format(parseDateOnly(value)) : value;
}
