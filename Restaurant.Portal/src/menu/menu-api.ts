import createClient from 'openapi-fetch';
import type { components, paths } from '../../../shared/menu-api.generated';
import { ManagementRequestError } from '../management/management-api';
import { csrfHeader } from '../saas/saas-api';

type Schema = components['schemas'];
export type Category = Schema['MenuCategory'];
export type CategoryInput = Schema['MenuCategoryInput'];
export type Item = Schema['MenuItem'];
export type ItemInput = Schema['MenuItemInput'];
export type Option = Schema['MenuOption'];
export type Branch = Schema['MenuBranch'];
export type Override = Schema['MenuOverride'];
export type OverrideInput = Schema['MenuOverrideInput'];
export type Window = Schema['MenuWindow'];
export type Catalog = Schema['MenuCatalog'];
export type BranchManagement = Schema['MenuBranchManagement'];
export type ResolvedCatalog = Schema['ResolvedMenuCatalog'];

const api = createClient<paths>({ credentials: 'same-origin', cache: 'no-store' });

async function read<T>(request: Promise<{ data?: T; error?: { detail?: string | null }; response: Response }>): Promise<T | undefined> {
  const { data, error, response } = await request;
  if (!response.ok) throw new ManagementRequestError(response.status, error?.detail ?? undefined);
  return data;
}

export const menu = {
  catalog: (tenantId: string, signal: AbortSignal) => read(api.GET('/api/v1/menu/tenants/{tenantId}/catalog', {
    params: { path: { tenantId } }, signal,
  })),
  branches: (tenantId: string, signal: AbortSignal) => read(api.GET('/api/v1/menu/tenants/{tenantId}/branches', {
    params: { path: { tenantId } }, signal,
  })),
  branch: (tenantId: string, branchId: string, signal: AbortSignal) => read(api.GET('/api/v1/menu/tenants/{tenantId}/branches/{branchId}/overrides', {
    params: { path: { tenantId, branchId } }, signal,
  })),
  guest: (tenantId: string, branchId: string, signal: AbortSignal) => read(api.GET('/api/v1/menu/tenants/{tenantId}/branches/{branchId}/catalog', {
    params: { path: { tenantId, branchId } }, signal,
  })),
  saveCategory: async (tenantId: string, categoryId: string, body: CategoryInput) => read(api.PUT('/api/v1/menu/tenants/{tenantId}/categories/{categoryId}', {
    params: { path: { tenantId, categoryId }, header: await csrfHeader() }, body,
  })),
  saveItem: async (tenantId: string, itemId: string, body: ItemInput) => read(api.PUT('/api/v1/menu/tenants/{tenantId}/items/{itemId}', {
    params: { path: { tenantId, itemId }, header: await csrfHeader() }, body,
  })),
  saveOverride: async (tenantId: string, branchId: string, itemId: string, body: OverrideInput) => read(api.PUT('/api/v1/menu/tenants/{tenantId}/branches/{branchId}/overrides/{itemId}', {
    params: { path: { tenantId, branchId, itemId }, header: await csrfHeader() }, body,
  })),
  saveTimeZone: async (tenantId: string, branchId: string, timeZone: string, version: number) => read(api.PUT('/api/v1/menu/tenants/{tenantId}/branches/{branchId}/timezone', {
    params: { path: { tenantId, branchId }, header: await csrfHeader() }, body: { timeZone, version },
  })),
};
