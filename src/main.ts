import { Injectable, inject } from '@angular/core';
import { brand } from './app/shared/brand';
import { Title, bootstrapApplication } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy, provideRouter, withInMemoryScrolling } from '@angular/router';
import { AppComponent } from './app/app.component';
import { routes } from './app/app.routes';
import { applyBrowserTheme } from './app/shared/browser-theme';

@Injectable()
class WorkspaceTitleStrategy extends TitleStrategy {
  private readonly browserTitle = inject(Title);

  override updateTitle(snapshot: RouterStateSnapshot): void {
    const title = this.buildTitle(snapshot);
    this.browserTitle.setTitle(title ? `${title} | ${brand.name}` : brand.name);
  }
}

bootstrapApplication(AppComponent, {
  providers: [
    provideRouter(routes, withInMemoryScrolling({ scrollPositionRestoration: 'enabled', anchorScrolling: 'enabled' })),
    { provide: TitleStrategy, useClass: WorkspaceTitleStrategy },
  ],
}).then(() => applyBrowserTheme()).catch((error: unknown) => console.error(error));
