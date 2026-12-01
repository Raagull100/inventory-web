import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppShell } from '@/components/AppShell';
import { ThemeProvider } from '@/context/ThemeContext';

const replaceMock = vi.fn();
const logoutMock = vi.fn();
const retryMock = vi.fn();
let mockAuthState = {
  user: null as null | { id: string; name: string; email: string; role: 'ADMIN' | 'STAFF' },
  isLoading: false,
  authError: null as string | null,
  login: vi.fn(),
  logout: logoutMock,
  retrySession: retryMock,
};

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: replaceMock }),
  usePathname: () => '/',
}));

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => mockAuthState,
}));

describe('AppShell', () => {
  beforeEach(() => {
    replaceMock.mockReset();
    logoutMock.mockReset();
    retryMock.mockReset();
    mockAuthState = {
      user: null,
      isLoading: false,
      authError: null,
      login: vi.fn(),
      logout: logoutMock,
      retrySession: retryMock,
    };
  });

  it('redirects unauthenticated users to /login', () => {
    render(
      <ThemeProvider>
        <AppShell title="Dashboard">
          <div>Secret</div>
        </AppShell>
      </ThemeProvider>
    );

    expect(screen.getByTestId('auth-loading')).toBeInTheDocument();
    expect(replaceMock).toHaveBeenCalledWith('/login');
  });

  it('renders recoverable error with retry and sign out when authError is set', async () => {
    const user = userEvent.setup();
    mockAuthState.authError = 'Unable to verify session. Check your connection and retry.';

    render(
      <ThemeProvider>
        <AppShell title="Dashboard">
          <div>Secret</div>
        </AppShell>
      </ThemeProvider>
    );

    expect(screen.getByTestId('auth-error')).toHaveTextContent('Unable to verify session');
    expect(replaceMock).not.toHaveBeenCalled();

    await user.click(screen.getByTestId('auth-retry'));
    expect(retryMock).toHaveBeenCalledTimes(1);

    await user.click(screen.getByTestId('auth-signout'));
    expect(logoutMock).toHaveBeenCalledTimes(1);
  });

  it('renders navigation rail, role badge, and handles logout for ADMIN', async () => {
    const user = userEvent.setup();
    mockAuthState.user = {
      id: 'u1',
      name: 'Store Admin',
      email: 'admin@inventory.local',
      role: 'ADMIN',
    };

    render(
      <ThemeProvider>
        <AppShell title="Dashboard">
          <div data-testid="content">Ready</div>
        </AppShell>
      </ThemeProvider>
    );

    expect(screen.getByTestId('content')).toHaveTextContent('Ready');
    const avatar = screen.getByTestId('user-avatar');
    expect(avatar).toHaveAttribute('alt', 'ADMIN');
    expect(avatar).toHaveAttribute('src', '/images/avatar-admin.webp');
    expect(screen.getByTestId('nav-dashboard')).toHaveAttribute('href', '/');
    expect(screen.getByTestId('nav-products')).toHaveAttribute('href', '/products');
    expect(screen.getByTestId('nav-inventory')).toHaveAttribute('href', '/inventory');
    expect(screen.getByTestId('nav-sales')).toHaveAttribute('href', '/sales');
    expect(screen.getByTestId('theme-toggle')).toBeInTheDocument();

    await user.click(screen.getByTestId('logout-button'));
    expect(logoutMock).toHaveBeenCalledTimes(1);
  });

  it('renders staff avatar when signed in as STAFF', () => {
    mockAuthState.user = {
      id: 'u2',
      name: 'Floor Staff',
      email: 'staff@inventory.local',
      role: 'STAFF',
    };

    render(
      <ThemeProvider>
        <AppShell title="Dashboard">
          <div>Ready</div>
        </AppShell>
      </ThemeProvider>
    );

    const avatar = screen.getByTestId('user-avatar');
    expect(avatar).toHaveAttribute('alt', 'STAFF');
    expect(avatar).toHaveAttribute('src', '/images/avatar-staff.webp');
  });
});
