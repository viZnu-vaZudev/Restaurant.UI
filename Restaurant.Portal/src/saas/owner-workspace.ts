import { Component, DestroyRef, computed, effect, inject, input, output, signal } from '@angular/core';
import type { components } from '../../../shared/saas-api.generated';
import {
  dateTime, failureMessage, number, rupees, value, yesNo,
  type SaasAction, type SaasTable,
} from '../../../shared/saas/saas-ui';
import { SaasActionForm } from './action-form';
import { SaasDataTable } from './data-table';
import { read, saas, write } from './saas-api';

type Tenant = components['schemas']['Tenant'];
type Branch = components['schemas']['Branch'];
type Plan = components['schemas']['Plan'];
type Subscription = components['schemas']['Subscription'];
type Payment = components['schemas']['Payment'];
type Reminder = components['schemas']['Reminder'];
type Announcement = components['schemas']['Announcement'];
type SupportTicket = components['schemas']['SupportTicket'];

const pages = [
  { key: 'onboarding', label: 'Onboarding' },
  { key: 'branches', label: 'Branches' },
  { key: 'subscription', label: 'Plans and subscription' },
  { key: 'payments', label: 'Payments' },
  { key: 'support', label: 'Support' },
] as const;

type Page = typeof pages[number]['key'];

const steps = [
  { value: 'restaurant', label: 'Restaurant details' },
  { value: 'branches', label: 'Branches' },
  { value: 'menu', label: 'Menu' },
  { value: 'tablesQr', label: 'Tables and QR' },
  { value: 'staff', label: 'Staff' },
  { value: 'subscription', label: 'Subscription' },
];

@Component({
  selector: 'restaurant-owner-workspace',
  imports: [SaasActionForm, SaasDataTable],
  templateUrl: './owner-workspace.html',
})
export class OwnerWorkspace {
  readonly anonymous = input(false);
  readonly invitationOnly = input(false);
  readonly recordsRevision = input(0);
  readonly accessChanged = output<void>();
  protected readonly pages = pages;
  protected readonly page = signal<Page>('onboarding');
  protected readonly tenants = signal<Tenant[]>([]);
  protected readonly tenantId = signal('');
  protected readonly tenant = signal<Tenant | undefined>(undefined);
  protected readonly branches = signal<Branch[]>([]);
  protected readonly plans = signal<Plan[]>([]);
  protected readonly subscriptions = signal<Subscription[]>([]);
  protected readonly payments = signal<Payment[]>([]);
  protected readonly reminders = signal<Reminder[]>([]);
  protected readonly announcements = signal<Announcement[]>([]);
  protected readonly tickets = signal<SupportTicket[]>([]);
  protected readonly pending = signal(false);
  protected readonly mayStartDining = signal<boolean | undefined>(undefined);
  protected readonly error = signal('');
  private activeRequest: AbortController | undefined;

  protected readonly signup: SaasAction[] = [
    {
      id: 'owner-signup',
      title: 'Create an owner account',
      submitLabel: 'Request verification',
      successMessage: 'If this address is eligible, check your email for a verification code.',
      fields: [
        { key: 'name', label: 'Restaurant name', required: true, maxLength: 128 },
        { key: 'email', label: 'Email address', type: 'email', required: true, maxLength: 256 },
      ],
      execute: (values, requestId) => write((header) => saas.POST('/api/v1/saas/signup', {
        params: { header }, body: {
          email: value(values, 'email'),
          name: value(values, 'name'), requestId,
        },
      })),
    },
    {
      id: 'owner-verify',
      title: 'Verify your email',
      submitLabel: 'Verify email',
      successMessage: 'Email verified. Use the Sign in link to continue.',
      fields: [
        { key: 'token', label: 'Email verification code', type: 'password', required: true, maxLength: 128 },
        { key: 'displayName', label: 'Your name', required: true, maxLength: 128 },
        { key: 'password', label: 'Password', type: 'password', required: true, minLength: 12, maxLength: 1024 },
      ],
      execute: (values) => write((header) => saas.POST('/api/v1/saas/signup/verify', {
        params: { header }, body: {
          token: value(values, 'token'), displayName: value(values, 'displayName'), password: values['password'] ?? '',
        },
      })),
    },
  ];

  protected readonly invitation: SaasAction = {
    id: 'owner-invitation',
    title: 'Accept an owner invitation',
    submitLabel: 'Accept invitation',
    fields: [{ key: 'token', label: 'Invitation code', type: 'password', required: true, maxLength: 128 }],
    execute: async (values) => {
      await write((header) => saas.POST('/api/v1/saas/signup/verify', {
        params: { header }, body: { token: value(values, 'token') },
      }));
      if (this.invitationOnly()) this.accessChanged.emit();
      else void this.load();
    },
  };

