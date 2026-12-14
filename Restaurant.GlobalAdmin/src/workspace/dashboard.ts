import { Component, DestroyRef, computed, effect, inject, input, output, signal } from '@angular/core';
import type { components } from '../../../shared/saas-api.generated';
import { failureMessage, rupees, dateTime } from '../../../shared/saas/saas-ui';
import { read, saas } from '../saas/saas-api';

type Schema = components['schemas'];
@Component({ selector: 'restaurant-admin-dashboard', templateUrl: './dashboard.html' })
export class AdminDashboard {
  readonly displayName = input('Global Admin');
  readonly mayReadTenants = input(false);
  readonly mayReadAudit = input(false);
  readonly navigate = output<'tenants' | 'audit'>();
  protected readonly data = signal<Schema['AdminDashboard'] | undefined>(undefined);
  protected readonly tenants = signal<Schema['AdminTenant'][]>([]);
  protected readonly events = signal<Schema['AuditEvent'][]>([]);
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  protected readonly secondaryError = signal('');
  protected readonly money = rupees;
  protected readonly date = dateTime;
  private request?: AbortController;
  protected readonly points = computed(() => {
    const values = this.data()?.monthlyRevenue ?? [];
    const maximum = Math.max(1, ...values.map(value => value.verifiedRevenueMinor));
    return values.map((value, index) => ({ ...value, x: 24 + index * 520 / Math.max(1, values.length - 1), y: 184 - value.verifiedRevenueMinor / maximum * 148 }));
  });
  protected readonly line = computed(() => this.points().map(point => `${point.x},${point.y}`).join(' '));
  protected readonly chartDescription = computed(() => this.points().map(point => `${point.month}: ${rupees(point.verifiedRevenueMinor)}`).join('; '));
  constructor() {
    inject(DestroyRef).onDestroy(() => this.request?.abort());
    effect(() => { void this.load(this.mayReadTenants(), this.mayReadAudit()); });
  }
  protected async load(tenants = this.mayReadTenants(), audit = this.mayReadAudit()): Promise<void> {
    this.request?.abort();
    const request = this.request = new AbortController();
    const signal = request.signal;
    this.loading.set(true); this.error.set(''); this.secondaryError.set('');
    this.data.set(undefined); this.tenants.set([]); this.events.set([]);
    try {
      const result = await read(saas.GET('/api/v1/saas/admin/dashboard', { signal }));
      if (signal.aborted) return;
      this.data.set(result);
      const results = await Promise.allSettled([
        tenants ? read(saas.GET('/api/v1/saas/admin/tenants/page', { signal, params: { query: { page: 1, pageSize: 3, sort: 'createdAt', direction: 'desc' } } })).then(result => { if (!signal.aborted) this.tenants.set(result.items); }) : Promise.resolve(),
        audit ? read(saas.GET('/api/v1/saas/admin/audit', { signal })).then(result => { if (!signal.aborted) this.events.set(result.items.slice(0, 4)); }) : Promise.resolve(),
      ]);
      if (!signal.aborted && results.some(result => result.status === 'rejected')) this.secondaryError.set('Some recent records could not be loaded. Retry to refresh them.');
    } catch (error) { if (!signal.aborted) this.error.set(failureMessage(error)); }
    finally { if (!signal.aborted) this.loading.set(false); }
  }
}
