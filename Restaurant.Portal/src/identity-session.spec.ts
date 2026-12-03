import { describe, expect, it, vi } from 'vitest';
import { IdentitySession, type IdentityApi, type SessionState } from '../../shared/identity-session';

function createSession(status: number) {
  const api = {
    getSession: vi.fn<IdentityApi['getSession']>().mockResolvedValue({
      authenticated: true,
      displayName: 'Test employee',
    }),
    getAccess: vi.fn<IdentityApi['getAccess']>().mockResolvedValue(status),
    getCsrfToken: vi.fn<IdentityApi['getCsrfToken']>().mockResolvedValue('test-request-token'),
    endSession: vi.fn<IdentityApi['endSession']>().mockResolvedValue(204),
  };
  const update = vi.fn<(state: SessionState) => void>();
  return { api, update, session: new IdentitySession('portal', api, update) };
}

describe('Portal session', () => {
  it('shows sign-in without checking authorization for an anonymous guest', async () => {
    const { api, session, update } = createSession(204);
    api.getSession.mockResolvedValue({ authenticated: false, displayName: null });

    await session.load();

    expect(update).toHaveBeenLastCalledWith({ kind: 'anonymous' });
    expect(api.getAccess).not.toHaveBeenCalled();
  });

  it('shows the name only after access is granted', async () => {
    const { api, session, update } = createSession(204);

    await session.load();

    expect(api.getAccess).toHaveBeenCalledWith('portal', expect.any(AbortSignal));
    expect(update).toHaveBeenLastCalledWith({ kind: 'signedIn', displayName: 'Test employee' });
  });

  it('does not expose the name after access is denied', async () => {
    const { session, update } = createSession(403);

    await session.load();

    expect(update).toHaveBeenLastCalledWith({ kind: 'denied' });
  });

  it('returns to sign-in if the server revoked the session', async () => {
    const { session, update } = createSession(401);

    await session.load();

    expect(update).toHaveBeenLastCalledWith({ kind: 'anonymous' });
  });

  it('gets a CSRF token before sending the sign-out request', async () => {
    const { api, session, update } = createSession(204);
    await session.load();

    await session.signOut();

    expect(api.getCsrfToken).toHaveBeenCalledOnce();
    expect(api.endSession).toHaveBeenCalledWith('test-request-token', expect.any(AbortSignal));
    expect(update).toHaveBeenLastCalledWith({ kind: 'anonymous' });
  });

  it('lets a denied account end its session', async () => {
    const { api, session, update } = createSession(403);
    await session.load();

    await session.signOut();

    expect(api.endSession).toHaveBeenCalledOnce();
    expect(update).toHaveBeenLastCalledWith({ kind: 'anonymous' });
  });

  it('returns a retry state while sign-out is unconfirmed', async () => {
    const { api, session, update } = createSession(204);
    api.endSession.mockResolvedValue(503);
    await session.load();

    await session.signOut();

    expect(update).toHaveBeenLastCalledWith(expect.objectContaining({ signOutFailed: true }));
  });
});
