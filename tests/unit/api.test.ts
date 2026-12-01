import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ApiError,
  apiRequest,
  getStoredToken,
  setStoredToken,
  setUnauthorizedHandler,
  TOKEN_STORAGE_KEY,
} from '@/lib/api';

describe('apiRequest', () => {
  beforeEach(() => {
    window.localStorage.clear();
    setUnauthorizedHandler(null);
    vi.restoreAllMocks();
  });

  afterEach(() => {
    setUnauthorizedHandler(null);
  });

  it('attaches Bearer token from localStorage and serializes JSON body', async () => {
    setStoredToken('test-jwt-token');
    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    const data = await apiRequest<{ ok: boolean }>('/auth/me', {
      method: 'POST',
      body: { ping: 1 },
    });

    expect(data).toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toMatch(/\/auth\/me$/);
    const headers = init.headers as Headers;
    expect(headers.get('Authorization')).toBe('Bearer test-jwt-token');
    expect(headers.get('Content-Type')).toBe('application/json');
    expect(init.body).toBe(JSON.stringify({ ping: 1 }));
  });

  it('omits Authorization header when skipAuth is true', async () => {
    setStoredToken('secret-token');
    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response(JSON.stringify({ token: 'new' }), { status: 200 })
    );
    vi.stubGlobal('fetch', fetchMock);

    await apiRequest('/auth/login', {
      method: 'POST',
      body: { email: 'a@b.com', password: 'pw' },
      skipAuth: true,
    });

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const headers = init.headers as Headers;
    expect(headers.get('Authorization')).toBeNull();
  });

  it('throws structured ApiError and invokes unauthorized handler on 401', async () => {
    const onUnauth = vi.fn();
    setUnauthorizedHandler(onUnauth);
    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          error: {
            code: 'UNAUTHORIZED',
            message: 'Invalid or expired token',
            details: { reason: 'expired' },
          },
        }),
        { status: 401 }
      )
    );
    vi.stubGlobal('fetch', fetchMock);

    await expect(apiRequest('/auth/me')).rejects.toMatchObject({
      name: 'ApiError',
      status: 401,
      code: 'UNAUTHORIZED',
      message: 'Invalid or expired token',
      details: { reason: 'expired' },
    });
    expect(onUnauth).toHaveBeenCalledTimes(1);
  });

  it('skips unauthorized handler when skipUnauthorizedHandler is true', async () => {
    const onUnauth = vi.fn();
    setUnauthorizedHandler(onUnauth);
    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response(
        JSON.stringify({ error: { code: 'INVALID_CREDENTIALS', message: 'Bad login' } }),
        { status: 401 }
      )
    );
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      apiRequest('/auth/login', { method: 'POST', skipUnauthorizedHandler: true })
    ).rejects.toBeInstanceOf(ApiError);
    expect(onUnauth).not.toHaveBeenCalled();
  });

  it('manages token in localStorage', () => {
    expect(getStoredToken()).toBeNull();
    setStoredToken('abc');
    expect(window.localStorage.getItem(TOKEN_STORAGE_KEY)).toBe('abc');
    setStoredToken(null);
    expect(getStoredToken()).toBeNull();
  });

  it('throws MISSING_API_URL in production when NEXT_PUBLIC_API_URL is unset', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('NEXT_PUBLIC_API_URL', '');

    try {
      await expect(apiRequest('/auth/me')).rejects.toMatchObject({
        code: 'MISSING_API_URL',
        status: 500,
      });
    } finally {
      vi.unstubAllEnvs();
    }
  });
});
