import { Injectable, signal } from '@angular/core';
import { readStoredJson, writeStoredJson } from '../core/browser-storage';

export type TicketStatus = 'Open' | 'In progress' | 'Waiting on client' | 'Resolved';
export type TicketPriority = 'Low' | 'Normal' | 'High' | 'Urgent';
export interface SupportTicket { id: string; clientId: string; clientName: string; subject: string; raisedBy: string; priority: TicketPriority; status: TicketStatus; createdAt: string; assignee: string }
export interface Announcement { id: string; title: string; body: string; audience: 'All clients' | 'Trials only' | 'Paying clients'; publishedAt: string; author: string }

const key = 'hr-xpert.platform.v1.support';
const seed = { tickets: [
  { id: 'SUP-1207', clientId: 'acme-group', clientName: 'Acme Group', subject: 'Biometric device not syncing at Mumbai office', raisedBy: 'Priya Nair', priority: 'High', status: 'Open', createdAt: '2026-12-04', assignee: '' },
  { id: 'SUP-1206', clientId: 'meridian-retail', clientName: 'Meridian Retail', subject: 'How do we import employees from Excel?', raisedBy: 'Store HR', priority: 'Normal', status: 'In progress', createdAt: '2026-12-03', assignee: 'Platform administrator' },
  { id: 'SUP-1203', clientId: 'acme-group', clientName: 'Acme Group', subject: 'Add a second company admin for Northstar', raisedBy: 'Ananya Sharma', priority: 'Low', status: 'Resolved', createdAt: '2026-11-29', assignee: 'Platform administrator' },
  { id: 'SUP-1201', clientId: 'harbor-logistics', clientName: 'Harbor Logistics', subject: 'Invoice for Q3 not received', raisedBy: 'Finance team', priority: 'Urgent', status: 'Waiting on client', createdAt: '2026-11-27', assignee: 'Platform administrator' },
] as SupportTicket[], announcements: [
  { id: 'ANN-12', title: 'Mobile check-in with geo-fence is live', body: 'Employees can now check in from the mobile app inside a branch geo-fence. Turn it on in Settings → Login and security.', audience: 'All clients', publishedAt: '2026-11-25', author: 'Platform administrator' },
] as Announcement[] };

function read(): typeof seed {
  const value = readStoredJson(key) as Partial<typeof seed> | null;
  if (Array.isArray(value?.tickets) && Array.isArray(value.announcements)) {
    return { tickets: value.tickets, announcements: value.announcements };
  }
  return structuredClone(seed);
}

/** Support tickets raised by client companies and announcements sent to them. Saved in this browser. */
@Injectable({ providedIn: 'root' })
export class SupportStore {
  private readonly state = signal(read());
  readonly tickets = () => this.state().tickets;
  readonly announcements = () => this.state().announcements;

  updateTicket(id: string, changes: Partial<SupportTicket>): boolean {
    return this.write({ ...this.state(), tickets: this.state().tickets.map(ticket => ticket.id === id ? { ...ticket, ...changes } : ticket) });
  }

  publish(announcement: Omit<Announcement, 'id' | 'publishedAt'>): boolean {
    const next = { id: `ANN-${Date.now().toString(36).toUpperCase()}`, publishedAt: new Date().toISOString().slice(0, 10), ...announcement };
    return this.write({ ...this.state(), announcements: [next, ...this.state().announcements] });
  }

  remove(id: string): boolean {
    return this.write({ ...this.state(), announcements: this.state().announcements.filter(item => item.id !== id) });
  }

  private write(next: typeof seed): boolean {
    if (!writeStoredJson(key, next)) return false;
    this.state.set(next);
    return true;
  }
}
