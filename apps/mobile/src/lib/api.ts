import { API_BASE_URL, API_PREFIX } from '@/config/app';
import { getSupabase } from '@/lib/supabase';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export const isApiConfigured = (): boolean => API_BASE_URL.length > 0;

const REQUEST_TIMEOUT_MS = 8000;

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export type RequestOptions = {
  method?: HttpMethod;
  body?: unknown;
  form?: FormData;
  signal?: AbortSignal;
  timeoutMs?: number;
  authenticated?: boolean;
};

const readErrorBody = async (response: Response): Promise<{ code: string; message: string }> => {
  try {
    const body: unknown = await response.json();
    if (body && typeof body === 'object') {
      const record = body as Record<string, unknown>;
      return {
        code: typeof record.code === 'string' ? record.code : 'error',
        message: typeof record.message === 'string' ? record.message : 'Request failed',
      };
    }
  } catch {
    return { code: 'error', message: 'Request failed' };
  }
  return { code: 'error', message: 'Request failed' };
};

const readAccessToken = async (refresh: boolean): Promise<string | null> => {
  const supabase = getSupabase();
  if (!supabase) {
    return null;
  }
  if (refresh) {
    const { data } = await supabase.auth.refreshSession();
    return data.session?.access_token ?? null;
  }
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
};

const send = async (
  path: string,
  options: RequestOptions,
  token: string | null,
): Promise<Response> => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? REQUEST_TIMEOUT_MS);
  const outer = options.signal;
  const forwardAbort = () => controller.abort();
  outer?.addEventListener('abort', forwardAbort);

  const headers: Record<string, string> = { Accept: 'application/json' };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  let body: BodyInit | undefined;
  if (options.form) {
    body = options.form;
  } else if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(options.body);
  }

  try {
    return await fetch(`${API_BASE_URL}${API_PREFIX}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body,
      signal: controller.signal,
    });
  } catch {
    throw new ApiError(0, 'network', 'Network request failed');
  } finally {
    clearTimeout(timer);
    outer?.removeEventListener('abort', forwardAbort);
  }
};

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  if (!isApiConfigured()) {
    throw new ApiError(0, 'not_configured', 'API address is not set');
  }

  const authenticated = options.authenticated ?? true;
  let token: string | null = null;
  if (authenticated) {
    token = await readAccessToken(false);
    if (!token) {
      throw new ApiError(401, 'unauthorized', 'Sign in again to continue');
    }
  }

  let response = await send(path, options, token);
  if (response.status === 401 && authenticated) {
    const refreshed = await readAccessToken(true);
    if (refreshed) {
      response = await send(path, options, refreshed);
    }
  }

  if (!response.ok) {
    const { code, message } = await readErrorBody(response);
    throw new ApiError(response.status, code, message);
  }
  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}

export async function apiGet(path: string, options: RequestOptions = {}): Promise<unknown> {
  return apiRequest<unknown>(path, { ...options, authenticated: false });
}

export async function apiDownload(path: string): Promise<Uint8Array> {
  if (!isApiConfigured()) {
    throw new ApiError(0, 'not_configured', 'API address is not set');
  }
  let token = await readAccessToken(false);
  if (!token) {
    throw new ApiError(401, 'unauthorized', 'Sign in again to continue');
  }
  let response = await send(path, { timeoutMs: 30_000 }, token);
  if (response.status === 401) {
    token = await readAccessToken(true);
    if (token) {
      response = await send(path, { timeoutMs: 30_000 }, token);
    }
  }
  if (!response.ok) {
    const { code, message } = await readErrorBody(response);
    throw new ApiError(response.status, code, message);
  }
  return new Uint8Array(await response.arrayBuffer());
}
