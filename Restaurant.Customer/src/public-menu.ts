import { Component, DestroyRef, inject, signal } from '@angular/core';
import { MenuCatalog } from './menu-catalog';
import { PUBLIC_MENU } from './dining-api';
import type { components } from '../../shared/menu-api.generated';

@Component({
  selector: 'restaurant-menu-browser',
  imports: [MenuCatalog],
  template: `
    <section class="surface" aria-labelledby="browse-menu-title">
      <h2 id="browse-menu-title">Browse a branch menu</h2>
      <form (submit)="browse($event)">
        <p><label for="public-tenant">Restaurant ID</label>
          <input id="public-tenant" name="tenantId" required [value]="tenantId"></p>
        <p><label for="public-branch">Branch ID</label>
          <input id="public-branch" name="branchId" required [value]="branchId"></p>
        <button type="submit" [disabled]="loading()">View menu</button>
      </form>
      @if (loading()) { <p role="status">Loading menu…</p> }
      @if (error()) { <p role="alert">{{ error() }}</p> }
      @if (catalog(); as current) { <restaurant-public-menu [catalog]="current" /> }
    </section>
  `,
})
export class PublicMenu {
  private readonly read = inject(PUBLIC_MENU);
  private controller?: AbortController;
  readonly tenantId = new URLSearchParams(location.search).get('tenantId') ?? '';
  readonly branchId = new URLSearchParams(location.search).get('branchId') ?? '';
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  protected readonly catalog = signal<components['schemas']['ResolvedMenuCatalog'] | undefined>(undefined);

  constructor() {
    inject(DestroyRef).onDestroy(() => this.controller?.abort());
    if (this.tenantId && this.branchId) void this.load(this.tenantId, this.branchId);
  }

  protected browse(event: SubmitEvent): void {
    event.preventDefault();
    const values = new FormData(event.currentTarget as HTMLFormElement);
    const tenantId = String(values.get('tenantId') ?? '').trim();
    const branchId = String(values.get('branchId') ?? '').trim();
    if (tenantId && branchId) void this.load(tenantId, branchId);
  }

  private async load(tenantId: string, branchId: string): Promise<void> {
    this.controller?.abort();
    const controller = this.controller = new AbortController();
    this.loading.set(true);
    this.catalog.set(undefined);
    this.error.set('');
    try {
      const result = await this.read(tenantId, branchId, controller.signal);
      if (!controller.signal.aborted) this.catalog.set(result);
    } catch {
      if (!controller.signal.aborted) this.error.set('Menu unavailable. Check the restaurant and branch IDs and try again.');
    } finally {
      if (!controller.signal.aborted) this.loading.set(false);
    }
  }
}
