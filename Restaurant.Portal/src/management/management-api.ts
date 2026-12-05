import createClient from 'openapi-fetch';
import type { components as MenuComponents, paths as MenuPaths } from '../../../shared/menu-api.generated';
import type { components, paths } from '../../../shared/restaurant-api.generated';
import { SaasFormError, SaasRequestError } from '../../../shared/saas/saas-ui';
import { csrfHeader, write } from '../saas/saas-api';

type Schema = components['schemas'];
type MenuSchema = MenuComponents['schemas'];
export type Tenant = Schema['RestaurantTenant'];
export type Branch = Schema['RestaurantBranch'];
export type Profile = Schema['RestaurantProfile'];
export type BranchProfile = Schema['BranchProfile'];
export type Branding = Schema['RestaurantBranding'];
export type ProfileUpdate = Schema['RestaurantProfileInput'];
export type Role = MenuSchema['MenuRole'];
export type Member = Schema['RestaurantStaffMember'];
export type Invitation = Schema['RestaurantInvitation'];
export type InviteInput = Schema['CreateRestaurantInvitationInput'];
export type RoleInput = MenuSchema['CreateMenuRoleInput'];
export type MemberUpdate = Schema['UpdateRestaurantStaffInput'];

const api = createClient<paths>({ credentials: 'same-origin', cache: 'no-store' });
const menuApi = createClient<MenuPaths>({ credentials: 'same-origin', cache: 'no-store' });

export class ManagementRequestError extends SaasRequestError {
  constructor(status: number, readonly detail?: string) {
    super(status);
  }
}

async function read<T>(request: Promise<{ data?: T; error?: Schema['ProblemDetails']; response: Response }>): Promise<T> {
  const { data, error, response } = await request;
  if (!response.ok || data === undefined) {
    throw new ManagementRequestError(response.status, typeof error?.detail === 'string' ? error.detail : undefined);
  }
  return data;
}

export function actionableError(error: unknown): unknown {
  if (error instanceof ManagementRequestError && error.detail && [400, 409, 503].includes(error.status)) {
    return new SaasFormError(error.detail);
  }
  return error;
}

export const management = {
  tenants: (signal: AbortSignal) => read(api.GET('/api/v1/restaurant/tenants', { signal })),
  branches: (tenantId: string, signal: AbortSignal) => read(api.GET('/api/v1/restaurant/tenants/{tenantId}/branches', {
    params: { path: { tenantId } }, signal,
  })),
  profile: (tenantId: string, signal: AbortSignal) => read(api.GET('/api/v1/restaurant/tenants/{tenantId}/profile', {
    params: { path: { tenantId } }, signal,
  })),
  updateProfile: async (tenantId: string, body: ProfileUpdate) => read(api.PUT('/api/v1/restaurant/tenants/{tenantId}/profile', {
    params: { path: { tenantId }, header: await csrfHeader() }, body,
  })),
  branchProfile: (tenantId: string, branchId: string, signal: AbortSignal) => read(api.GET('/api/v1/restaurant/tenants/{tenantId}/branches/{branchId}/profile', {
    params: { path: { tenantId, branchId } }, signal,
  })),
  updateBranchProfile: async (tenantId: string, branchId: string, body: ProfileUpdate) => read(api.PUT('/api/v1/restaurant/tenants/{tenantId}/branches/{branchId}/profile', {
    params: { path: { tenantId, branchId }, header: await csrfHeader() }, body,
  })),
  roles: (tenantId: string, signal: AbortSignal) => read(menuApi.GET('/api/v1/menu/tenants/{tenantId}/roles', {
    params: { path: { tenantId } }, signal,
  })),
  createRole: async (tenantId: string, body: RoleInput) => read(menuApi.POST('/api/v1/menu/tenants/{tenantId}/roles', {
    params: { path: { tenantId }, header: await csrfHeader() }, body,
  })),
  updateRole: async (tenantId: string, roleId: string, body: MenuSchema['UpdateMenuRoleInput']) => read(menuApi.PUT('/api/v1/menu/tenants/{tenantId}/roles/{roleId}', {
    params: { path: { tenantId, roleId }, header: await csrfHeader() }, body,
  })),
  staff: (tenantId: string, signal: AbortSignal) => read(api.GET('/api/v1/restaurant/tenants/{tenantId}/staff', {
    params: { path: { tenantId } }, signal,
  })),
  updateStaff: async (tenantId: string, userId: string, body: MemberUpdate) => read(api.PUT('/api/v1/restaurant/tenants/{tenantId}/staff/{userId}', {
    params: { path: { tenantId, userId }, header: await csrfHeader() }, body,
  })),
  removeStaff: (tenantId: string, userId: string, version: number) => write((header) => api.DELETE('/api/v1/restaurant/tenants/{tenantId}/staff/{userId}', {
    params: { path: { tenantId, userId }, query: { version }, header },
  })),
  invitations: (tenantId: string, signal: AbortSignal) => read(api.GET('/api/v1/restaurant/tenants/{tenantId}/invitations', {
    params: { path: { tenantId } }, signal,
  })),
  invite: async (tenantId: string, body: InviteInput) => read(api.POST('/api/v1/restaurant/tenants/{tenantId}/invitations', {
    params: { path: { tenantId }, header: await csrfHeader() }, body,
  })),
  revoke: (tenantId: string, invitationId: string) => write((header) => api.DELETE('/api/v1/restaurant/tenants/{tenantId}/invitations/{invitationId}', {
    params: { path: { tenantId, invitationId }, header },
  })),
  accept: async (body: Schema['AcceptRestaurantInvitationInput']) => read(api.POST('/api/v1/restaurant/invitations/accept', {
    params: { header: await csrfHeader() }, body,
  })),
  register: async (body: Schema['RegisterRestaurantInvitationInput']) => read(api.POST('/api/v1/restaurant/invitations/register', {
    params: { header: await csrfHeader() }, body,
  })),
};
