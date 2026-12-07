import { AlertComponent } from '../shared/ui/ui-alert';
import { designSystemPath } from '../core/app-paths';
import { afterNextRender, ChangeDetectionStrategy, Component, computed, ElementRef, inject, Injector, signal } from '@angular/core';
import { brand } from '../shared/brand';
import { ActivatedRoute, Router } from '@angular/router';
import { BrandLogoComponent } from '../shared/brand-logo.component';
import { IconComponent } from '../shared/icon.component';
import { ButtonDirective, ControlDirective } from '../shared/ui/ui-primitives';
import { ThemeService } from '../core/theme.service';
import { AuthService, SessionKind, accessMessages } from './auth.service';
import { DEMO_CLIENT_EMAIL, DEMO_CLIENT_PASSWORD, DEMO_PLATFORM_OWNER, DEMO_SUPER_ADMIN } from './demo-accounts';

const copy = {
  client: {
    eyebrow: brand.name,
    title: 'Sign in to your workspace',
    lead: `Use the work email your organisation registered with ${brand.name}.`,
    panelTitle: 'People, attendance and leave in one place',
    panelPoints: ['Your organisation’s companies, employees and masters', 'Attendance, leave and self-service in your plan', 'Every change recorded in the audit log'],
    home: '/overview',
  },
  platform: {
    eyebrow: `${brand.name} platform`,
    title: 'Platform Owner sign-in',
    lead: `Manage customer accounts, company subscriptions and platform operations for ${brand.name}.`,
    panelTitle: 'Platform Owner console',
    panelPoints: ['View every customer account and company', 'Monitor independent company subscriptions', 'Manage platform support and governance'],
    home: '/platform/overview',
  },
  superadmin: {
    eyebrow: `${brand.name} customer account`,
    title: 'Superadmin sign-in',
    lead: `Manage the companies belonging to your customer account.`,
    panelTitle: 'Superadmin portal',
    panelPoints: ['Create companies when your account allows it', 'Choose a separate plan and seat count for every company', 'Open and administer your own company workspaces'],
    home: '/superadmin',
  },
} as const;

@Component({
  selector: 'app-login',
  imports: [AlertComponent, BrandLogoComponent, IconComponent, ButtonDirective, ControlDirective],
  templateUrl: './login.component.html',
  styleUrl: './login.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[attr.data-mode]': 'mode' },
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  protected readonly theme = inject(ThemeService);

  protected readonly brand = brand;
  protected readonly mode: SessionKind = this.route.snapshot.data['mode'] === 'platform'
    ? 'platform'
    : this.route.snapshot.data['mode'] === 'superadmin' ? 'superadmin' : 'client';
  protected readonly text = copy[this.mode];
  protected readonly email = signal('');
  protected readonly password = signal('');
  protected readonly reveal = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly errorField = signal<'email' | 'password' | null>(null);
  protected readonly info = signal(this.reasonMessage());
  protected readonly infoTone = signal<'success' | 'warning'>(this.route.snapshot.queryParamMap.get('reason') === 'signed-out' ? 'success' : 'warning');
  protected readonly year = new Date().getFullYear();
  protected readonly canSubmit = computed(() => !this.busy());

  constructor() {
    const clientSession = this.auth.clientSession();
    if (this.mode === 'client' && clientSession) {
      const problem = this.auth.accessProblem(clientSession);
      if (problem) {
        this.auth.signOut('client');
        this.info.set(accessMessages[problem]);
        this.infoTone.set('warning');
        return;
      }
    }
    const session = this.mode === 'platform'
      ? this.auth.platformSession()
      : this.mode === 'superadmin' ? this.auth.superAdminSession() : clientSession;
    if (session) void this.router.navigateByUrl(this.returnUrl(), { replaceUrl: true });
  }

  protected useDemo(): void {
    const account = this.mode === 'client' ? { email: DEMO_CLIENT_EMAIL, password: DEMO_CLIENT_PASSWORD }
      : this.mode === 'platform' ? DEMO_PLATFORM_OWNER : DEMO_SUPER_ADMIN;
    this.email.set(account.email);
    this.password.set(account.password);
    this.error.set('');
    this.errorField.set(null);
  }

  protected forgot(): void {
    this.error.set('');
    this.errorField.set(null);
    this.infoTone.set('warning');
    this.info.set(this.mode === 'platform'
      ? 'Use the Platform Owner demo account or the credentials issued for your platform team.'
      : this.mode === 'superadmin'
        ? 'Use the Superadmin demo account or the credentials issued for your customer account.'
      : 'Use the demo account button or sign in with the email your administrator activated in this browser.');
  }

  protected async submit(event: Event): Promise<void> {
    event.preventDefault();
    if (this.busy()) return;
    const email = this.email().trim();
    this.info.set('');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return this.show('Enter your work email address, for example name@company.com.', 'email');
    if (!this.password()) return this.show('Enter your password.', 'password');
    this.busy.set(true);
    let result;
    try {
      result = this.mode === 'platform'
        ? await this.auth.signInPlatform(email, this.password())
        : this.mode === 'superadmin'
          ? await this.auth.signInSuperAdmin(email, this.password())
          : this.auth.signInClient(email, this.password());
    } catch {
      return this.show('This browser could not verify your sign-in. Reload and try again.', null);
    } finally {
      this.busy.set(false);
    }
    if (!result.ok) {
      this.password.set('');
      return this.show(result.message, result.field ?? null);
    }
    void this.router.navigateByUrl(this.returnUrl(), { replaceUrl: true });
  }

  private show(message: string, field: 'email' | 'password' | null): void {
    this.error.set(message);
    this.errorField.set(field);
    afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>(`#login-${field ?? 'email'}`)?.focus(), { injector: this.injector });
  }

  /** Only same-app paths for this sign-in's area are accepted, so a crafted link can't redirect elsewhere. */
  private returnUrl(): string {
    const target = this.route.snapshot.queryParamMap.get('returnUrl') ?? '';
    const path = target.split(/[?#]/, 1)[0];
    const safe = target.startsWith('/') && !target.startsWith('//') && !target.includes('\\');
    const platform = path === designSystemPath || path === '/platform' || path.startsWith('/platform/');
    const superadmin = path === '/superadmin' || path.startsWith('/superadmin/');
    const inArea = this.mode === 'platform'
      ? platform && path !== '/platform/login'
      : this.mode === 'superadmin'
        ? superadmin && path !== '/superadmin/login'
        : !platform && !superadmin && path !== '/login';
    return safe && inArea ? target : this.text.home;
  }

  private reasonMessage(): string {
    const reason = this.route.snapshot.queryParamMap.get('reason') as keyof typeof accessMessages | null;
    return reason && Object.hasOwn(accessMessages, reason) ? accessMessages[reason] : '';
  }
}
