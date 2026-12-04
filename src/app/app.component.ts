import { ChangeDetectionStrategy, Component, ElementRef, HostListener, Injector, afterNextRender, computed, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { IconComponent } from './shared/icon.component';
import { BrandLogoComponent } from './shared/brand-logo.component';
import { Company, WorkspaceService } from './shared/workspace.service';
import { mastersDestination, navigation, platformDestination, searchDestinations, settingsDestination } from './navigation';
import { moduleForRoute, planById } from './platform/platform-catalog';
import { daysUntil } from './platform/tenant.store';
import { formatDate } from './employees/master/employee-fields';
import { ControlDirective, DialogDirective, IconButtonDirective } from './shared/ui/ui-primitives';
import { SearchFieldComponent } from './shared/ui/ui-fields';

type Popover = 'company' | 'notifications' | 'profile';

const acmeNotifications = [
  { id: 'payroll', icon: 'wallet', tone: 'brand', title: 'November payroll was prepared for review', detail: 'Nov 30 · 10:42 AM', path: '/payroll', query: { record: 'PR-2026-11' } },
  { id: 'leave', icon: 'calendar', tone: 'success', title: 'New leave requests were submitted', detail: 'Nov 30 · 9:28 AM', path: '/leave', query: { status: 'Pending' } },
  { id: 'attendance', icon: 'clock', tone: 'warning', title: 'An attendance exception was flagged', detail: 'Nov 30 · 8:55 AM', path: '/attendance', query: { status: 'Missing punch' } },
] as const;

@Component({
  selector: 'app-root',
  imports: [BrandLogoComponent, IconComponent, RouterLink, RouterLinkActive, RouterOutlet, ControlDirective, DialogDirective, IconButtonDirective, SearchFieldComponent],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppComponent {
  private readonly router = inject(Router);
  private readonly workspace = inject(WorkspaceService);
  private readonly injector = inject(Injector);
  private readonly navigationEnd = this.router.events.pipe(filter((event) => event instanceof NavigationEnd));
  private readonly currentPath = toSignal(this.navigationEnd.pipe(map((event) => event.urlAfterRedirects.split(/[?#]/)[0])), { initialValue: this.router.url });
  private readonly searchDialog = viewChild.required<ElementRef<HTMLDialogElement>>('searchDialog');
  private readonly searchInput = viewChild.required<ElementRef<HTMLInputElement>>('searchInput');
  private readonly helpDialog = viewChild.required<ElementRef<HTMLDialogElement>>('helpDialog');
  private readonly mobileTrigger = viewChild.required<ElementRef<HTMLButtonElement>>('mobileTrigger');
  private readonly sidebarClose = viewChild.required<ElementRef<HTMLButtonElement>>('sidebarClose');
  private readonly mainContent = viewChild.required<ElementRef<HTMLElement>>('mainContent');
  private readonly readNotifications = signal(new Set<string>());

  protected readonly settings = settingsDestination;
  protected readonly masters = mastersDestination;
  protected readonly platform = platformDestination;
  protected readonly companies = this.workspace.companies;
  protected readonly company = this.workspace.company;
  protected readonly client = this.workspace.client;
  protected readonly planName = computed(() => planById(this.client().planId)?.name ?? '');
  /** Only the modules in the client's subscription appear in the menu and search. */
  protected readonly navigation = computed(() => navigation
    .map(group => ({ ...group, items: group.items.filter(item => this.workspace.entitled(moduleForRoute(item.path)?.key)) }))
    .filter(group => group.items.length));
  protected readonly platformActive = computed(() => this.currentPath().startsWith('/platform'));
  /** Subscription notice for the open client (hidden on the platform screens themselves). */
  protected readonly clientNotice = computed(() => {
    if (this.platformActive()) return null;
    const client = this.client();
    if (client.status === 'Suspended') return { tone: 'warning', icon: 'lock', text: `${client.name} is suspended (${client.statusReason || 'no reason recorded'}). Its users can’t sign in; you’re viewing it with platform support access.` };
    if (client.status === 'Cancelled') return { tone: 'danger', icon: 'lock', text: `${client.name}’s subscription is cancelled. Data is kept for 90 days for export; you’re viewing it with platform support access.` };
    const days = daysUntil(client.trialEndsOn);
    if (client.status === 'Trial' && days <= 14) return { tone: 'warning', icon: 'calendar', text: days < 0 ? `${client.name}’s trial ended on ${formatDate(client.trialEndsOn)}.` : `${client.name}’s trial ends ${days === 0 ? 'today' : `in ${days} ${days === 1 ? 'day' : 'days'}`} (${formatDate(client.trialEndsOn)}).` };
    return null;
  });
  protected readonly popover = signal<Popover | null>(null);
  protected readonly sidebarOpen = signal(false);
  protected readonly searchQuery = signal('');
  protected readonly scopeAnnouncement = signal('');

  protected readonly notifications = computed(() => this.company().id === 'acme' ? acmeNotifications : []);
  protected readonly unreadCount = computed(() => this.notifications().filter((notification) => !this.readNotifications().has(notification.id)).length);
  protected readonly pageDestination = computed(() => searchDestinations.find((page) => page.path === this.currentPath())
    ?? searchDestinations.find((page) => this.currentPath().startsWith(`${page.path}/`)));
  protected readonly settingsActive = computed(() => ['/settings', '/integrations', '/audit'].includes(this.currentPath()));
  protected readonly searchResults = computed(() => {
    const words = this.searchQuery().toLowerCase().trim().split(/\s+/).filter(Boolean);
    const available = searchDestinations.filter((item) => this.workspace.entitled(moduleForRoute(item.path)?.key));
    if (!words.length) return available.slice(0, 6);
    return available.filter((item) => {
      const text = `${item.label} ${item.keywords ?? ''}`.toLowerCase();
      return words.every((word) => text.includes(word));
    });
  });

  constructor() {
    this.navigationEnd.pipe(takeUntilDestroyed()).subscribe(() => {
      this.sidebarOpen.set(false);
      this.popover.set(null);
      this.searchDialog()?.nativeElement.close();
      this.helpDialog()?.nativeElement.close();
    });
  }

  protected togglePopover(target: Popover): void {
    this.popover.update((current) => current === target ? null : target);
  }

  protected switchCompany(company: Company): void {
    if (this.company().id !== company.id) {
      this.workspace.select(company);
      this.scopeAnnouncement.set(`Switched to ${company.name}.`);
      const destination = this.pageDestination();
      const path = destination?.path === '/employees/new' ? '/employees' : destination?.path ?? '/overview';
      void this.router.navigateByUrl(path, { replaceUrl: true });
    }
    this.popover.set(null);
  }

  protected isRead(id: string): boolean {
    return this.readNotifications().has(id);
  }

  protected markRead(id: string): void {
    this.readNotifications.update((current) => new Set([...current, id]));
    this.popover.set(null);
  }

  protected markAllRead(): void {
    this.readNotifications.set(new Set(this.notifications().map((notification) => notification.id)));
  }

  protected openSearch(): void {
    this.popover.set(null);
    this.searchQuery.set('');
    const dialog = this.searchDialog().nativeElement;
    if (!dialog.open) dialog.showModal();
    this.searchInput().nativeElement.focus();
  }

  protected openHelp(): void {
    this.popover.set(null);
    this.sidebarOpen.set(false);
    this.helpDialog().nativeElement.showModal();
  }

  protected goToFirstResult(event: SubmitEvent): void {
    event.preventDefault();
    const first = this.searchResults()[0];
    if (!first) return;
    this.searchDialog().nativeElement.close();
    void this.router.navigateByUrl(first.path);
  }

  protected closeSidebar(): void {
    this.sidebarOpen.set(false);
    this.popover.set(null);
    afterNextRender(() => this.mobileTrigger().nativeElement.focus(), { injector: this.injector });
  }

  protected openSidebar(): void {
    this.sidebarOpen.set(true);
    afterNextRender(() => {
      if (this.sidebarOpen()) this.sidebarClose().nativeElement.focus();
    }, { injector: this.injector });
  }

  protected closeSidebarForNavigation(): void {
    if (!this.sidebarOpen()) return;
    this.sidebarOpen.set(false);
    afterNextRender(() => this.mainContent().nativeElement.focus({ preventScroll: true }), { injector: this.injector });
  }

  protected skipToMain(event: MouseEvent): void {
    event.preventDefault();
    this.mainContent().nativeElement.focus();
  }

  @HostListener('window:resize')
  protected closeMobileNavigationOnDesktop(): void {
    if (window.matchMedia('(min-width: 851px)').matches) this.sidebarOpen.set(false);
  }

  @HostListener('document:keydown', ['$event'])
  protected handleShortcut(event: KeyboardEvent): void {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k' && !this.helpDialog().nativeElement.open) {
      event.preventDefault();
      this.openSearch();
    }
    if (event.key === 'Escape' && !this.searchDialog().nativeElement.open && !this.helpDialog().nativeElement.open) {
      if (this.popover()) {
        const trigger = document.querySelector<HTMLButtonElement>(`[data-shell-popover="${this.popover()}"] button`);
        this.popover.set(null);
        trigger?.focus();
      } else if (this.sidebarOpen()) {
        this.closeSidebar();
      }
    }
  }

  @HostListener('document:click', ['$event'])
  protected closeOutsidePopover(event: MouseEvent): void {
    const target = event.target;
    if (target instanceof Element && !target.closest('[data-shell-popover]')) this.popover.set(null);
  }
}
