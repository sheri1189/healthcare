import { ApiError } from '@/lib/api';

import { useSession } from '../session';

const mockApiRequest = jest.fn();
const mockSignOut = jest.fn(() => Promise.resolve({ error: null }));
let authListener: ((event: string, session: unknown) => void) | null = null;

jest.mock('@/lib/api', () => {
  const actual = jest.requireActual<typeof import('@/lib/api')>('@/lib/api');
  return { ...actual, apiRequest: (...args: unknown[]) => mockApiRequest(...args) };
});
jest.mock('@/lib/supabase', () => ({
  getSupabase: () => ({
    auth: {
      signOut: mockSignOut,
      onAuthStateChange: (callback: (event: string, session: unknown) => void) => {
        authListener = callback;
        return { data: { subscription: { unsubscribe: jest.fn() } } };
      },
    },
  }),
}));

const session = { user: { id: 'user-1' }, access_token: 't' };
const me = {
  id: 'user-1',
  email: 'a@b.co',
  role: 'patient',
  language: 'en',
  theme: 'system',
  status: 'active',
  age_confirmed_at: '2026-01-01T00:00:00Z',
};

const flush = () => new Promise((resolve) => setTimeout(resolve, 5));

beforeEach(() => {
  mockApiRequest.mockReset();
  mockSignOut.mockClear();
  globalThis.localStorage.clear();
  useSession.setState({ status: 'loading', session: null, me: null, pendingEmail: null });
  useSession.getState().start();
});

describe('session store', () => {
  it('becomes signedOut when there is no session', () => {
    authListener?.('INITIAL_SESSION', null);
    expect(useSession.getState().status).toBe('signedOut');
  });

  it('becomes ready when the account exists', async () => {
    mockApiRequest.mockResolvedValue(me);
    authListener?.('SIGNED_IN', session);
    await flush();
    expect(useSession.getState().status).toBe('ready');
    expect(useSession.getState().me?.id).toBe('user-1');
  });

  it('asks for onboarding when the account row is missing', async () => {
    mockApiRequest.mockRejectedValue(new ApiError(404, 'not_onboarded', 'x'));
    authListener?.('SIGNED_IN', session);
    await flush();
    expect(useSession.getState().status).toBe('needsOnboarding');
  });

  it('uses the cached account when the server cannot be reached', async () => {
    mockApiRequest.mockResolvedValueOnce(me);
    authListener?.('SIGNED_IN', session);
    await flush();
    mockApiRequest.mockRejectedValue(new ApiError(0, 'network', 'x'));
    await useSession.getState().refreshMe();
    expect(useSession.getState().status).toBe('ready');
  });

  it('reports unreachable when offline with no cache', async () => {
    mockApiRequest.mockRejectedValue(new ApiError(0, 'network', 'x'));
    authListener?.('SIGNED_IN', session);
    await flush();
    expect(useSession.getState().status).toBe('unreachable');
  });

  it('signs out on 401', async () => {
    mockApiRequest.mockRejectedValue(new ApiError(401, 'unauthorized', 'x'));
    authListener?.('SIGNED_IN', session);
    await flush();
    expect(useSession.getState().status).toBe('signedOut');
    expect(mockSignOut).toHaveBeenCalled();
  });

  it('onboards and becomes ready', async () => {
    useSession.setState({ session: session as never, status: 'needsOnboarding' });
    mockApiRequest.mockResolvedValue(me);
    await useSession.getState().completeOnboarding();
    expect(mockApiRequest).toHaveBeenCalledWith(
      '/me/onboard',
      expect.objectContaining({ method: 'POST' }),
    );
    expect(useSession.getState().status).toBe('ready');
  });

  it('clears everything on sign out', async () => {
    useSession.setState({ session: session as never, me: me as never, status: 'ready' });
    await useSession.getState().signOut();
    expect(useSession.getState().status).toBe('signedOut');
    expect(useSession.getState().me).toBeNull();
  });
});
