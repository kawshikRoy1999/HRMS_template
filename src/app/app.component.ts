import { TooltipDirective } from './shared/ui/ui-tooltip';
import { AlertComponent } from './shared/ui/ui-alert';
import { ChangeDetectionStrategy, Component, ElementRef, HostListener, Injector, afterNextRender, computed, inject, signal, viewChild } from '@angular/core';
import { brand } from './shared/brand';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { IconComponent } from './shared/icon.component';
import { BrandLogoComponent } from './shared/brand-logo.component';
import { Company, WorkspaceService } from './shared/workspace.service';
import { mastersDestination, navigation, platformNavigation, platformSearchDestinations, searchDestinations, settingsDestination } from './navigation';
import { moduleForRoute, planById } from './platform/platform-catalog';
import { TenantStore, daysUntil, initialsOf } from './platform/tenant.store';
import { AuthService, SessionKind } from './auth/auth.service';
import { formatDate } from './core/date-format';
import { ThemeService } from './core/theme.service';
import { ButtonDirective, ControlDirective, DialogDirective } from './shared/ui/ui-primitives';
import { SearchFieldComponent } from './shared/ui/ui-fields';
import { designSystemPath } from './core/app-paths';

type Popover = 'company' | 'notifications' | 'profile';

const acmeNotifications = [
  { id: 'payroll', icon: 'wallet', tone: 'warning', title: 'November payroll was prepared for review', detail: 'Nov 30 · 10:42 AM', path: '/payroll', query: { record: 'PR-2026-11' } },
  { id: 'leave', icon: 'calendar', tone: 'warning', title: 'New leave requests were submitted', detail: 'Nov 30 · 9:28 AM', path: '/leave', query: { status: 'Pending' } },
  { id: 'attendance', icon: 'clock', tone: 'warning', title: 'An attendance exception was flagged', detail: 'Nov 30 · 8:55 AM', path: '/attendance', query: { status: 'Missing punch' } },
] as const;

