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
