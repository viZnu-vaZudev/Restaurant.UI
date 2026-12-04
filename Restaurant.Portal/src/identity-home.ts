import {
  afterNextRender, Component, DestroyRef, ElementRef, inject, Injector, signal, viewChild,
} from '@angular/core';
import { IdentitySession, type SessionState } from '../../shared/identity-session';
import { IDENTITY_API } from './identity-api';
import { ManagementWorkspace } from './management/management-workspace';
import { StaffInvitation } from './management/staff-invitation';
import { OwnerWorkspace } from './saas/owner-workspace';

@Component({
  selector: 'restaurant-root',
  imports: [OwnerWorkspace, ManagementWorkspace, StaffInvitation],
  templateUrl: './portal-home.html',
})
export class IdentityHome {
  protected readonly heading = 'Menu Management';
  protected readonly accountType = 'restaurant';
  protected readonly loginUrl = '/api/v1/session/login?app=portal';
  private readonly injector = inject(Injector);
  private readonly signInLink = viewChild<ElementRef<HTMLAnchorElement>>('signInLink');
  protected readonly staffOnly = signal(false);
  protected readonly ownerRecordsRevision = signal(0);
  protected readonly incrementRevision = (revision: number) => revision + 1;
  protected readonly state = signal<SessionState>({ kind: 'loading' });
  protected readonly session = new IdentitySession('portal', inject(IDENTITY_API), this.state.set);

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
