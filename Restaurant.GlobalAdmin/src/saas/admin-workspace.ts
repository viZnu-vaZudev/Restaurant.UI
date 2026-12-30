import { dateTime } from './admin-time';
import { KeyValuePipe } from '@angular/common';
import { Component, DestroyRef, computed, ElementRef, inject, input, output, signal, viewChild } from '@angular/core';
import type { components } from '../../../shared/saas-api.generated';
import { failureMessage, rupees, type SaasTable } from '../../../shared/saas/saas-ui';
import { AccessManagement } from './access-management';
import { SaasActionForm } from './action-form';
import { adminActions } from './admin-actions';
import { adminPages, permissions as p, table, type AdminPage } from './admin-data';
import { SaasDataTable } from './data-table';
import { AdminDashboard } from '../workspace/dashboard';
import { AdminRecordList, type RecordSelection } from '../workspace/record-list';
import { AdminRevenue } from '../workspace/revenue';
import { read, saas, write, type Mutation } from './saas-api';

type Schemas = components['schemas'];

@Component({
  selector: 'restaurant-admin-workspace',
  imports: [KeyValuePipe, SaasActionForm, SaasDataTable, AccessManagement, AdminDashboard, AdminRecordList, AdminRevenue],
  templateUrl: './admin-workspace.html',
})
export class AdminWorkspace {
  readonly signOutRequested = output<HTMLButtonElement>();
  protected drawerSignOut(button: HTMLButtonElement): void {
    this.closeNavigation();
    this.signOutRequested.emit(button);
  }
  private readonly navigation = viewChild<ElementRef<HTMLDialogElement>>('navigation');
  private navigationTrigger?: HTMLElement;
  protected readonly icons: Record<string, string> = { dashboard: '▥', tenants: '▱', plans: '◇', subscriptions: '▣', revenue: '↗', reports: '▥', platform: '⚙', support: '♧', audit: '☷' };
  protected openNavigation(trigger: HTMLElement): void {
    this.navigationTrigger = trigger;
    this.navigation()?.nativeElement.showModal();
    document.body.classList.add('ga-navigation-open');
  }
  protected closeNavigation(): void {
    this.navigation()?.nativeElement.close();
    this.navigationClosed();
  }
  protected navigationClosed(): void {
    document.body.classList.remove('ga-navigation-open');
    this.navigationTrigger?.focus();
  }
  readonly displayName = input('Global Admin');
  private readonly granted = signal<string[]>([]);
  private activeRequest: AbortController | undefined;
  private selection?: RecordSelection;
  protected readonly auditPanel = signal<'history' | 'permissions'>(new URLSearchParams(location.search).get('section') === 'permissions' ? 'permissions' : 'history');
  protected readonly page = signal<AdminPage>((new URLSearchParams(location.search).get('view') ?? 'dashboard') as AdminPage);
  protected readonly permission = p;
  protected readonly mayReadTenants = computed(() => this.may(p.tenantRead));
  protected readonly mayReadAudit = computed(() => this.may(p.auditRead));
  protected readonly selectedPlan = computed(() => this.plans().find(plan => plan.id === this.planId()));
  protected readonly pages = computed(() =>
    adminPages.filter((entry) => entry.permissions.some((permission) => this.may(permission))),
  );
  protected readonly pending = signal(false);
  protected readonly error = signal('');
  protected readonly initialized = signal(false);
  protected readonly readyPage = signal<AdminPage | undefined>(undefined);
  protected readonly tenantId = signal(new URLSearchParams(location.search).get('tenant') ?? '');
  protected readonly planId = signal('');
  protected readonly tenants = signal<Schemas['Tenant'][]>([]);
  protected readonly branches = signal<Schemas['Branch'][]>([]);
  protected readonly plans = signal<Schemas['Plan'][]>([]);
  protected readonly subscriptions = signal<Schemas['Subscription'][]>([]);
  protected readonly payments = signal<Schemas['Payment'][]>([]);
  protected readonly reminders = signal<Schemas['Reminder'][]>([]);
  protected readonly platform = signal<Schemas['Platform'] | undefined>(undefined);
  protected readonly settings = signal<Schemas['PlatformSetting'][]>([]);
  protected readonly tickets = signal<Schemas['SupportTicket'][]>([]);
  protected readonly announcements = signal<Schemas['Announcement'][]>([]);
  protected readonly grants = signal<Schemas['SupportGrant'][]>([]);
  protected readonly mayManagePermissions = computed(() => this.may(p.permissionsManage));
  protected readonly mayOpenSupportGrant = computed(() => this.may(p.supportAccess));
  private readonly mayListSupportGrants = computed(() =>
    this.may(p.supportRead) || this.may(p.supportWrite) || this.may(p.supportAccess));
  protected readonly events = signal<Schemas['AuditEvent'][]>([]);
  protected readonly access = signal<Schemas['SupportAccess'] | undefined>(undefined);
  protected readonly actions = computed(() => adminActions(this.page(), {
    selectedTenant: this.tenantId(), tenants: this.tenants(), branches: this.branches(), plans: this.plans(),
    selectedPlan: this.plans().find((plan) => plan.id === this.planId()),
    subscriptions: this.subscriptions(), payments: this.payments(), tickets: this.tickets(),
    announcements: this.announcements(), grants: this.grants(),
    may: (permission) => this.may(permission),
    mutate: (request) => this.mutate(request),
  }));

