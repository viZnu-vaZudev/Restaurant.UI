import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { IdentityApi } from '../../shared/identity-session';
import { IdentityHome } from './identity-home';
import { IDENTITY_API } from './identity-api';

const identityApi = {
  getSession: vi.fn<IdentityApi['getSession']>(),
  getAccess: vi.fn<IdentityApi['getAccess']>(),
  getCsrfToken: vi.fn<IdentityApi['getCsrfToken']>(),
  endSession: vi.fn<IdentityApi['endSession']>(),
} satisfies IdentityApi;

describe('Global administration home', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    history.replaceState(null, '', '/global-admin/?view=plans');
    TestBed.configureTestingModule({ providers: [{ provide: IDENTITY_API, useValue: identityApi }] });
  });

  it('links anonymous visitors to the Global Admin sign-in', async () => {
    identityApi.getSession.mockResolvedValue({ authenticated: false, displayName: null });
    const fixture = TestBed.createComponent(IdentityHome);
    await fixture.whenStable();
    const link: HTMLAnchorElement | null = fixture.nativeElement.querySelector('a[href^="/api/v1/session/login"]');

    const url = new URL(link!.href);
    expect(url.searchParams.get('app')).toBe('globalAdmin');
    expect(url.searchParams.get('returnUrl')).toBe('/global-admin/?view=plans');
  });

  it('checks application access and does not show account details when access is denied', async () => {
    identityApi.getSession.mockResolvedValue({ authenticated: true, displayName: 'Test employee' });
    identityApi.getAccess.mockResolvedValue(403);
    const fixture = TestBed.createComponent(IdentityHome);
    await fixture.whenStable();

    expect(identityApi.getAccess).toHaveBeenCalledWith('globalAdmin', expect.any(AbortSignal));
    expect(fixture.nativeElement.querySelector('[role="alert"]')?.textContent).toContain('does not have access');
    expect(fixture.nativeElement.textContent).not.toContain('Test employee');
  });

  it('focuses the next sign-in action after successful sign-out', async () => {
    identityApi.getSession.mockResolvedValue({ authenticated: true, displayName: 'Test admin' });
    identityApi.getAccess.mockResolvedValue(204);
    identityApi.getCsrfToken.mockResolvedValue('test-request-token');
    identityApi.endSession.mockResolvedValue(204);
    const fixture = TestBed.createComponent(IdentityHome);
    await fixture.whenStable();
    const button: HTMLButtonElement = fixture.nativeElement.querySelector('[aria-label="Session"] button');

    button.focus();
    button.click();
    await fixture.whenStable();

    expect(button.ownerDocument.activeElement).toBe(fixture.nativeElement.querySelector('a[href^="/api/v1/session/login"]'));
  });
});
