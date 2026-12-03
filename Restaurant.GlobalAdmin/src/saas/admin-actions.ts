import type { components } from '../../../shared/saas-api.generated';
import {
  SaasFormError, number, value, yesNo, type SaasAction, type SaasField, type SaasValues,
} from '../../../shared/saas/saas-ui';
import { choices, choice, field, recordChoices, permissions as p, rupees, type AdminPage } from './admin-data';
import { saas, type Mutation } from './saas-api';

type Tenant = components['schemas']['Tenant'];
type Branch = components['schemas']['Branch'];
type Plan = components['schemas']['Plan'];
type Subscription = components['schemas']['Subscription'];
type Payment = components['schemas']['Payment'];
type SupportTicket = components['schemas']['SupportTicket'];
type Announcement = components['schemas']['Announcement'];
type SupportGrant = components['schemas']['SupportGrant'];

export interface ActionContext {
  readonly selectedTenant: string;
  readonly tenants: Tenant[];
  readonly branches: Branch[];
  readonly plans: Plan[];
  readonly selectedPlan: Plan | undefined;
  readonly subscriptions: Subscription[];
  readonly payments: Payment[];
  readonly tickets: SupportTicket[];
  readonly announcements: Announcement[];
  readonly grants: SupportGrant[];
  readonly may: (permission: string) => boolean;
  readonly mutate: (request: Mutation) => Promise<void>;
}

function planFields(plan?: Plan): SaasField[] {
  return [
    { ...field('name', 'Plan name', 120), initial: plan?.name },
    { ...field('tier', 'Tier', 80), initial: plan?.tier },
    choice('billingCycle', 'Billing cycle', choices(['monthly', 'annual']), plan?.billingCycle),
    { key: 'price', label: 'Price per branch in INR', type: 'number', step: '0.01', min: 0, max: 10000000, required: true,
      initial: plan ? String(plan.priceMinor / 100) : undefined },
    { key: 'trialDays', label: 'Trial days', type: 'number', min: 0, max: 730, required: true, initial: String(plan?.trialDays ?? 0) },
    { key: 'features', label: 'Features', help: 'Separate feature names with commas.', initial: plan?.features.join(', ') },
    { key: 'limits', label: 'Feature limits', help: 'Enter comma-separated name=number pairs, such as aiRequests=250.',
      initial: plan ? Object.entries(plan.featureLimits).map(([key, count]) => `${key}=${count}`).join(', ') : undefined },
    choice('active', 'Available to owners', yesNo, String(plan?.active ?? true)),
  ];
}

function parseLimits(text: string): Record<string, number> {
  const entries = text ? text.split(',').map((item) => item.trim()) : [];
  const limits: Record<string, number> = Object.create(null) as Record<string, number>;
  for (const entry of entries) {
    const pair = entry.match(/^([\w.-]+)\s*=\s*(\d+)$/);
    const key = pair?.[1];
    const limit = Number(pair?.[2]);
    if (!key || !Number.isSafeInteger(limit) || limit > 2_147_483_647 || Object.hasOwn(limits, key)) {
      throw new SaasFormError('Use unique feature names and whole-number limits in name=number pairs.');
    }
    limits[key] = limit;
  }
  return limits;
}

function parseFlags(text: string): Record<string, boolean> {
  const entries = text ? text.split(',').map((item) => item.trim()) : [];
  const flags: Record<string, boolean> = Object.create(null) as Record<string, boolean>;
  for (const entry of entries) {
    const pair = entry.match(/^([\w.-]+)\s*=\s*(true|false)$/);
    const key = pair?.[1];
    if (!key || Object.hasOwn(flags, key)) {
      throw new SaasFormError('Use unique feature names with true or false values.');
    }
    flags[key] = pair[2] === 'true';
  }
  return flags;
}

