export type IdentityApp = 'portal' | 'globalAdmin';

export type SessionState =
  | { kind: 'loading' | 'anonymous' | 'error' }
  | ({ kind: 'signedIn'; displayName: string | null } | { kind: 'denied' })
    & { signingOut?: boolean; signOutFailed?: boolean };

export interface IdentityApi {
  getSession(signal: AbortSignal): Promise<{ authenticated: boolean; displayName: string | null }>;
  getAccess(app: IdentityApp, signal: AbortSignal): Promise<number>;
  getCsrfToken(signal: AbortSignal): Promise<string>;
  endSession(requestToken: string, signal: AbortSignal): Promise<number>;
}

export class IdentitySession {
  private readonly controller = new AbortController();
  private state: SessionState = { kind: 'loading' };
  private busy = false;

  constructor(
    private readonly app: IdentityApp,
    private readonly api: IdentityApi,
    private readonly update: (state: SessionState) => void,
  ) {}

  async load(): Promise<void> {
    if (this.busy || this.controller.signal.aborted) {
      return;
    }

    this.busy = true;
    this.setState({ kind: 'loading' });
    const signal = this.controller.signal;
    try {
      const session = await this.api.getSession(signal);
      if (!session.authenticated) {
        this.setState({ kind: 'anonymous' });
        return;
      }

      const status = await this.api.getAccess(this.app, signal);
      switch (status) {
        case 204:
          this.setState({ kind: 'signedIn', displayName: session.displayName });
          break;
        case 401:
          this.setState({ kind: 'anonymous' });
          break;
        case 403:
          this.setState({ kind: 'denied' });
          break;
        default:
          this.setState({ kind: 'error' });
      }
    } catch {
      this.setState({ kind: 'error' });
    } finally {
      this.busy = false;
    }
  }

  async signOut(): Promise<void> {
    if (this.busy || this.controller.signal.aborted
      || (this.state.kind !== 'signedIn' && this.state.kind !== 'denied')) {
      return;
    }

    const previous = this.state;
    this.busy = true;
    this.setState({ ...previous, signingOut: true, signOutFailed: false });
    const signal = this.controller.signal;
    try {
      const token = await this.api.getCsrfToken(signal);
      const status = await this.api.endSession(token, signal);
      if (status !== 204 && status !== 401) {
        throw new Error('Could not end the session');
      }
      this.setState({ kind: 'anonymous' });
    } catch {
      this.setState({ ...previous, signingOut: false, signOutFailed: true });
    } finally {
      this.busy = false;
    }
  }

  destroy(): void {
    this.controller.abort();
  }

  private setState(state: SessionState): void {
    if (!this.controller.signal.aborted) {
      this.state = state;
      this.update(state);
    }
  }
}
