import { API_BASE_URL, API_PREFIX } from '@/config/app';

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

type RequestOptions = {
  signal?: AbortSignal;
  timeoutMs?: number;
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

export async function apiGet(path: string, options: RequestOptions = {}): Promise<unknown> {
  if (!isApiConfigured()) {
    throw new ApiError(0, 'not_configured', 'API address is not set');
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? REQUEST_TIMEOUT_MS);
  const outer = options.signal;
  const forwardAbort = () => controller.abort();
  outer?.addEventListener('abort', forwardAbort);

  try {
    const response = await fetch(`${API_BASE_URL}${API_PREFIX}${path}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!response.ok) {
      const { code, message } = await readErrorBody(response);
      throw new ApiError(response.status, code, message);
    }
    return await response.json();
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    throw new ApiError(0, 'network', 'Network request failed');
  } finally {
    clearTimeout(timer);
    outer?.removeEventListener('abort', forwardAbort);
  }
}
