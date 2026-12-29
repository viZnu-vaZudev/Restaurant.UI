import {
  afterNextRender, Component, DestroyRef, ElementRef, inject, Injector, signal, viewChild,
} from '@angular/core';
import { IdentitySession, type SessionState } from '../../shared/identity-session';
import { IDENTITY_API } from './identity-api';
import { AdminWorkspace } from './saas/admin-workspace';

@Component({
  selector: 'restaurant-root',
  imports: [AdminWorkspace],
  templateUrl: './admin-home.html',
})
export class IdentityHome {
  protected readonly heading = 'Global administration';
  protected readonly accountType = 'platform administrator';
  protected get loginUrl(): string { return '/api/v1/session/login?app=globalAdmin&returnUrl=' + encodeURIComponent(location.pathname + location.search + location.hash); }
  protected readonly dark = signal(false);
  protected toggleTheme(): void { const dark = !this.dark(); this.dark.set(dark); document.documentElement.dataset['theme'] = dark ? 'dark' : 'light'; this.themeCookie(dark); try { localStorage.setItem('easymenu-admin-theme', dark ? 'dark' : 'light'); } catch { /* Theme remains usable without browser storage. */ } }
  private themeCookie(dark: boolean): void {
    document.cookie = 'easymenu-admin-theme=' + (dark ? 'dark' : 'light') + '; Path=/; SameSite=Lax; Secure';
  }
  private readonly injector = inject(Injector);
  private readonly signInLink = viewChild<ElementRef<HTMLAnchorElement>>('signInLink');
  protected readonly state = signal<SessionState>({ kind: 'loading' });
  protected readonly session = new IdentitySession('globalAdmin', inject(IDENTITY_API), this.state.set);

  constructor() {
    try { const dark = localStorage.getItem('easymenu-admin-theme') === 'dark'; this.dark.set(dark); document.documentElement.dataset['theme'] = dark ? 'dark' : 'light'; this.themeCookie(dark); } catch { document.documentElement.dataset['theme'] = 'light'; }
    inject(DestroyRef).onDestroy(() => this.session.destroy());
    void this.session.load();
  }

  protected async signOut(button: HTMLButtonElement, restoreAfterDrawer = false): Promise<void> {
    const document = button.ownerDocument;
    const restoreFocus = restoreAfterDrawer || document.activeElement === button;
    await this.session.signOut();

    if (restoreFocus && this.state().kind === 'anonymous') {
      afterNextRender(() => {
        if (document.activeElement === document.body || document.activeElement === button) {
          this.signInLink()?.nativeElement.focus();
        }
      }, { injector: this.injector });
    }
  }
}