  protected readonly tables = computed<SaasTable[]>(() => {
    const tables: SaasTable[] = [];
    switch (this.page()) {
      case 'tenants':
        if (this.may(p.tenantRead)) {
          if (this.tenantId()) {
            tables.push(table('Tenant branches', ['Name', 'Branch ID'], this.branches(), (item) => [item.name, item.id]));
          }
        }
        break;
      case 'plans':
        if (this.may(p.planRead)) {
        }
        break;
      case 'subscriptions':
        if (this.may(p.subscriptionRead)) {
          tables.push(table('Renewal reminders', ['Tenant', 'Subscription', 'Due date'], this.reminders(),
            (item) => [this.tenantName(item.tenantId), item.subscriptionId, dateTime(item.dueAt)]));
        }
        if (this.tenantId() && (this.may(p.subscriptionRead) || this.may(p.paymentVerify))) {
          tables.push(table('Payments', ['Reference', 'Amount', 'Status', 'Recorded'], this.payments(),
            (item) => [item.reference, rupees(item.amountMinor), item.status, dateTime(item.recordedAt)]));
        }
        break;
      case 'platform': {
        const platform = this.platform();
        if (platform && this.may(p.platformRead)) {
          tables.push({
            title: 'Platform status',
            columns: ['Metric', 'Value'],
            rows: [
              ['Health', platform.health],
              ['Verified revenue', rupees(platform.verifiedRevenueMinor)],
              ['Error telemetry', platform.errorTelemetryAvailable ? 'Available' : 'Unavailable'],
            ],
          });
        }
        if (this.may(p.settingsRead)) {
          tables.push(table('Current settings', ['Setting', 'Value'], this.settings(),
            (item) => [item.key === 'ai' ? 'AI provider and limits' : 'Feature flags', JSON.stringify(item.value)]));
        }
        break;
      }
      case 'support':
        if (this.may(p.supportRead)) {
          tables.push(table('Support tickets', ['Title', 'Tenant', 'Status', 'Description', 'Updated'], this.tickets(),
            (item) => [item.title, this.tenantName(item.tenantId), item.status, item.description, dateTime(item.updatedAt)]));
        }
        if (this.may(p.announcementRead)) {
          tables.push(table('Announcements', ['Title', 'Message', 'Published'], this.announcements(),
            (item) => [item.title, item.message, item.published ? 'Yes' : 'No']));
        }
        if (this.mayListSupportGrants()) {
          tables.push(table('Temporary support grants', ['Tenant', 'Permission', 'Reason', 'Expires', 'Revoked'], this.grants(),
            (item) => [this.tenantName(item.tenantId), item.permission, item.reason, dateTime(item.expiresAt), dateTime(item.revokedAt)]));
        }
        break;
      case 'audit':
        if (this.may(p.auditRead) && this.auditPanel() === 'history') {
          tables.push(table('Audit events', ['When', 'Actor', 'Tenant', 'Action', 'Target', 'Outcome'], this.events(),
            (item) => [dateTime(item.occurredAt), item.actorId, item.tenantId, item.action, item.targetId, item.outcome]));
        }
        if (this.auditPanel() === 'permissions') tables.push({ title: 'Your permissions', columns: ['Permission'], rows: this.granted().map((entry) => [entry]) });
        break;
    }
    return tables;
  });

