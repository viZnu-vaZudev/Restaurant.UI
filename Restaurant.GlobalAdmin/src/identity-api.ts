import { InjectionToken } from '@angular/core';
import createClient from 'openapi-fetch';
import type { IdentityApi } from '../../shared/identity-session';
import type { paths } from '../../shared/foundation-api.generated';

const client = createClient<paths>({ credentials: 'same-origin', cache: 'no-store' });

const identityApi: IdentityApi = {
  async getSession(signal) {
    const { data } = await client.GET('/api/v1/session', { signal });
    if (!data || typeof data.authenticated !== 'boolean'
      || (data.displayName !== null && typeof data.displayName !== 'string')) {
      throw new Error('The session response is unavailable');
    }
    return data;
  },
  async getAccess(app, signal) {
    const { response } = await client.GET('/api/v1/session/access', { signal, params: { query: { app } } });
    return response.status;
  },
  async getCsrfToken(signal) {
    const { data } = await client.GET('/api/v1/session/csrf', { signal });
    if (!data || typeof data.requestToken !== 'string' || !data.requestToken) {
      throw new Error('The anti-forgery token is unavailable');
    }
    return data.requestToken;
  },
  async endSession(requestToken, signal) {
    const { response } = await client.POST('/api/v1/session/logout', {
      signal,
      params: { header: { 'X-CSRF-TOKEN': requestToken } },
    });
    return response.status;
  },
};

export const IDENTITY_API = new InjectionToken<IdentityApi>('Foundation identity API', {
  providedIn: 'root',
  factory: () => identityApi,
});
