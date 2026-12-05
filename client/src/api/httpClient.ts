const API_BASE_URL =
  ((import.meta as unknown as { env?: Record<string, string> }).env?.VITE_API_BASE_URL ||
    'http://localhost:4000/api/v1').replace(/\/$/, '');

const DEFAULT_TIMEOUT_MS = 15000;
const SESSION_CACHE_KEY = 'briefloop_http_session';

export class HttpApiError extends Error {
  status: number;
  code: string;
  details?: unknown;
  retryAfterSeconds?: number;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'HttpApiError';
    this.status = status;
    this.code = code;
    this.details = details;
    if (details && typeof details === 'object' && 'retryAfterSeconds' in details) {
      this.retryAfterSeconds = Number((details as { retryAfterSeconds: number }).retryAfterSeconds);
    }
  }
}

let memoryAccessToken: string | null = null;
let memoryCsrfToken: string | null = null;
let refreshPromise: Promise<boolean> | null = null;

export function getApiBaseUrl(): string {
  return API_BASE_URL;
}

export function setHttpAuthTokens(accessToken?: string | null, csrfToken?: string | null): void {
  if (accessToken !== undefined) memoryAccessToken = accessToken;
  if (csrfToken !== undefined) memoryCsrfToken = csrfToken;
}

export function clearHttpAuthTokens(): void {
  memoryAccessToken = null;
  memoryCsrfToken = null;
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem(SESSION_CACHE_KEY);
    }
  } catch {
    // ignore
  }
}

export function cacheHttpSession(session: unknown | null): void {
  try {
    if (typeof sessionStorage === 'undefined') return;
    if (session) {
      sessionStorage.setItem(SESSION_CACHE_KEY, JSON.stringify(session));
    } else {
      sessionStorage.removeItem(SESSION_CACHE_KEY);
    }
  } catch {
    // ignore
  }
}

export function readCachedHttpSession<T>(): T | null {
  try {
    if (typeof sessionStorage === 'undefined') return null;
    const raw = sessionStorage.getItem(SESSION_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as T & { expiresAt?: string };
    if (parsed?.expiresAt && new Date(parsed.expiresAt).getTime() <= Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${escaped}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

async function doRefreshToken(): Promise<boolean> {
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
      });
      if (!res.ok) {
        clearHttpAuthTokens();
        return false;
      }
      const json = (await res.json()) as {
        success: boolean;
        data?: { session?: unknown; accessToken?: string; csrfToken?: string };
      };
      if (json.success && json.data) {
        setHttpAuthTokens(json.data.accessToken ?? null, json.data.csrfToken ?? null);
        if (json.data.session) cacheHttpSession(json.data.session);
        return true;
      }
      return false;
    } catch {
      return false;
    } finally {
      refreshPromise = null;
    }
  })();
  return refreshPromise;
}

export interface HttpRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  formData?: FormData;
  timeoutMs?: number;
  skipAuthRefresh?: boolean;
}

export async function httpRequest<T>(
  path: string,
  options: HttpRequestOptions = {}
): Promise<T> {
  const method = options.method || 'GET';
  const isSafe = method === 'GET';
  const maxAttempts = isSafe ? 2 : 1;
  const timeoutMs = options.timeoutMs ?? (options.formData ? 60000 : DEFAULT_TIMEOUT_MS);

  let lastError: unknown = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const headers: Record<string, string> = {};
      if (!options.formData) {
        headers['Content-Type'] = 'application/json';
      }
      if (memoryAccessToken) {
        headers['Authorization'] = `Bearer ${memoryAccessToken}`;
      }
      if (!isSafe) {
        const csrf = readCookie('briefloop_csrf') || memoryCsrfToken;
        if (csrf) {
          headers['X-CSRF-Token'] = csrf;
        }
      }

      const res = await fetch(`${API_BASE_URL}${path}`, {
        method,
        credentials: 'include',
        headers,
        body: options.formData
          ? options.formData
          : options.body !== undefined
            ? JSON.stringify(options.body)
            : undefined,
        signal: controller.signal,
      });

      clearTimeout(timer);

      if (res.status === 401 && !options.skipAuthRefresh && !path.startsWith('/auth/')) {
        const refreshed = await doRefreshToken();
        if (refreshed) {
          return httpRequest<T>(path, { ...options, skipAuthRefresh: true });
        }
      }

      const contentType = res.headers.get('content-type') || '';
      const isJson = contentType.includes('application/json');
      const payload = isJson ? await res.json() : null;

      if (!res.ok) {
        const errCode = payload?.error?.code || `HTTP_${res.status}`;
        const errMsg = payload?.error?.message || res.statusText || 'Request failed';
        const errDetails = payload?.error?.details;

        if (res.status >= 500 && isSafe && attempt < maxAttempts) {
          await new Promise((r) => setTimeout(r, 250));
          continue;
        }
        throw new HttpApiError(res.status, errCode, errMsg, errDetails);
      }

      if (payload && typeof payload === 'object' && 'success' in payload && 'data' in payload) {
        return payload.data as T;
      }
      return payload as T;
    } catch (err) {
      clearTimeout(timer);
      lastError = err;
      if (err instanceof HttpApiError) throw err;
      if (err instanceof Error && err.name === 'AbortError') {
        throw new Error('Request timed out. Please check your connection and try again.');
      }
      if (isSafe && attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 250));
        continue;
      }
      throw err;
    }
  }

  throw lastError instanceof Error ? lastError : new Error('Network request failed.');
}
