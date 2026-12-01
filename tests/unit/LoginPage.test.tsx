import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import LoginPage from '@/app/login/page';
import { ApiError } from '@/lib/api';

const replaceMock = vi.fn();
const loginMock = vi.fn();
let mockAuthState = {
  user: null as null | { id: string; name: string; email: string; role: 'ADMIN' | 'STAFF' },
  isLoading: false,
  login: loginMock,
  logout: vi.fn(),
};

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: replaceMock }),
}));

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => mockAuthState,
}));

describe('LoginPage', () => {
  beforeEach(() => {
    replaceMock.mockReset();
    loginMock.mockReset();
    mockAuthState = {
      user: null,
      isLoading: false,
      login: loginMock,
      logout: vi.fn(),
    };
  });

  it('shows validation error when submitted empty', async () => {
    const user = userEvent.setup();
    render(<LoginPage />);

    await user.click(screen.getByTestId('login-submit'));
    expect(screen.getByTestId('login-error')).toHaveTextContent(
      'Please enter both email and password.'
    );
    expect(loginMock).not.toHaveBeenCalled();
  });

  it('shows validation error on malformed email without calling backend', async () => {
    const user = userEvent.setup();
    render(<LoginPage />);

    await user.type(screen.getByTestId('login-email'), 'not-an-email');
    await user.type(screen.getByTestId('login-password'), 'Admin@123');
    await user.click(screen.getByTestId('login-submit'));

    expect(screen.getByTestId('login-error')).toHaveTextContent(
      'Please enter a valid email address.'
    );
    expect(loginMock).not.toHaveBeenCalled();
  });

  it('submits login credentials and redirects on success', async () => {
    const user = userEvent.setup();
    loginMock.mockResolvedValueOnce({
      id: 'u1',
      name: 'Store Admin',
      email: 'admin@inventory.local',
      role: 'ADMIN',
    });

    render(<LoginPage />);

    await user.type(screen.getByTestId('login-email'), 'admin@inventory.local');
    await user.type(screen.getByTestId('login-password'), 'Admin@123');

    await user.click(screen.getByTestId('login-submit'));
    await waitFor(() => {
      expect(loginMock).toHaveBeenCalledWith('admin@inventory.local', 'Admin@123');
      expect(replaceMock).toHaveBeenCalledWith('/');
    });
  });

  it('does not send duplicate login requests while the first request is pending', async () => {
    const user = userEvent.setup();
    let finishLogin!: (value: { id: string; name: string; email: string; role: 'ADMIN' }) => void;
    loginMock.mockImplementation(() => new Promise((resolve) => { finishLogin = resolve; }));
    render(<LoginPage />);

    await user.type(screen.getByTestId('login-email'), 'admin@inventory.local');
    await user.type(screen.getByTestId('login-password'), 'Admin@123');
    const form = screen.getByTestId('login-submit').closest('form');
    expect(form).not.toBeNull();
    fireEvent.submit(form!);
    fireEvent.submit(form!);

    expect(loginMock).toHaveBeenCalledTimes(1);
    finishLogin({ id: 'u1', name: 'Store Admin', email: 'admin@inventory.local', role: 'ADMIN' });
    await waitFor(() => expect(replaceMock).toHaveBeenCalledWith('/'));
  });

  it('renders backend error message on invalid credentials', async () => {
    const user = userEvent.setup();
    loginMock.mockRejectedValueOnce(
      new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password')
    );

    render(<LoginPage />);

    await user.type(screen.getByTestId('login-email'), 'staff@inventory.local');
    await user.type(screen.getByTestId('login-password'), 'WrongPass');
    await user.click(screen.getByTestId('login-submit'));

    await waitFor(() => {
      expect(screen.getByTestId('login-error')).toHaveTextContent('Invalid email or password');
    });
    expect(replaceMock).not.toHaveBeenCalled();
  });

  it('toggles password visibility with the eye button', async () => {
    const user = userEvent.setup();
    render(<LoginPage />);

    const passwordInput = screen.getByTestId('login-password');
    const toggleBtn = screen.getByTestId('login-password-toggle');

    expect(passwordInput).toHaveAttribute('type', 'password');
    await user.click(toggleBtn);
    expect(passwordInput).toHaveAttribute('type', 'text');
    await user.click(toggleBtn);
    expect(passwordInput).toHaveAttribute('type', 'password');
  });

  it('redirects immediately if already authenticated', () => {
    mockAuthState.user = {
      id: 'u1',
      name: 'Store Admin',
      email: 'admin@inventory.local',
      role: 'ADMIN',
    };

    render(<LoginPage />);
    expect(replaceMock).toHaveBeenCalledWith('/');
  });
});
