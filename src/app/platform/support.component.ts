import { AlertComponent } from '../shared/ui/ui-alert';
import { DataTableComponent } from '../shared/ui/ui-data-table';
import { afterNextRender, ChangeDetectionStrategy, Component, computed, ElementRef, inject, Injector, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../auth/auth.service';
import { formatDate } from '../core/date-format';
import { IconComponent } from '../shared/icon.component';
import { SelectFieldComponent, SelectOptionsComponent } from '../shared/ui/ui-fields';
import { ButtonDirective, ControlDirective, DialogDirective, PanelDirective, StatusComponent, StatusTone, PageHeaderDirective } from '../shared/ui/ui-primitives';
import { recordStatusTone } from '../shared/ui/status-tone';
import { TabsComponent, UiTab } from '../shared/ui/ui-tabs';
import { Announcement, SupportStore, SupportTicket, TicketStatus } from './support.store';

@Component({
  selector: 'app-support',
  imports: [AlertComponent, SelectOptionsComponent, PageHeaderDirective, FormsModule, IconComponent, ButtonDirective, ControlDirective, DialogDirective, PanelDirective, StatusComponent, SelectFieldComponent, DataTableComponent, TabsComponent],
  templateUrl: './support.component.html',
  styleUrls: ['./platform.css', './platform-overview.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SupportComponent {
  private readonly store = inject(SupportStore);
  private readonly auth = inject(AuthService);
  private readonly injector = inject(Injector);
  private readonly withdrawDialog = viewChild<ElementRef<HTMLDialogElement>>('withdrawDialog');
  protected readonly pendingWithdraw = signal<Announcement | null>(null);
  protected readonly formatDate = formatDate;
  protected readonly statuses: readonly TicketStatus[] = ['Open', 'In progress', 'Waiting on client', 'Resolved'];
  protected readonly tab = signal<'tickets' | 'announcements'>('tickets');
  protected readonly filter = signal<TicketStatus | 'Unresolved' | ''>('Unresolved');
  protected readonly feedback = signal('');
  protected readonly error = signal('');
  protected readonly draft = signal<{ title: string; body: string; audience: Announcement['audience'] }>({ title: '', body: '', audience: 'All clients' });

  protected readonly tickets = computed(() => {
    const filter = this.filter();
    return this.store.tickets().filter(ticket => !filter || (filter === 'Unresolved' ? ticket.status !== 'Resolved' : ticket.status === filter));
  });
  protected readonly announcements = computed(() => this.store.announcements());
  protected readonly tabs = computed<UiTab[]>(() => [
    { id: 'tickets', label: 'Support tickets', icon: 'circle-help', badge: String(this.store.tickets().filter(ticket => ticket.status !== 'Resolved').length), badgeTone: 'warning' },
    { id: 'announcements', label: 'Announcements', icon: 'mail', badge: String(this.announcements().length) },
  ]);

  protected readonly statusTone = recordStatusTone;

  protected priorityTone(priority: SupportTicket['priority']): StatusTone {
    return priority === 'Urgent' ? 'danger' : priority === 'High' ? 'warning' : 'neutral';
  }

  protected setStatus(ticket: SupportTicket, status: TicketStatus): void {
    const me = this.auth.adminSession()?.name ?? 'Platform staff';
    this.report(this.store.updateTicket(ticket.id, { status, assignee: ticket.assignee || me }), `${ticket.id} is now ${status.toLowerCase()}.`);
  }

  protected publish(): void {
    const draft = this.draft();
    if (!draft.title.trim() || !draft.body.trim()) return this.error.set('Enter a title and a message.');
    this.report(this.store.publish({ title: draft.title.trim(), body: draft.body.trim(), audience: draft.audience, author: this.auth.adminSession()?.name ?? 'Platform staff' }), `Announcement sent to ${draft.audience.toLowerCase()}.`);
    this.draft.set({ title: '', body: '', audience: 'All clients' });
  }

  protected requestWithdraw(item: Announcement): void {
    this.pendingWithdraw.set(item);
    afterNextRender(() => this.withdrawDialog()?.nativeElement.showModal(), { injector: this.injector });
  }

  protected confirmWithdraw(): void {
    const item = this.pendingWithdraw();
    this.withdrawDialog()?.nativeElement.close();
    if (!item) return;
    this.remove(item);
  }

  protected remove(item: Announcement): void {
    this.report(this.store.remove(item.id), `“${item.title}” withdrawn.`);
  }

  private report(ok: boolean, message: string): void {
    this.error.set(ok ? '' : 'This browser could not save the change.');
    this.feedback.set(ok ? message : '');
  }
}
