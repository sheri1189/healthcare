import { ApiError, apiRequest } from '../api';

const mockGetSession = jest.fn();
const mockRefreshSession = jest.fn();

jest.mock('@/config/app', () => ({ API_BASE_URL: 'http://api.test', API_PREFIX: '/api/v1' }));
jest.mock('@/lib/supabase', () => ({
  getSupabase: () => ({
    auth: { getSession: mockGetSession, refreshSession: mockRefreshSession },
  }),
}));

const respond = (status: number, body: unknown = {}): Response =>
  ({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  }) as Response;

const fetchMock = jest.fn();

beforeEach(() => {
  fetchMock.mockReset();
  mockGetSession.mockReset();
  mockRefreshSession.mockReset();
  globalThis.fetch = fetchMock as unknown as typeof fetch;
  mockGetSession.mockResolvedValue({ data: { session: { access_token: 'old' } } });
});

describe('apiRequest', () => {
  it('sends the bearer token and JSON body', async () => {
    fetchMock.mockResolvedValue(respond(200, { ok: true }));
    const result = await apiRequest<{ ok: boolean }>('/me/onboard', {
      method: 'POST',
      body: { a: 1 },
    });
    expect(result).toEqual({ ok: true });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('http://api.test/api/v1/me/onboard');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer old');
    expect(init.body).toBe('{"a":1}');
  });

  it('refreshes once on 401 and retries', async () => {
    mockRefreshSession.mockResolvedValue({ data: { session: { access_token: 'new' } } });
    fetchMock.mockResolvedValueOnce(respond(401)).mockResolvedValueOnce(respond(200, { ok: 1 }));
    await expect(apiRequest('/me')).resolves.toEqual({ ok: 1 });
    const retry = fetchMock.mock.calls[1] as [string, RequestInit];
    expect((retry[1].headers as Record<string, string>).Authorization).toBe('Bearer new');
  });

  it('throws typed errors from the error body', async () => {
    fetchMock.mockResolvedValue(respond(404, { code: 'not_onboarded', message: 'x' }));
    await expect(apiRequest('/me')).rejects.toMatchObject({
      status: 404,
      code: 'not_onboarded',
    });
  });

  it('reports network failures with status 0', async () => {
    fetchMock.mockRejectedValue(new Error('offline'));
    await expect(apiRequest('/me')).rejects.toBeInstanceOf(ApiError);
    await expect(apiRequest('/me')).rejects.toMatchObject({ status: 0, code: 'network' });
  });

  it('refuses to call authenticated routes without a session', async () => {
    mockGetSession.mockResolvedValue({ data: { session: null } });
    await expect(apiRequest('/me')).rejects.toMatchObject({ status: 401 });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('can call public routes without a token', async () => {
    fetchMock.mockResolvedValue(respond(200, { status: 'ok' }));
    await apiRequest('/health', { authenticated: false });
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect((init.headers as Record<string, string>).Authorization).toBeUndefined();
  });
});