  constructor() {
    const restorePage = () => { this.auditPanel.set(new URLSearchParams(location.search).get('section') === 'permissions' ? 'permissions' : 'history'); this.page.set((new URLSearchParams(location.search).get('view') ?? 'dashboard') as AdminPage); this.tenantId.set(new URLSearchParams(location.search).get('tenant') ?? ''); void this.load(); };
    window.addEventListener('popstate', restorePage);
    inject(DestroyRef).onDestroy(() => window.removeEventListener('popstate', restorePage));
    inject(DestroyRef).onDestroy(() => { this.activeRequest?.abort(); document.body.classList.remove('ga-navigation-open'); });
    void this.load();
  }

  protected selectAudit(panel: 'history' | 'permissions', focus = false): void {
    if (panel === 'history' && !this.may(p.auditRead)) return;
    if (panel === 'permissions' && !this.may(p.permissionsManage)) return;
    this.auditPanel.set(panel);
    const url = new URL(location.href); url.searchParams.set('section', panel); history.pushState(null, '', url);
    if (focus) document.getElementById('audit-tab-' + panel)?.focus();
  }

  protected show(page: AdminPage): void {
    this.closeNavigation();
    if (!this.pages().some(item => item.key === page)) return;
    const url = new URL(location.href); url.searchParams.set('view', page); history.pushState(null, '', url);
    if (this.page() === page) return;
    this.page.set(page);
    this.readyPage.set(undefined);
    this.access.set(undefined);
    void this.load();
  }

  protected drillDown(target: { page: 'tenants' | 'audit' | 'subscriptions'; status?: string }): void {
    const url = new URL(location.href);
    if (target.page === 'audit') {
      url.searchParams.set('section', 'history');
      this.auditPanel.set('history');
    }
    if (target.status) {
      const prefix = target.page === 'subscriptions' ? 'payments' : 'tenants';
      url.searchParams.set(prefix + 'Status', target.status);
      url.searchParams.set(prefix + 'Page', '1');
      url.searchParams.delete(prefix + 'Search');
    }
    history.replaceState(null, '', url);
    this.show(target.page);
  }

  protected selectTenant(id: string): void {
    const url = new URL(location.href); url.searchParams.set('tenant', id); history.replaceState(null, '', url);
    if (this.tenantId() !== id) {
      this.tenantId.set(id);
      this.branches.set([]);
      this.subscriptions.set([]);
      this.payments.set([]);
      void this.load();
    }
  }

  protected selectRecord(selection: RecordSelection): void {
    if (selection.resource === 'tenants') { this.selectTenant(selection.record.id); }
    else if (selection.resource === 'plans') { const plan = selection.record as Schemas['Plan']; this.plans.update(items => items.some(item => item.id === plan.id) ? items : [plan, ...items]); this.planId.set(plan.id); }
    else { this.selection = selection; const id = (selection.record as Schemas['Subscription'] | Schemas['AdminPayment']).tenantId; if (id === this.tenantId()) void this.load(); else this.selectTenant(id); }
  }

  protected async inspectGrant(id: string): Promise<void> {
    this.access.set(undefined);
    if (!id) return;
    try {
      const data = await read(saas.GET('/api/v1/saas/admin/support-grants/{id}/access', { params: { path: { id } } }));
      if (this.page() === 'support') this.access.set(data);
    } catch (error) {
      this.error.set(failureMessage(error));
    }
  }

