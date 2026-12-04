import createClient from 'openapi-fetch';
import type { paths as FoundationPaths } from '../../../shared/foundation-api.generated';
import type { paths } from '../../../shared/saas-api.generated';
import { SaasRequestError } from '../../../shared/saas/saas-ui';

const options = { credentials: 'same-origin', cache: 'no-store' } as const;
const foundation = createClient<FoundationPaths>(options);
export const saas = createClient<paths>(options);

export async function read<T>(request: Promise<{ data?: T; response: Response }>): Promise<T> {
  const { data, response } = await request;
  if (!response.ok || data === undefined) throw new SaasRequestError(response.status);
  return data;
}

export async function csrfHeader(): Promise<{ 'X-CSRF-TOKEN': string }> {
  const csrf = await read(foundation.GET('/api/v1/session/csrf'));
  return { 'X-CSRF-TOKEN': csrf.requestToken };
}

export async function write(
  request: (header: { 'X-CSRF-TOKEN': string }) => Promise<{ response: Response }>,
): Promise<void> {
  const { response } = await request(await csrfHeader());
  if (!response.ok) throw new SaasRequestError(response.status);
}
