import { AlertComponent } from '../shared/ui/ui-alert';
import { DataTableComponent } from '../shared/ui/ui-data-table';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { AuthService } from '../auth/auth.service';
import { formatDate } from '../core/date-format';
import { ButtonDirective, ControlDirective, PanelDirective, StatusComponent, PageHeaderDirective } from '../shared/ui/ui-primitives';
import { PlatformAdminStore } from './platform-admin.store';

@Component({
  selector: 'app-super-admins',
  imports: [AlertComponent, PageHeaderDirective, ButtonDirective, ControlDirective, PanelDirective, StatusComponent, DataTableComponent],
  templateUrl: './super-admins.component.html',
  styleUrl: './platform.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SuperAdminsComponent {
  private readonly auth = inject(AuthService);
  protected readonly admins = inject(PlatformAdminStore).admins;
  protected readonly formatDate = formatDate;
  protected readonly creating = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly created = signal<{ email: string; code: string } | null>(null);

  protected start(): void {
    this.created.set(null);
    this.error.set('');
    this.creating.set(true);
  }

  protected async save(event: Event, name: HTMLInputElement, email: HTMLInputElement): Promise<void> {
    event.preventDefault();
    if (this.busy()) return;
    if (!name.value.trim()) {
      this.error.set('Enter the super admin’s name.');
      name.focus();
      return;
    }
    this.busy.set(true);
    this.error.set('');
    try {
      const code = await this.auth.addSuperAdmin(name.value, email.value);
      if (!code) {
        this.error.set('This address already has a platform account.');
        email.focus();
        return;
      }
      this.created.set({ email: email.value.trim().toLowerCase(), code });
      this.creating.set(false);
    } catch {
      this.error.set('This browser could not save the account. Try again with browser storage available.');
    } finally {
      this.busy.set(false);
    }
  }
}
