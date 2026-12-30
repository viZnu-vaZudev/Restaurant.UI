import { Component, DestroyRef, inject, input, signal } from '@angular/core';
import type { components } from '../../../shared/saas-api.generated';
import { failureMessage, rupees, SaasRequestError } from '../../../shared/saas/saas-ui';
import { read, saas } from '../saas/saas-api';

@Component({ selector: 'restaurant-admin-revenue', templateUrl: './revenue.html' })
export class AdminRevenue {
  readonly reportMode = input(false);
  protected readonly data = signal<components['schemas']['RevenueReport'] | undefined>(undefined);
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  protected readonly downloading = signal(false);
  protected readonly money = rupees;
  protected readonly from = signal(new URLSearchParams(location.search).get('revenueFrom') ?? '');
  protected readonly to = signal(new URLSearchParams(location.search).get('revenueTo') ?? '');
  private request?: AbortController;
  constructor() {
    const restore = () => { const query = new URLSearchParams(location.search); this.from.set(query.get('revenueFrom') ?? ''); this.to.set(query.get('revenueTo') ?? ''); void this.load(); };
    window.addEventListener('popstate', restore);
    inject(DestroyRef).onDestroy(() => { this.request?.abort(); window.removeEventListener('popstate', restore); }); void this.load();
  }
  protected inputDate(value: string): string { const date = new Date(value); return value && Number.isFinite(date.valueOf()) ? new Date(date.valueOf() + 330 * 60_000).toISOString().slice(0, 16) : ''; }
  protected filter(from: string, to: string): void {
    this.from.set(from ? new Date(from + '+05:30').toISOString() : ''); this.to.set(to ? new Date(to + '+05:30').toISOString() : '');
    const url = new URL(location.href); url.searchParams.set('revenueFrom', this.from()); url.searchParams.set('revenueTo', this.to()); history.pushState(null, '', url); void this.load();
  }
  private query() { return { from: this.from() || undefined, to: this.to() || undefined }; }
  protected async load(): Promise<void> {
    if ([this.from(), this.to()].some(value => value && !Number.isFinite(new Date(value).valueOf()))) { this.error.set('Enter valid Asia/Kolkata dates or clear the period filters.'); this.data.set(undefined); return; }
    if (this.from() && this.to() && this.from() >= this.to()) { this.error.set('The end must follow the start.'); this.data.set(undefined); return; }
    this.request?.abort(); const request = this.request = new AbortController(); this.loading.set(true); this.error.set(''); this.data.set(undefined);
    try { const result = await read(saas.GET('/api/v1/saas/admin/reports/revenue', { signal: request.signal, params: { query: this.query() } })); if (!request.signal.aborted) this.data.set(result); }
    catch (error) { if (!request.signal.aborted) this.error.set(failureMessage(error)); }
    finally { if (!request.signal.aborted) this.loading.set(false); }
  }
  protected async download(format: 'pdf' | 'csv'): Promise<void> {
    this.downloading.set(true); this.error.set('');
    try {
      const { data, response } = await saas.GET('/api/v1/saas/admin/reports/revenue/export', { params: { query: { ...this.query(), format } }, parseAs: 'blob' });
      if (!response.ok || !data) throw new SaasRequestError(response.status);
      const url = URL.createObjectURL(data); const link = document.createElement('a'); link.href = url; link.download = `easymenu-verified-revenue.${format}`; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) { this.error.set(failureMessage(error)); }
    finally { this.downloading.set(false); }
  }
}
