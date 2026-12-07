import {
  afterNextRender, Component, DestroyRef, ElementRef, inject, Injector, signal, viewChild,
} from '@angular/core';
import { PublicMenu } from './public-menu';
import { DINING_AVAILABILITY } from './dining-api';

@Component({
  selector: 'restaurant-root',
  imports: [PublicMenu],
  template: `
    <main>
      <h1>Restaurant dining</h1>
      <section class="surface" aria-label="Connection">
        <p #status role="status" tabindex="-1">{{ connectionMessage() }}</p>
        @if (unavailable()) {
          <button #retry type="button" [attr.aria-disabled]="checking() || null" (click)="checkConnection(retry)">
            Try again
          </button>
        }
      </section>
      <restaurant-menu-browser />
    </main>
  `,
})
export class DiningHome {
  private readonly isDiningAvailable = inject(DINING_AVAILABILITY);
  private readonly injector = inject(Injector);
  private readonly status = viewChild<ElementRef<HTMLParagraphElement>>('status');
  private readonly controller = new AbortController();
  protected readonly connectionMessage = signal('Checking connection…');
  protected readonly unavailable = signal(false);
  protected readonly checking = signal(false);

  constructor() {
    inject(DestroyRef).onDestroy(() => this.controller.abort());
    void this.checkConnection();
  }

  protected async checkConnection(button?: HTMLButtonElement): Promise<void> {
    if (this.checking()) {
      return;
    }

    const document = button?.ownerDocument;
    const restoreFocus = document?.activeElement === button;
    this.checking.set(true);
    this.connectionMessage.set('Checking connection…');

    let available = false;
    try {
      available = await this.isDiningAvailable(this.controller.signal);
    } catch {
      // A failed request and an unavailable service use the same recovery action.
    }

    if (!this.controller.signal.aborted) {
      this.unavailable.set(!available);
      this.checking.set(false);
      this.connectionMessage.set(available ? 'Connected' : 'Connection unavailable');
      if (available && restoreFocus && document) {
        afterNextRender(() => {
          if (document.activeElement === document.body || document.activeElement === button) {
            this.status()?.nativeElement.focus();
          }
        }, { injector: this.injector });
      }
    }
  }
}