@Component({
  selector: 'app-root',
  host: { '[class.navigation-collapsed]': 'navigationCollapsed()' },
  imports: [TooltipDirective, AlertComponent, BrandLogoComponent, IconComponent, RouterLink, RouterLinkActive, RouterOutlet, ButtonDirective, ControlDirective, DialogDirective, SearchFieldComponent],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppComponent {
  private readonly router = inject(Router);
  private readonly workspace = inject(WorkspaceService);
  private readonly tenants = inject(TenantStore);
  private readonly auth = inject(AuthService);
  private readonly injector = inject(Injector);
  protected readonly theme = inject(ThemeService);
  private readonly navigationEnd = this.router.events.pipe(filter((event) => event instanceof NavigationEnd));
  private readonly currentPath = toSignal(this.navigationEnd.pipe(map((event) => event.urlAfterRedirects.split(/[?#]/)[0])), { initialValue: '' });
  private readonly searchDialog = viewChild<ElementRef<HTMLDialogElement>>('searchDialog');
  private readonly searchInput = viewChild<ElementRef<HTMLInputElement>>('searchInput');
  private readonly helpDialog = viewChild<ElementRef<HTMLDialogElement>>('helpDialog');
  private readonly mobileTrigger = viewChild<ElementRef<HTMLButtonElement>>('mobileTrigger');
  private readonly sidebarClose = viewChild<ElementRef<HTMLButtonElement>>('sidebarClose');
  private readonly mainContent = viewChild<ElementRef<HTMLElement>>('mainContent');
  private readonly readNotifications = signal(new Set<string>());

  protected readonly brand = brand;
  protected readonly settings = settingsDestination;
  protected readonly masters = mastersDestination;
  protected readonly companies = this.workspace.companies;
  protected readonly company = this.workspace.company;
  protected readonly client = this.workspace.client;
  protected readonly planName = computed(() => planById(this.client().planId)?.name ?? '');
  /** The super admin console (/superadmin) has its own menu and never shows a client's company menu. */
  protected readonly consoleMode = computed(() => this.currentPath() === designSystemPath || this.currentPath() === '/superadmin' || this.currentPath().startsWith('/superadmin/'));
  /** Sign-in pages render on their own, without the sidebar and top bar. */
  protected readonly bareLayout = computed(() => ['', '/login', '/superadmin/login'].includes(this.currentPath()));
  /** The signed-in person shown in the top bar: the super admin in the console or during support access. */
  protected readonly user = computed(() => {
    const session = this.consoleMode() || this.workspace.supportAccess() ? this.auth.adminSession() : this.auth.clientSession();
    const name = session?.name ?? 'Signed out';
    const role = this.workspace.supportAccess() && !this.consoleMode() ? 'Super admin · support access' : session?.role ?? '';
    return { name, role, email: session?.email ?? '', initials: initialsOf(name) };
  });
  protected readonly supportAccess = this.workspace.supportAccess;
  protected readonly isPlatformOwner = this.auth.isPlatformOwner;
  private readonly platformPages = computed(() => platformSearchDestinations.filter(page => this.isPlatformOwner() || !page.ownerOnly));
  /** Client workspace menu: only the modules in the client's subscription. */
  protected readonly navigation = computed(() => (this.consoleMode() ? platformNavigation : navigation)
    .map(group => ({ ...group, items: group.items.filter(item => this.consoleMode() ? this.isPlatformOwner() || !item.ownerOnly : this.workspace.entitled(moduleForRoute(item.path)?.key)) }))
    .filter(group => group.items.length));
  /** Subscription notice shown inside the client's workspace. */
  protected readonly clientNotice = computed(() => {
    if (this.consoleMode()) return null;
    const client = this.client();
    if (client.status === 'Suspended') return { tone: 'danger' as const, icon: 'lock', text: `${client.name}’s subscription is suspended. Its users can’t sign in until it is reactivated.` };
    if (client.status === 'Cancelled') return { tone: 'danger' as const, icon: 'lock', text: `${client.name}’s subscription is cancelled. Data is kept for 90 days for export.` };
    const days = daysUntil(client.trialEndsOn);
    if (client.status === 'Trial' && days <= 14) return { tone: 'warning' as const, icon: 'calendar', text: `${days < 0 ? `Your trial ended on ${formatDate(client.trialEndsOn)}` : `Your trial ends ${days === 0 ? 'today' : `in ${days} ${days === 1 ? 'day' : 'days'}`} (${formatDate(client.trialEndsOn)})`}. Contact your ${brand.name} account manager to subscribe.` };
    return null;
  });
  protected readonly popover = signal<Popover | null>(null);
  protected readonly sidebarOpen = signal(false);
  protected readonly navigationCollapsed = signal(false);
  protected readonly searchQuery = signal('');
  protected readonly scopeAnnouncement = signal('');

  protected readonly notifications = computed(() =>
    this.company().id === 'acme'
      ? acmeNotifications.filter(notification => this.workspace.entitled(moduleForRoute(notification.path)?.key))
      : [],
  );
  protected readonly unreadCount = computed(() => this.notifications().filter((notification) => !this.readNotifications().has(notification.id)).length);
  protected readonly pageDestination = computed(() => {
    const pages = this.consoleMode() ? this.platformPages() : searchDestinations;
    const match = pages.find(page => page.path === this.currentPath()) ?? [...pages].reverse().find(page => this.currentPath().startsWith(`${page.path}/`));
    if (match) return match;
    if (!this.consoleMode() && this.currentPath().startsWith('/not-included')) {
      return { label: 'Not in subscription', path: '/overview', icon: 'lock' };
    }
    return undefined;
  });
  protected readonly settingsActive = computed(() => ['/settings', '/integrations', '/audit'].includes(this.currentPath()));
  protected readonly searchResults = computed(() => {
    const words = this.searchQuery().toLowerCase().trim().split(/\s+/).filter(Boolean);
    const available = this.consoleMode() ? this.platformPages() : searchDestinations.filter((item) => this.workspace.entitled(moduleForRoute(item.path)?.key));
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

  protected consoleActive(path: string): boolean {
    const current = this.currentPath();
    return current === path || (path === '/superadmin' && current.startsWith('/superadmin/companies/'))
      || (path === '/superadmin/clients' && current.startsWith('/superadmin/clients/'));
  }

  protected signOut(kind: SessionKind): void {
    this.popover.set(null);
    this.auth.signOut(kind);
    void this.router.navigate([kind === 'superadmin' ? '/superadmin/login' : '/login'], { queryParams: { reason: 'signed-out' }, replaceUrl: true });
  }

  protected endSupport(): void {
    const companyId = this.company().id;
    const clientId = this.workspace.endSupport();
    if (!clientId) return;
    this.tenants.log(clientId, 'Support access ended.', this.auth.adminSession()?.name);
    void this.router.navigate(['/superadmin/companies', companyId]);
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
    if (!this.unreadCount()) return;
    this.readNotifications.set(new Set(this.notifications().map((notification) => notification.id)));
  }

  protected openSearch(): void {
    this.popover.set(null);
    this.searchQuery.set('');
    const dialog = this.searchDialog()?.nativeElement;
    if (dialog && !dialog.open) dialog.showModal();
    this.searchInput()?.nativeElement.focus();
  }

  protected openHelp(): void {
    this.popover.set(null);
    this.sidebarOpen.set(false);
    this.helpDialog()?.nativeElement.showModal();
  }

  protected goToFirstResult(event: SubmitEvent): void {
    event.preventDefault();
    const first = this.searchResults()[0];
    if (!first) return;
    this.searchDialog()?.nativeElement.close();
    void this.router.navigateByUrl(first.path);
  }

  protected closeSidebar(): void {
    this.sidebarOpen.set(false);
    this.popover.set(null);
    afterNextRender(() => this.mobileTrigger()?.nativeElement.focus(), { injector: this.injector });
  }

  protected toggleDesktopNavigation(): void {
    this.popover.set(null);
    this.navigationCollapsed.update(collapsed => !collapsed);
  }

  protected openSidebar(): void {
    this.sidebarOpen.set(true);
    afterNextRender(() => {
      if (this.sidebarOpen()) this.sidebarClose()?.nativeElement.focus();
    }, { injector: this.injector });
  }

  protected closeSidebarForNavigation(): void {
    if (!this.sidebarOpen()) return;
    this.sidebarOpen.set(false);
    afterNextRender(() => this.mainContent()?.nativeElement.focus({ preventScroll: true }), { injector: this.injector });
  }

  protected skipToMain(event: MouseEvent): void {
    event.preventDefault();
    this.mainContent()?.nativeElement.focus();
  }

  @HostListener('window:resize')
  protected closeMobileNavigationOnDesktop(): void {
    if (window.matchMedia('(width > 850px)').matches) this.sidebarOpen.set(false);
  }

  @HostListener('document:keydown', ['$event'])
  protected handleShortcut(event: KeyboardEvent): void {
    if (this.bareLayout()) return;
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k' && !this.helpDialog()?.nativeElement.open) {
      event.preventDefault();
      this.openSearch();
    }
    if (event.key === 'Escape' && !this.searchDialog()?.nativeElement.open && !this.helpDialog()?.nativeElement.open) {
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
