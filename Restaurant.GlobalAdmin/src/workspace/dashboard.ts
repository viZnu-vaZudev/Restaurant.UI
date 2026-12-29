import { Component, DestroyRef, computed, effect, inject, input, output, signal } from '@angular/core';
import type { components } from '../../../shared/saas-api.generated';
import { failureMessage, rupees } from '../../../shared/saas/saas-ui';
import { read, saas } from '../saas/saas-api';

type Schema = components['schemas'];
@Component({ selector: 'restaurant-admin-dashboard', templateUrl: './dashboard.html' })
export class AdminDashboard {
  readonly displayName = input('Global Admin');
  readonly mayReadTenants = input(false);
  readonly mayReadAudit = input(false);
  readonly navigate = output<{ page: 'tenants' | 'audit' | 'subscriptions'; status?: string }>();
  readonly mayReadPayments = input(false);
  protected readonly data = signal<Schema['AdminDashboard'] | undefined>(undefined);
  protected readonly events = signal<Schema['AuditEvent'][]>([]);
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  protected readonly secondaryError = signal('');
  protected readonly money = rupees;
  protected readonly activityLabel = (action: string) => action.replaceAll('.', ' ').replaceAll('_', ' ');

  protected readonly date = (value: string) => new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(value));
  protected readonly month = (value: string) => new Intl.DateTimeFormat('en-IN', { month: 'short', timeZone: 'UTC' }).format(new Date(value.slice(0, 7) + '-01T00:00:00Z'));
  protected readonly period = computed(() => {
    const months = this.data()?.monthlyRevenue ?? [];
    const first = months.at(0), last = months.at(-1);
    return first && last ? this.month(first.month) + ' – ' + this.month(last.month) + ' ' + last.month.slice(0, 4) + ' · UTC' : 'Reporting period unavailable';
  });
  protected readonly statuses = computed(() => (this.data()?.subscriptionStatuses ?? []).filter(item => item.count > 0));
  protected readonly statusTotal = computed(() => this.statuses().reduce((total, item) => total + item.count, 0));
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
    this.data.set(undefined); this.events.set([]);
    try {
      const result = await read(saas.GET('/api/v1/saas/admin/dashboard', { signal }));
      if (signal.aborted) return;
      this.data.set(result);
      const results = await Promise.allSettled([

        audit ? read(saas.GET('/api/v1/saas/admin/audit', { signal })).then(result => { if (!signal.aborted) this.events.set(result.items.slice(0, 4)); }) : Promise.resolve(),
      ]);
      if (!signal.aborted && results.some(result => result.status === 'rejected')) this.secondaryError.set('Some recent records could not be loaded. Retry to refresh them.');
    } catch (error) { if (!signal.aborted) this.error.set(failureMessage(error)); }
    finally { if (!signal.aborted) this.loading.set(false); }
  }
}
