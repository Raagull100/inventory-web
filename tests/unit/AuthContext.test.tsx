import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { clearGetDedupeCache, getStoredToken, setStoredToken } from '@/lib/api';

const replaceMock = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: replaceMock }),
}));

function AuthProbe() {
  const { user, isLoading, authError, login, logout, retrySession } = useAuth();
  return (
    <div>
      <span data-testid="loading">{String(isLoading)}</span>
      <span data-testid="user">{user ? `${user.email}:${user.role}` : 'none'}</span>
      <span data-testid="auth-error">{authError ?? 'none'}</span>
      <button type="button" onClick={() => void login('admin@inventory.local', 'Admin@123')}>
        DoLogin
      </button>
      <button type="button" onClick={logout}>
        DoLogout
      </button>
      <button type="button" onClick={() => void retrySession()}>
        DoRetry
      </button>
    </div>
  );
}

describe('AuthContext', () => {
  beforeEach(() => {
    window.localStorage.clear();
    clearGetDedupeCache();
    replaceMock.mockReset();
    vi.restoreAllMocks();
  });

  it('finishes loading with no user when no token is stored', async () => {
    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('loading')).toHaveTextContent('false');
    });
    expect(screen.getByTestId('user')).toHaveTextContent('none');
  });

  it('hydrates user from GET /auth/me when token exists', async () => {
    setStoredToken('valid-token');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            user: { id: 'u1', name: 'Store Admin', email: 'admin@inventory.local', role: 'ADMIN' },
          }),
          { status: 200 }
        )
      )
    );

    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('loading')).toHaveTextContent('false');
    });
    expect(screen.getByTestId('user')).toHaveTextContent('admin@inventory.local:ADMIN');
  });

  it('clears invalid stored token when GET /auth/me fails', async () => {
    setStoredToken('expired-token');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({ error: { code: 'UNAUTHORIZED', message: 'Expired' } }), {
          status: 401,
        })
      )
    );

    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('loading')).toHaveTextContent('false');
    });
    expect(screen.getByTestId('user')).toHaveTextContent('none');
    expect(getStoredToken()).toBeNull();
    expect(screen.getByTestId('auth-error')).toHaveTextContent('none');
  });

  it('preserves token and sets recoverable authError on 500 or network outage, then recovers on retry', async () => {
    const user = userEvent.setup();
    setStoredToken('valid-token');
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ error: { code: 'INTERNAL_SERVER_ERROR', message: 'Database down' } }),
          { status: 500 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            user: { id: 'u1', name: 'Store Admin', email: 'admin@inventory.local', role: 'ADMIN' },
          }),
          { status: 200 }
        )
      );
    vi.stubGlobal('fetch', fetchMock);

    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('loading')).toHaveTextContent('false');
    });
    expect(screen.getByTestId('auth-error')).toHaveTextContent('Database down');
    expect(getStoredToken()).toBe('valid-token');
    expect(screen.getByTestId('user')).toHaveTextContent('none');

    await user.click(screen.getByText('DoRetry'));
    await waitFor(() => {
      expect(screen.getByTestId('user')).toHaveTextContent('admin@inventory.local:ADMIN');
    });
    expect(screen.getByTestId('auth-error')).toHaveTextContent('none');
  });

  it('ignores late /auth/me hydration response after logout', async () => {
    const user = userEvent.setup();
    setStoredToken('valid-token');

    let resolveMe!: (res: Response) => void;
    const pendingMe = new Promise<Response>((resolve) => {
      resolveMe = resolve;
    });
    vi.stubGlobal('fetch', vi.fn().mockReturnValueOnce(pendingMe));

    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>
    );

    await user.click(screen.getByText('DoLogout'));
    expect(getStoredToken()).toBeNull();
    expect(replaceMock).toHaveBeenCalledWith('/login');

    resolveMe(
      new Response(
        JSON.stringify({
          user: { id: 'u1', name: 'Store Admin', email: 'admin@inventory.local', role: 'ADMIN' },
        }),
        { status: 200 }
      )
    );

    await waitFor(() => {
      expect(screen.getByTestId('loading')).toHaveTextContent('false');
    });
    expect(screen.getByTestId('user')).toHaveTextContent('none');
    expect(getStoredToken()).toBeNull();
  });

  it('login stores token and logout clears session and redirects to /login', async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            token: 'fresh-jwt',
            user: { id: 'u1', name: 'Store Admin', email: 'admin@inventory.local', role: 'ADMIN' },
          }),
          { status: 200 }
        )
      )
    );

    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('loading')).toHaveTextContent('false');
    });

    await user.click(screen.getByText('DoLogin'));
    await waitFor(() => {
      expect(screen.getByTestId('user')).toHaveTextContent('admin@inventory.local:ADMIN');
    });
    expect(getStoredToken()).toBe('fresh-jwt');

    await user.click(screen.getByText('DoLogout'));
    expect(getStoredToken()).toBeNull();
    expect(screen.getByTestId('user')).toHaveTextContent('none');
    expect(replaceMock).toHaveBeenCalledWith('/login');
  });

  it('deduplicates concurrent GET /auth/me calls under React StrictMode', async () => {
    setStoredToken('strict-token');
    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          user: { id: 'u1', name: 'Store Admin', email: 'admin@inventory.local', role: 'ADMIN' },
        }),
        { status: 200 }
      )
    );
    vi.stubGlobal('fetch', fetchMock);

    render(
      <StrictMode>
        <AuthProvider>
          <AuthProbe />
        </AuthProvider>
      </StrictMode>
    );

    await waitFor(() => {
      expect(screen.getByTestId('loading')).toHaveTextContent('false');
    });
    expect(screen.getByTestId('user')).toHaveTextContent('admin@inventory.local:ADMIN');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
