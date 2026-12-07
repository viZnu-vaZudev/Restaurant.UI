import { InjectionToken } from '@angular/core';
import createClient from 'openapi-fetch';
import type { paths } from '../../shared/foundation-api.generated';

const client = createClient<paths>({ credentials: 'omit', cache: 'no-store' });

async function isDiningAvailable(signal: AbortSignal): Promise<boolean> {
  const { data } = await client.GET('/api/v1/foundation/status', { signal });
  return data?.status === 'ready' && data.apiVersion === 'v1';
}

export const DINING_AVAILABILITY = new InjectionToken<typeof isDiningAvailable>('Dining availability', {
  providedIn: 'root',
  factory: () => isDiningAvailable,
});

const menuClient = createClient<import('../../shared/menu-api.generated').paths>({ credentials: 'omit', cache: 'no-store' });
async function publicMenu(tenantId: string, branchId: string, signal: AbortSignal) {
  const { data, response } = await menuClient.GET('/api/v1/menu/tenants/{tenantId}/branches/{branchId}/public-catalog', {
    params: { path: { tenantId, branchId } }, signal,
  });
  if (!response.ok || !data) throw new Error('Menu unavailable');
  return data;
}
export const PUBLIC_MENU = new InjectionToken<typeof publicMenu>('Public menu', {
  providedIn: 'root', factory: () => publicMenu,
});