  protected async load(): Promise<void> {
    this.activeRequest?.abort();
    const controller = new AbortController();
    this.activeRequest = controller;
    const { signal } = controller;
    this.pending.set(true);
    this.error.set('');
    try {
      const grants = await read(saas.GET('/api/v1/saas/admin/permissions', { signal }));
      if (signal.aborted) return;
      this.granted.set(grants.items);
      if (!this.may(p.auditRead)) this.auditPanel.set('permissions');
      else if (!this.may(p.permissionsManage)) this.auditPanel.set('history');
      if (!this.may(p.tenantRead)) { this.tenants.set([]); this.branches.set([]); }
      if (!this.may(p.planRead)) this.plans.set([]);
      if (!this.may(p.subscriptionRead)) this.subscriptions.set([]);
      if (!this.may(p.subscriptionRead) && !this.may(p.paymentVerify)) this.payments.set([]);
      this.initialized.set(true);
      const first = this.pages()[0];
      if (!first) return;
      if (!this.pages().some((item) => item.key === this.page())) { this.page.set(first.key); const url = new URL(location.href); url.searchParams.set('view', first.key); history.replaceState(null, '', url); }
      if (this.may(p.tenantRead)) {
        const { items } = await read(saas.GET('/api/v1/saas/admin/tenants', { signal }));
        if (signal.aborted) return;
        this.tenants.set(items);
        if (!this.tenantId()) this.tenantId.set(new URLSearchParams(location.search).get('tenant') ?? items[0]?.id ?? '');
      }
      const tenantId = this.tenantId();
      if (tenantId && this.may(p.tenantRead) && !this.tenants().some(item => item.id === tenantId)) {
        const selected = await read(saas.GET('/api/v1/saas/admin/tenants/{tenantId}', { signal, params: { path: { tenantId } } }));
        if (signal.aborted) return;
        this.tenants.update(items => [selected, ...items]);
      }
      const params = { path: { tenantId } };
      const commit = <T>(request: Promise<{ data?: { items: T[] }; response: Response }>, set: (items: T[]) => void) =>
        read(request).then((result) => { if (!signal.aborted) set(result.items); });
      switch (this.page()) {
        case 'tenants':
          if (tenantId && this.may(p.tenantRead)) {
            await commit(saas.GET('/api/v1/saas/admin/tenants/{tenantId}/branches', { signal, params }), this.branches.set);
          }
          break;
        case 'plans':
          if (this.may(p.planRead)) {
            await commit(saas.GET('/api/v1/saas/admin/plans', { signal }), this.plans.set);
          }
          break;
        case 'subscriptions':
          await Promise.all([
            ...(this.may(p.subscriptionRead) ? [
              commit(saas.GET('/api/v1/saas/admin/reminders', { signal }), this.reminders.set),
              ...(tenantId ? [commit(saas.GET('/api/v1/saas/admin/tenants/{tenantId}/subscriptions',
                { signal, params }), this.subscriptions.set)] : []),
            ] : []),
            ...(tenantId && (this.may(p.subscriptionRead) || this.may(p.paymentVerify)) ? [
              commit(saas.GET('/api/v1/saas/admin/tenants/{tenantId}/payments', { signal, params }), this.payments.set),
            ] : []),
          ]);
          break;
        case 'platform':
          await Promise.all([
            ...(this.may(p.platformRead) ? [read(saas.GET('/api/v1/saas/admin/platform', { signal }))
              .then((data) => { if (!signal.aborted) this.platform.set(data); })] : []),
            ...(this.may(p.settingsRead) ? [commit(saas.GET('/api/v1/saas/admin/settings', { signal }), this.settings.set)] : []),
          ]);
          break;
        case 'support':
          await Promise.all([
            ...(this.may(p.supportRead) ? [commit(saas.GET('/api/v1/saas/admin/tickets', { signal }), this.tickets.set)] : []),
            ...(this.may(p.announcementRead) ? [commit(saas.GET('/api/v1/saas/admin/announcements', { signal }), this.announcements.set)] : []),
            ...(this.mayListSupportGrants() ? [commit(saas.GET('/api/v1/saas/admin/support-grants', { signal }), this.grants.set)] : []),
          ]);
          break;
        case 'audit':
          if (this.may(p.auditRead)) {
            await commit(saas.GET('/api/v1/saas/admin/audit', { signal }), this.events.set);
          }
          break;
      }
      if (!signal.aborted) {
        const selected = this.selection;
        if (selected?.resource === 'subscriptions' && this.may(p.subscriptionRead)) {
          const record = selected.record as Schemas['Subscription'];
          if (record.tenantId === tenantId) this.subscriptions.update(items => items.some(item => item.id === record.id) ? items : [record, ...items]);
        }
        if (selected?.resource === 'payments' && (this.may(p.subscriptionRead) || this.may(p.paymentVerify))) {
          const record = selected.record as Schemas['AdminPayment'];
          if (record.tenantId === tenantId) this.payments.update(items => items.some(item => item.id === record.id) ? items : [record, ...items]);
        }
        this.readyPage.set(this.page());
      }
    } catch (error) {
      if (!signal.aborted) this.error.set(failureMessage(error));
    } finally {
      if (!signal.aborted) this.pending.set(false);
    }
  }

  protected may(permission: string): boolean {
    return this.granted().includes(permission);
  }

  private tenantName(id: string): string {
    return this.tenants().find((item) => item.id === id)?.name ?? id;
  }

  private async mutate(request: Mutation): Promise<void> {
    await write(request);
    this.selection = undefined;
    if (this.page() === 'plans') this.planId.set('');
    this.access.set(undefined);
    void this.load();
  }
}