function planInput(values: SaasValues): components['schemas']['PlanInput'] {
  return {
    name: value(values, 'name'),
    tier: value(values, 'tier'),
    billingCycle: value(values, 'billingCycle') as components['schemas']['PlanInput']['billingCycle'],
    priceMinor: Math.round(number(values, 'price') * 100),
    trialDays: number(values, 'trialDays'),
    features: value(values, 'features').split(',').map((item) => item.trim()).filter(Boolean),
    featureLimits: parseLimits(value(values, 'limits')),
    active: value(values, 'active') === 'true',
  };
}

function iso(values: SaasValues, key: string): string {
  return new Date(value(values, key)).toISOString();
}

function reason(): SaasField {
  return field('reason', 'Reason', 500);
}

function tenantField(tenants: Tenant[]): SaasField {
  return tenants.length ? choice('tenantId', 'Tenant', recordChoices(tenants, (tenant) => tenant.name))
    : field('tenantId', 'Tenant ID', 36);
}

function action(
  id: string, title: string, fields: SaasField[], execute: SaasAction['execute'],
  submitLabel = 'Save', successMessage?: string,
): SaasAction {
  return { id, title, fields, execute, submitLabel, successMessage };
}

export function adminActions(page: AdminPage, model: ActionContext): SaasAction[] {
  const { selectedTenant: tenantId, tenants, branches, selectedPlan, subscriptions, payments, tickets, announcements, grants, may, mutate } = model;
  const tenant = tenants.find((item) => item.id === tenantId);
  const actions: SaasAction[] = [];
  switch (page) {
    case 'tenants':
      if (!may(p.tenantWrite)) break;
      actions.push(action('admin-create-tenant', 'Invite a tenant owner', [
        field('name', 'Restaurant name', 128),
        { ...field('ownerEmail', 'Owner email address', 256), type: 'email' },
      ], (values, requestId) => mutate((header) => saas.POST('/api/v1/saas/admin/tenants', {
        params: { header }, body: { name: value(values, 'name'), ownerEmail: value(values, 'ownerEmail'), requestId },
      })), 'Send invitation', 'Invitation requested. The draft is created when the owner accepts.'));
      if (tenantId) {
        actions.push(
          action('admin-rename-tenant', 'Rename the tenant', [{ ...field('name', 'Tenant name'), initial: tenant?.name }], (values) =>
            mutate((header) => saas.PATCH('/api/v1/saas/admin/tenants/{tenantId}', {
              params: { path: { tenantId }, header }, body: { name: value(values, 'name') },
            }))),
          action('admin-create-branch', 'Add a branch', [field('name', 'Branch name', 128)], (values) =>
            mutate((header) => saas.POST('/api/v1/saas/admin/tenants/{tenantId}/branches', {
              params: { path: { tenantId }, header }, body: { name: value(values, 'name') },
            })), 'Add branch'),
        );
        if (branches.length) {
          actions.push(action('admin-rename-branch', 'Rename a branch', [
            choice('branchId', 'Branch', recordChoices(branches, (branch) => branch.name)),
            field('name', 'New branch name'),
          ], (values) => mutate((header) => saas.PATCH('/api/v1/saas/admin/tenants/{tenantId}/branches/{branchId}', {
            params: { path: { tenantId, branchId: value(values, 'branchId') }, header }, body: { name: value(values, 'name') },
          }))));
        }
      }
      break;
    case 'plans':
      if (!may(p.planWrite)) break;
      actions.push(action('admin-create-plan', 'Create a plan', planFields(), (values) =>
        mutate((header) => saas.POST('/api/v1/saas/admin/plans', { params: { header }, body: planInput(values) })), 'Create plan'));
      if (selectedPlan) {
        actions.push(action('admin-edit-plan', 'Update the selected plan', planFields(selectedPlan), (values) =>
          mutate((header) => saas.PUT('/api/v1/saas/admin/plans/{planId}', {
            params: { path: { planId: selectedPlan.id }, header }, body: planInput(values),
          }))));
      }
      break;
    case 'subscriptions':
      if (tenantId && may(p.subscriptionWrite) && subscriptions.length) {
        actions.push(action('admin-transition-subscription', 'Change subscription status', [
          choice('subscriptionId', 'Subscription', recordChoices(subscriptions, (item) => `${item.status} · ${item.id}`)),
          choice('action', 'Action', choices(['activate', 'suspend', 'extend', 'renew'])),
          { key: 'endsAt', label: 'New end date and time', type: 'datetime-local', help: 'Required for an extension.' },
          reason(),
        ], (values) => {
          const selected = subscriptions.find((item) => item.id === value(values, 'subscriptionId'));
          if (!selected) throw new SaasFormError('Select a subscription and try again.');
          return mutate((header) => saas.POST('/api/v1/saas/admin/tenants/{tenantId}/subscriptions/{subscriptionId}/transition', {
            params: { path: { tenantId, subscriptionId: selected.id }, header },
            body: {
              action: value(values, 'action') as components['schemas']['TransitionInput']['action'],
              version: selected.version,
              ...(value(values, 'endsAt') ? { endsAt: iso(values, 'endsAt') } : {}),
              reason: value(values, 'reason'),
            },
          }));
        }, 'Apply status change'));
      }
      if (tenantId && may(p.paymentVerify) && payments.length) {
        actions.push(action('admin-payment-review', 'Verify a subscription payment', [
          choice('paymentId', 'Payment', recordChoices(payments, (item) => `${item.reference} · ${rupees(item.amountMinor)} · ${item.status}`)),
          choice('approved', 'Verification outcome', [{ value: 'true', label: 'Approve' }, { value: 'false', label: 'Reject' }]),
          reason(),
        ], (values) => mutate((header) => saas.POST('/api/v1/saas/admin/tenants/{tenantId}/payments/{paymentId}/verify', {
          params: { path: { tenantId, paymentId: value(values, 'paymentId') }, header },
          body: { approved: value(values, 'approved') === 'true', reason: value(values, 'reason') },
        })), 'Record verification'));
      }
      if (may(p.subscriptionWrite)) {
        actions.push(action('admin-reminders', 'Generate due renewal reminders', [
          { key: 'through', label: 'Generate through date and time', type: 'datetime-local', required: true },
        ], (values) => mutate((header) => saas.POST('/api/v1/saas/admin/reminders/generate', {
          params: { header }, body: { through: iso(values, 'through') },
        })), 'Generate reminders'));
      }
      break;
    case 'platform':
      if (may(p.settingsWrite)) {
        actions.push(
          action('admin-feature-flags', 'Update feature flags', [{
            key: 'flags', label: 'Feature flags',
            help: 'Enter comma-separated name=true or name=false pairs. Leave blank to clear the flags.',
            maxLength: 8000,
          }], (values) => mutate((header) => saas.PUT('/api/v1/saas/admin/settings/{key}', {
            params: { path: { key: 'feature-flags' }, header }, body: { value: parseFlags(value(values, 'flags')) },
          })), 'Save feature flags'),
          action('admin-ai-settings', 'Update AI provider and limits', [
            { key: 'provider', label: 'Provider identifier', help: 'Leave blank to clear the provider. Do not enter credentials.', maxLength: 80 },
            { key: 'limits', label: 'AI limits', help: 'Enter comma-separated name=number pairs, such as dailyRequests=250.', maxLength: 8000 },
          ], (values) => mutate((header) => saas.PUT('/api/v1/saas/admin/settings/{key}', {
            params: { path: { key: 'ai' }, header },
            body: { value: { provider: value(values, 'provider') || null, limits: parseLimits(value(values, 'limits')) } },
          })), 'Save AI settings'),
        );
      }
      break;
    case 'support':
      if (may(p.supportWrite)) {
        actions.push(action('admin-ticket', 'Open a support ticket', [
          tenantField(tenants), field('title', 'Title'), field('description', 'Description', 2000),
        ], (values) => mutate((header) => saas.POST('/api/v1/saas/admin/tickets', {
          params: { header }, body: {
            tenantId: value(values, 'tenantId'), title: value(values, 'title'), description: value(values, 'description'),
          },
        })), 'Open ticket'));
        if (tickets.length) {
          actions.push(action('admin-ticket-update', 'Update a support ticket', [
            choice('ticketId', 'Ticket', recordChoices(tickets, (item) => item.title)),
            choice('status', 'Status', choices(['open', 'pending', 'closed'])),
            field('description', 'Description', 2000),
          ], (values) => mutate((header) => saas.PUT('/api/v1/saas/admin/tickets/{ticketId}', {
            params: { path: { ticketId: value(values, 'ticketId') }, header },
            body: { status: value(values, 'status') as components['schemas']['TicketUpdateInput']['status'], description: value(values, 'description') },
          }))));
        }
      }
      if (may(p.announcementWrite)) {
        const fields = [field('title', 'Title'), field('message', 'Message', 4000), choice('published', 'Published', yesNo, 'false')];
        const body = (values: SaasValues) => ({
          title: value(values, 'title'), message: value(values, 'message'), published: value(values, 'published') === 'true',
        });
        actions.push(action('admin-announcement', 'Create an announcement', fields, (values) =>
          mutate((header) => saas.POST('/api/v1/saas/admin/announcements', { params: { header }, body: body(values) })), 'Create announcement'));
        if (announcements.length) {
          actions.push(action('admin-announcement-update', 'Update an announcement', [
            choice('id', 'Announcement', recordChoices(announcements, (item) => item.title)), ...fields,
          ], (values) => mutate((header) => saas.PUT('/api/v1/saas/admin/announcements/{id}', {
            params: { path: { id: value(values, 'id') }, header }, body: body(values),
          }))));
        }
      }
      if (may(p.supportWrite) && may(p.supportAccess)) {
        actions.push(action('admin-support-grant', 'Request temporary support access', [
          tenantField(tenants),
          choice('permission', 'Permission', choices(['tenant.read', 'onboarding.read', 'subscription.read'])),
          reason(), { key: 'expiresAt', label: 'Expiration date and time', type: 'datetime-local', required: true },
        ], (values) => mutate((header) => saas.POST('/api/v1/saas/admin/support-grants', {
          params: { header }, body: {
            tenantId: value(values, 'tenantId'), permission: value(values, 'permission') as components['schemas']['SupportGrantInput']['permission'],
            reason: value(values, 'reason'), expiresAt: iso(values, 'expiresAt'),
          },
        })), 'Grant access'));
      }
      if (may(p.supportWrite)) {
        const revocable = grants.filter((grant) => !grant.revokedAt);
        if (revocable.length) {
          actions.push(action('admin-support-revoke', 'Revoke support access', [
            choice('id', 'Grant', recordChoices(revocable, (grant) => `${grant.permission} · ${grant.tenantId}`)), reason(),
          ], (values) => mutate((header) => saas.POST('/api/v1/saas/admin/support-grants/{id}/revoke', {
            params: { path: { id: value(values, 'id') }, header }, body: { reason: value(values, 'reason') },
          })), 'Revoke access'));
        }
      }
      break;
    case 'audit':
      if (may(p.permissionsManage)) {
        actions.push(action('admin-permission', 'Manage an administrator permission', [
          field('userId', 'Administrator user ID', 36),
          choice('permission', 'Permission', choices(Object.values(p))),
          choice('granted', 'Grant permission', yesNo),
        ], (values) => mutate((header) => saas.PUT('/api/v1/saas/admin/permissions', {
          params: { header }, body: {
            userId: value(values, 'userId'), permission: value(values, 'permission'), granted: value(values, 'granted') === 'true',
          },
        })), 'Apply permission'));
      }
      break;
  }
  return actions;
}
