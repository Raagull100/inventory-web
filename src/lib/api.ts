import type { BackendErrorPayload } from '@/types/api';

export const TOKEN_STORAGE_KEY = 'inventory_auth_token';

function trimTrailingSlashes(value: string): string {
  let end = value.length;
  while (end > 0 && value.charAt(end - 1) === '/') {
    end -= 1;
  }
  return value.slice(0, end);
}

export function getApiBaseUrl(): string {
  const configuredValue = process.env.NEXT_PUBLIC_API_URL?.trim();
  const configured = configuredValue ? trimTrailingSlashes(configuredValue) : undefined;
  if (configured) {
    return configured;
  }
  if (process.env.NODE_ENV === 'production') {
    throw new ApiError(
      500,
      'MISSING_API_URL',
      'NEXT_PUBLIC_API_URL is not configured for production.'
    );
  }
  return 'http://localhost:4000';
}

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

type UnauthorizedHandler = (requestToken: string | null) => void;
let onUnauthorized: UnauthorizedHandler | null = null;

export function setUnauthorizedHandler(handler: UnauthorizedHandler | null): void {
  onUnauthorized = handler;
}

export function getStoredToken(): string | null {
  if (typeof window === 'undefined') {
    return null;
  }
  return window.localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredToken(token: string | null): void {
  if (typeof window === 'undefined') {
    return;
  }
  if (token) {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

export interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  skipAuth?: boolean;
  skipUnauthorizedHandler?: boolean;
  dedupe?: boolean;
}

export function isAbortError(err: unknown): boolean {
  return (
    (err instanceof DOMException && err.name === 'AbortError') ||
    (typeof err === 'object' && err !== null && (err as { name?: string }).name === 'AbortError')
  );
}

const inFlightGets = new Map<string, Promise<unknown>>();

export function clearGetDedupeCache(): void {
  inFlightGets.clear();
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const {
    body,
    skipAuth = false,
    skipUnauthorizedHandler = false,
    dedupe = true,
    headers,
    ...rest
  } = options;
  const method = (rest.method ?? 'GET').toUpperCase();
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const baseUrl = getApiBaseUrl();
  const url = `${baseUrl}${normalizedPath}`;

  const requestToken = !skipAuth ? getStoredToken() : null;
  const cacheKey = `${requestToken ?? ''}::${url}`;

  if (method !== 'GET') {
    inFlightGets.clear();
  }

  const shouldDedupe = method === 'GET' && dedupe !== false && !rest.signal && !skipAuth;

  if (shouldDedupe) {
    const existing = inFlightGets.get(cacheKey);
    if (existing !== undefined) {
      return existing as Promise<T>;
    }
  }

  const execute = async (): Promise<T> => {
    const requestHeaders = new Headers(headers);
    if (body !== undefined && !requestHeaders.has('Content-Type')) {
      requestHeaders.set('Content-Type', 'application/json');
    }

    if (!skipAuth) {
      if (requestToken) {
        requestHeaders.set('Authorization', `Bearer ${requestToken}`);
      }
    }

    const response = await fetch(url, {
      ...rest,
      headers: requestHeaders,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });

    if (!response.ok) {
      let parsed: BackendErrorPayload | null = null;
      try {
        parsed = (await response.json()) as BackendErrorPayload;
      } catch {
        parsed = null;
      }

      const code = parsed?.error?.code || 'HTTP_ERROR';
      const message = parsed?.error?.message || `Request failed with status ${response.status}`;
      const details = parsed?.error?.details;

      if (response.status === 401 && !skipUnauthorizedHandler) {
        onUnauthorized?.(requestToken);
      }

      throw new ApiError(response.status, code, message, details);
    }

    if (response.status === 204) {
      return undefined as T;
    }

    return (await response.json()) as T;
  };

  if (shouldDedupe) {
    const promise = execute().finally(() => {
      if (inFlightGets.get(cacheKey) === promise) {
        inFlightGets.delete(cacheKey);
      }
    });
    inFlightGets.set(cacheKey, promise);
    return promise;
  }

  return execute();
}
