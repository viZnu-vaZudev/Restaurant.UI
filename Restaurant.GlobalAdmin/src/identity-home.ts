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
  protected readonly loginUrl = '/api/v1/session/login?app=globalAdmin';
  private readonly injector = inject(Injector);
  private readonly signInLink = viewChild<ElementRef<HTMLAnchorElement>>('signInLink');
  protected readonly state = signal<SessionState>({ kind: 'loading' });
  protected readonly session = new IdentitySession('globalAdmin', inject(IDENTITY_API), this.state.set);

  constructor() {
    inject(DestroyRef).onDestroy(() => this.session.destroy());
    void this.session.load();
  }

  protected async signOut(button: HTMLButtonElement): Promise<void> {
    const document = button.ownerDocument;
    const restoreFocus = document.activeElement === button;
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