  protected readonly tables = computed<SaasTable[]>(() => {
    const tenant = this.tenant();
    if (!tenant) return [];
    switch (this.page()) {
      case 'onboarding':
        return [{
          title: 'Onboarding progress',
          columns: ['Step', 'Status'],
          rows: steps.map((step) => [
            step.label,
            tenant.steps.find((item) => item.step === step.value)?.completed ? 'Complete' : 'Pending',
          ]),
        }];
      case 'branches':
        return [{ title: 'Branches', columns: ['Name'], rows: this.branches().map((branch) => [branch.name]) }];
      case 'subscription':
        return [{
          title: 'Available plans',
          columns: ['Plan', 'Tier', 'Billing', 'Price per branch', 'Trial', 'Features', 'Feature limits'],
          rows: this.plans().map((plan) => [
            plan.name, plan.tier, plan.billingCycle, rupees(plan.priceMinor), `${plan.trialDays} days`,
            plan.features.join(', ') || '—', Object.entries(plan.featureLimits).map(([key, limit]) => `${key}: ${limit}`).join(', ') || '—',
          ]),
        }, {
          title: 'Your subscriptions',
          columns: ['Plan', 'Status', 'Branches', 'Price', 'Starts', 'Ends'],
          rows: this.subscriptions().map((subscription) => [
            this.plans().find((plan) => plan.id === subscription.planId)?.name ?? subscription.planId,
            subscription.status, String(subscription.branchCount), rupees(subscription.priceMinor),
            dateTime(subscription.startsAt), dateTime(subscription.endsAt),
          ]),
        }, {
          title: 'Renewal reminders',
          columns: ['Subscription', 'Due date'],
          rows: this.reminders().map((reminder) => [reminder.subscriptionId, dateTime(reminder.dueAt)]),
        }];
      case 'payments':
        return [{
          title: 'Subscription payments',
          columns: ['Reference', 'Amount', 'Status', 'Recorded'],
          rows: this.payments().map((payment) => [
            payment.reference, rupees(payment.amountMinor), payment.status, dateTime(payment.recordedAt),
          ]),
        }];
      case 'support':
        return [{
          title: 'Platform announcements',
          columns: ['Title', 'Message'],
          rows: this.announcements().map((announcement) => [announcement.title, announcement.message]),
        }, {
          title: 'Support tickets',
          columns: ['Title', 'Status', 'Description', 'Updated'],
          rows: this.tickets().map((ticket) => [ticket.title, ticket.status, ticket.description, dateTime(ticket.updatedAt)]),
        }];
    }
  });

  protected readonly actions = computed<SaasAction[]>(() => {
    const tenantId = this.tenantId();
    const createTenant: SaasAction = {
      id: 'owner-create-tenant', title: 'Create a draft tenant', submitLabel: 'Create tenant',
      fields: [{ key: 'name', label: 'Restaurant name', required: true, maxLength: 128 }],
      execute: (values, requestId) => this.mutate((header) => saas.POST('/api/v1/saas/owner/tenants', {
        params: { header }, body: { name: value(values, 'name'), requestId },
      })),
    };
    if (!tenantId || !this.tenant()) return [createTenant];

    switch (this.page()) {
      case 'onboarding':
        return [createTenant, {
          id: 'owner-onboarding', title: 'Update an onboarding step', submitLabel: 'Save step',
          fields: [
            { key: 'step', label: 'Step', type: 'select', options: steps, required: true },
            { key: 'completed', label: 'Completed', type: 'select', options: yesNo, required: true },
          ],
          execute: (values) => this.mutate((header) => saas.PUT('/api/v1/saas/owner/tenants/{tenantId}/onboarding', {
            params: { path: { tenantId }, header },
            body: { step: value(values, 'step') as Tenant['steps'][number]['step'], completed: value(values, 'completed') === 'true' },
          })),
        }];
      case 'branches':
        return [{
          id: 'owner-create-branch', title: 'Add a branch', submitLabel: 'Add branch',
          fields: [{ key: 'name', label: 'Branch name', required: true, maxLength: 128 }],
          execute: (values) => this.mutate((header) => saas.POST('/api/v1/saas/owner/tenants/{tenantId}/branches', {
            params: { path: { tenantId }, header }, body: { name: value(values, 'name') },
          })),
        }];
      case 'subscription':
        return this.plans().length ? [{
          id: 'owner-subscribe', title: 'Request a subscription', submitLabel: 'Request subscription',
          fields: [
            { key: 'planId', label: 'Plan', type: 'select', required: true,
              options: this.plans().map((plan) => ({ value: plan.id, label: `${plan.name} · ${plan.billingCycle}` })) },
            { key: 'branchCount', label: 'Number of branches', type: 'number', required: true, min: 1, max: 10000, initial: '1' },
          ],
          execute: (values, requestId) => this.mutate((header) => saas.POST('/api/v1/saas/owner/tenants/{tenantId}/subscriptions', {
            params: { path: { tenantId }, header },
            body: { planId: value(values, 'planId'), branchCount: number(values, 'branchCount'), requestId },
          })),
        }] : [];
      case 'payments':
        return this.subscriptions().length ? [{
          id: 'owner-payment', title: 'Submit a payment reference', submitLabel: 'Submit for verification',
          fields: [
            { key: 'subscriptionId', label: 'Subscription', type: 'select', required: true,
              options: this.subscriptions().map((item) => ({ value: item.id, label: `${item.status} · ${rupees(item.priceMinor)} · ${item.id}` })) },
            { key: 'reference', label: 'Payment reference', required: true, maxLength: 120 },
          ],
          execute: (values, requestId) => this.mutate((header) => saas.POST('/api/v1/saas/owner/tenants/{tenantId}/payments', {
            params: { path: { tenantId }, header },
            body: { subscriptionId: value(values, 'subscriptionId'), reference: value(values, 'reference'), requestId },
          })),
        }] : [];
      case 'support':
        return [{
          id: 'owner-ticket', title: 'Open a support ticket', submitLabel: 'Open ticket',
          fields: [
            { key: 'title', label: 'Title', required: true, maxLength: 160 },
            { key: 'description', label: 'Description', required: true, maxLength: 2000 },
          ],
          execute: (values) => this.mutate((header) => saas.POST('/api/v1/saas/owner/tenants/{tenantId}/tickets', {
            params: { path: { tenantId }, header },
            body: { tenantId, title: value(values, 'title'), description: value(values, 'description') },
          })),
        }];
    }
  });

