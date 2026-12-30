import { dateTime } from '../saas/admin-time';
import { Component, DestroyRef, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import type { components } from '../../../shared/saas-api.generated';
import { failureMessage, rupees } from '../../../shared/saas/saas-ui';
import { read, saas } from '../saas/saas-api';

type Schema = components['schemas'];
export type RecordKind = 'tenants' | 'plans' | 'subscriptions' | 'payments';
type RecordItem = Schema['AdminTenant'] | Schema['Plan'] | Schema['Subscription'] | Schema['AdminPayment'];
export interface RecordSelection { resource: RecordKind; record: RecordItem; }
interface Row { record: RecordItem; cells: string[]; }
const titles: Record<RecordKind, string> = { tenants: 'Restaurants', plans: 'Commercial plans', subscriptions: 'Subscriptions', payments: 'Subscription payments' };
const columns: Record<RecordKind, readonly string[]> = {
  tenants: ['Restaurant', 'Subscription status', 'Created', 'Restaurant ID'],
  plans: ['Plan', 'Tier', 'Billing cycle', 'Price per branch', 'Trial', 'Availability'],
  subscriptions: ['Subscription ID', 'Restaurant ID', 'Status', 'Branches', 'Price', 'Starts', 'Ends'],
  payments: ['Reference', 'Restaurant ID', 'Status', 'Amount', 'Recorded', 'Subscription ID'],
};
@Component({ selector: 'restaurant-admin-records', templateUrl: './record-list.html' })
export class AdminRecordList {
  readonly resource = input.required<RecordKind>();
  readonly tenantId = input('');
  readonly selected = output<RecordSelection>();
  protected readonly title = computed(() => titles[this.resource()]);
  protected readonly columns = computed(() => columns[this.resource()]);
  protected readonly rows = signal<Row[]>([]);
  protected readonly total = signal(0);
  protected readonly page = signal(1);
  protected readonly pageSize = signal(5);
  protected readonly search = signal('');
  protected readonly status = signal('');
  protected readonly sort = signal('name');
  protected readonly direction = signal<'asc' | 'desc'>('asc');
  protected readonly loading = signal(false);
  protected readonly exporting = signal(false);
  protected readonly error = signal('');
  protected readonly notice = signal('');
  protected readonly pageCount = computed(() => Math.max(1, Math.ceil(this.total() / this.pageSize())));
  private request?: AbortController;
  private readonly popState = () => { this.restoreQuery(); void this.load(); };
  constructor() {
    const destroy = inject(DestroyRef);
    window.addEventListener('popstate', this.popState);
    destroy.onDestroy(() => { this.request?.abort(); window.removeEventListener('popstate', this.popState); });
    effect(() => { this.resource(); this.tenantId(); untracked(() => { this.restoreQuery(); void this.load(); }); });
  }
  private restoreQuery(): void {
    const params = new URLSearchParams(location.search), prefix = this.resource();
    this.search.set(params.get(prefix + 'Search') ?? ''); this.status.set(params.get(prefix + 'Status') ?? '');
    this.sort.set(params.get(prefix + 'Sort') ?? 'name'); this.direction.set(params.get(prefix + 'Direction') === 'desc' ? 'desc' : 'asc');
    this.page.set(Math.max(1, Number(params.get(prefix + 'Page')) || 1));
    const size = Number(params.get(prefix + 'Size'));
    this.pageSize.set([5, 10, 25, 50].includes(size) ? size : 5);
  }
  protected change(search: string, status: string, sort: string, direction: string, size: string): void {
    this.search.set(search.trim()); this.status.set(status.trim()); this.sort.set(sort);
    this.direction.set(direction === 'desc' ? 'desc' : 'asc'); this.pageSize.set(Number(size)); this.page.set(1);
    this.persist(); void this.load();
  }
  protected move(page: number): void { this.page.set(page); this.persist(); void this.load(); }
  private persist(): void {
    const url = new URL(location.href), prefix = this.resource();
    for (const [key, value] of Object.entries({ Search: this.search(), Status: this.status(), Sort: this.sort(), Direction: this.direction(), Page: this.page(), Size: this.pageSize() })) url.searchParams.set(prefix + key, String(value));
    history.pushState(null, '', url);
  }
  private query() {
    return { search: this.search() || undefined, status: this.status() || undefined, sort: this.sort(), direction: this.direction(), page: this.page(), pageSize: this.pageSize(), tenantId: (this.resource() === 'subscriptions' || this.resource() === 'payments') ? this.tenantId() || undefined : undefined };
  }
  private shape(items: RecordItem[]): Row[] {
    switch (this.resource()) {
      case 'tenants': return (items as Schema['AdminTenant'][]).map(record => ({ record, cells: [record.name, record.subscriptionStatus ?? 'Unavailable', dateTime(record.createdAt), record.id] }));
      case 'plans': return (items as Schema['Plan'][]).map(record => ({ record, cells: [record.name, record.tier, record.billingCycle, rupees(record.priceMinor), `${record.trialDays} days`, record.active ? 'Available' : 'Inactive'] }));
      case 'subscriptions': return (items as Schema['Subscription'][]).map(record => ({ record, cells: [record.id, record.tenantId, record.status, String(record.branchCount), rupees(record.priceMinor), dateTime(record.startsAt), dateTime(record.endsAt)] }));
      case 'payments': return (items as Schema['AdminPayment'][]).map(record => ({ record, cells: [record.reference, record.tenantId, record.status, rupees(record.amountMinor), dateTime(record.recordedAt), record.subscriptionId] }));
    }
  }
  private sortFor<const T extends string>(allowed: readonly T[]): T { return allowed.find(value => value === this.sort()) ?? allowed[0]!; }
  private fetch(all: boolean, signal?: AbortSignal): Promise<{items: RecordItem[]; total: number}> {
    const { sort: _sort, ...query } = this.query();
    switch (this.resource()) {
      case 'tenants': return read(saas.GET(all ? '/api/v1/saas/admin/tenants/export' : '/api/v1/saas/admin/tenants/page', { signal, params: { query: { ...query, sort: this.sortFor(['name', 'status', 'createdAt']) } } }));
      case 'plans': return read(saas.GET(all ? '/api/v1/saas/admin/plans/export' : '/api/v1/saas/admin/plans/page', { signal, params: { query: { ...query, sort: this.sortFor(['name', 'status', 'priceMinor']) } } }));
      case 'subscriptions': return read(saas.GET(all ? '/api/v1/saas/admin/subscriptions/export' : '/api/v1/saas/admin/subscriptions/page', { signal, params: { query: { ...query, sort: this.sortFor(['name', 'status', 'priceMinor', 'endsAt']) } } }));
      case 'payments': return read(saas.GET(all ? '/api/v1/saas/admin/payments/export' : '/api/v1/saas/admin/payments/page', { signal, params: { query: { ...query, sort: this.sortFor(['name', 'status', 'amountMinor', 'recordedAt']) } } }));
    }
  }
  protected async load(): Promise<void> {
    this.request?.abort(); const request = this.request = new AbortController();
    this.loading.set(true); this.error.set(''); this.rows.set([]);
    try {
      const result = await this.fetch(false, request.signal);
      if (!request.signal.aborted) { this.rows.set(this.shape(result.items)); this.total.set(result.total); }
    } catch (error) { if (!request.signal.aborted) { this.total.set(0); this.error.set(failureMessage(error)); } }
    finally { if (!request.signal.aborted) this.loading.set(false); }
  }
  protected async print(): Promise<void> {
    this.exporting.set(true); this.notice.set(''); this.error.set('');
    try {
      const result = await this.fetch(true);
      const frame = document.createElement('iframe'); frame.className = 'ga-print-frame'; frame.setAttribute('aria-hidden', 'true'); frame.title = `${this.title()} export`;
      document.body.append(frame);
      const doc = frame.contentDocument!; doc.body.className = 'ga-print-document'; doc.title = this.title(); doc.documentElement.lang = 'en';
      const heading = doc.createElement('h1'); heading.textContent = this.title();
      const description = doc.createElement('p'); description.textContent = `${result.total} authorized matching records. Search: ${this.search() || 'all'}; status: ${this.status() || 'all'}.`;
      const table = doc.createElement('table'), head = doc.createElement('thead'), header = doc.createElement('tr');
      for (const label of this.columns()) { const cell = doc.createElement('th'); cell.scope = 'col'; cell.textContent = label; header.append(cell); }
      head.append(header); table.append(head); const body = doc.createElement('tbody');
      for (const row of this.shape(result.items)) { const tr = doc.createElement('tr'); for (const value of row.cells) { const td = doc.createElement('td'); td.textContent = value; tr.append(td); } body.append(tr); }
      table.append(body); doc.body.replaceChildren(heading, description, table);
      const styles = [...document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')].map(link => new Promise<void>(resolve => { const copy = doc.createElement('link'); copy.rel = 'stylesheet'; copy.href = link.href; copy.onload = () => resolve(); copy.onerror = () => resolve(); doc.head.append(copy); }));
      await Promise.all(styles); await doc.fonts.ready;
      frame.contentWindow!.addEventListener('afterprint', () => frame.remove(), { once: true });
      frame.contentWindow!.print(); this.notice.set('Print preview contains all matching records. Choose Save as PDF in your browser.');
    } catch (error) { this.error.set(failureMessage(error)); }
    finally { this.exporting.set(false); }
  }
}
