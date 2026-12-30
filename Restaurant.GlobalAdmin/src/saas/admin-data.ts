import { dateTime } from './admin-time';
import {
  rupees, type SaasField, type SaasOption, type SaasTable,
} from '../../../shared/saas/saas-ui';

export const permissions = {
  tenantRead: 'saas.tenants.read',
  tenantWrite: 'saas.tenants.write',
  planRead: 'saas.plans.read',
  planWrite: 'saas.plans.write',
  subscriptionRead: 'saas.subscriptions.read',
  subscriptionWrite: 'saas.subscriptions.write',
  paymentVerify: 'saas.payments.verify',
  settingsRead: 'saas.settings.read',
  settingsWrite: 'saas.settings.write',
  supportRead: 'saas.support.read',
  supportWrite: 'saas.support.write',
  supportAccess: 'saas.support.access',
  announcementRead: 'saas.announcements.read',
  announcementWrite: 'saas.announcements.write',
  platformRead: 'saas.platform.read',
  auditRead: 'saas.audit.read',
  permissionsManage: 'saas.admin_permissions.manage',
};

export const adminPages = [
  { key: 'dashboard', label: 'Overview', permissions: [permissions.platformRead] },
  { key: 'tenants', label: 'Tenants and branches', permissions: [permissions.tenantRead, permissions.tenantWrite] },
  { key: 'plans', label: 'Plans', permissions: [permissions.planRead, permissions.planWrite] },
  { key: 'subscriptions', label: 'Billing', permissions: [permissions.subscriptionRead, permissions.subscriptionWrite, permissions.paymentVerify] },
  { key: 'revenue', label: 'Revenue & costs', permissions: [permissions.platformRead] },
  { key: 'reports', label: 'Reports', permissions: [permissions.platformRead] },
  { key: 'platform', label: 'Settings', permissions: [permissions.platformRead, permissions.settingsRead, permissions.settingsWrite] },
  { key: 'support', label: 'Support and announcements', permissions: [permissions.supportRead, permissions.supportWrite, permissions.supportAccess, permissions.announcementRead, permissions.announcementWrite] },
  { key: 'audit', label: 'Audit and permissions', permissions: [permissions.auditRead, permissions.permissionsManage] },
] as const;

export type AdminPage = typeof adminPages[number]['key'];

export function field(key: string, label: string, maxLength = 160): SaasField {
  return { key, label, maxLength, required: true };
}

export function choice(key: string, label: string, options: readonly SaasOption[], initial?: string): SaasField {
  return { key, label, type: 'select', options, required: true, initial };
}

export function choices(values: readonly string[]): SaasOption[] {
  return values.map((value) => ({ value, label: value }));
}

export function recordChoices<T extends { id: string }>(
  items: T[], getLabel: (item: T) => string,
): SaasOption[] {
  return items.map((item) => ({ value: item.id, label: getLabel(item) }));
}

export type TableCell = string | number | boolean | null | undefined;

export function table<T>(
  title: string, columns: string[], items: T[], cells: (item: T) => TableCell[],
): SaasTable {
  return { title, columns, rows: items.map((item) => cells(item).map((cell) => cell == null ? '—' : String(cell))) };
}

export { rupees };