  constructor() {
    effect(() => {
      this.recordsRevision();
      if (!this.anonymous() && !this.invitationOnly()) void this.load();
      else this.activeRequest?.abort();
    });
    inject(DestroyRef).onDestroy(() => this.activeRequest?.abort());
  }

  protected show(page: Page): void {
    this.page.set(page);
    void this.load();
  }

  protected selectTenant(id: string): void {
    this.tenantId.set(id);
    this.tenant.set(undefined);
    this.branches.set([]);
    this.plans.set([]);
    this.subscriptions.set([]);
    this.payments.set([]);
    this.reminders.set([]);
    this.announcements.set([]);
    this.tickets.set([]);
    this.mayStartDining.set(undefined);
    void this.load();
  }

  protected async load(): Promise<void> {
    this.activeRequest?.abort();
    const controller = new AbortController();
    this.activeRequest = controller;
    const { signal } = controller;
    this.pending.set(true);
    this.error.set('');
    try {
      const { items } = await read(saas.GET('/api/v1/saas/owner/tenants', { signal }));
      if (signal.aborted) return;
      this.tenants.set(items);
      const tenantId = items.find((item) => item.id === this.tenantId())?.id ?? items[0]?.id ?? '';
      this.tenantId.set(tenantId);
      if (!tenantId) {
        this.tenant.set(undefined);
        return;
      }
      const params = { path: { tenantId } };
      const tenant = await read(saas.GET('/api/v1/saas/owner/tenants/{tenantId}', { signal, params }));
      if (signal.aborted) return;
      this.tenant.set(tenant);
      const page = this.page();
      if (page === 'branches') {
        const result = await read(saas.GET('/api/v1/saas/owner/tenants/{tenantId}/branches', { signal, params }));
        if (!signal.aborted) this.branches.set(result.items);
      } else if (page === 'subscription') {
        const [plans, subscriptions, eligibility, reminders] = await Promise.all([
          read(saas.GET('/api/v1/saas/owner/tenants/{tenantId}/plans', { signal, params })),
          read(saas.GET('/api/v1/saas/owner/tenants/{tenantId}/subscriptions', { signal, params })),
          read(saas.GET('/api/v1/saas/owner/tenants/{tenantId}/eligibility', { signal, params })),
          read(saas.GET('/api/v1/saas/owner/tenants/{tenantId}/reminders', { signal, params })),
        ]);
        if (!signal.aborted) {
          this.mayStartDining.set(eligibility.mayStartDining);
          this.plans.set(plans.items);
          this.subscriptions.set(subscriptions.items);
          this.reminders.set(reminders.items);
        }
      } else if (page === 'payments') {
        const [payments, subscriptions] = await Promise.all([
          read(saas.GET('/api/v1/saas/owner/tenants/{tenantId}/payments', { signal, params })),
          read(saas.GET('/api/v1/saas/owner/tenants/{tenantId}/subscriptions', { signal, params })),
        ]);
        if (!signal.aborted) {
          this.payments.set(payments.items);
          this.subscriptions.set(subscriptions.items);
        }
      } else if (page === 'support') {
        const [announcements, tickets] = await Promise.all([
          read(saas.GET('/api/v1/saas/owner/tenants/{tenantId}/announcements', { signal, params })),
          read(saas.GET('/api/v1/saas/owner/tenants/{tenantId}/tickets', { signal, params })),
        ]);
        if (!signal.aborted) {
          this.announcements.set(announcements.items);
          this.tickets.set(tickets.items);
        }
      }
    } catch (error) {
      if (!signal.aborted) this.error.set(failureMessage(error));
    } finally {
      if (!signal.aborted) this.pending.set(false);
    }
  }

  private async mutate(
    request: Parameters<typeof write>[0],
  ): Promise<void> {
    await write(request);
    void this.load();
  }
}
