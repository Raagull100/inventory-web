import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import SalesPage from '@/app/sales/page';
import { ApiError } from '@/lib/api';

const apiRequestMock = vi.fn();
vi.mock('@/components/AppShell', () => ({ AppShell: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
vi.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u1', name: 'Admin', email: 'a@test.local', role: 'ADMIN' }, isLoading: false }) }));
vi.mock('@/lib/api', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api')>('@/lib/api');
  return { ...actual, apiRequest: (...args: unknown[]) => apiRequestMock(...args) };
});

const SALE = {
  id: 'sale-1', saleNumber: 'SALE-20261201-ABC', status: 'COMPLETED' as const, totalAmount: '44.50',
  createdById: 'u1', createdByName: 'Admin', cancelledById: null, cancelReason: null,
  cancelledAt: null, createdAt: '2026-12-01T00:00:00.000Z', itemCount: 2,
};

describe('SalesPage', () => {
  beforeEach(() => apiRequestMock.mockReset());

  it('loads paginated sales and filters status through the API', async () => {
    const user = userEvent.setup();
    apiRequestMock.mockImplementation((path: string = '') => Promise.resolve({
      items: path.includes('status=CANCELLED') ? [{ ...SALE, status: 'CANCELLED', cancelledById: 'u2', cancelReason: 'Returned' }] : [SALE],
      pagination: { page: Number(new URLSearchParams(path.split('?')[1] ?? '').get('page') ?? 1), limit: 10, total: 1, totalPages: 1 },
    }));
    render(<SalesPage />);
    expect(await screen.findByTestId('sale-link-sale-1')).toHaveAttribute('href', '/sales/sale-1');
    expect(apiRequestMock).toHaveBeenCalledWith('/sales?page=1&limit=10');
    expect(screen.getByTestId('new-sale-link')).toHaveAttribute('href', '/sales/new');
    await user.selectOptions(screen.getByTestId('sales-status-filter'), 'CANCELLED');
    await waitFor(() => expect(apiRequestMock).toHaveBeenCalledWith('/sales?page=1&limit=10&status=CANCELLED'));
  });

  it('shows an empty state and retries after list failure', async () => {
    const user = userEvent.setup();
    let calls = 0;
    apiRequestMock.mockImplementation(() => {
      calls += 1;
      return calls === 1
        ? Promise.reject(new ApiError(500, 'INTERNAL_SERVER_ERROR', 'Sales unavailable'))
        : Promise.resolve({ items: [], pagination: { page: 1, limit: 10, total: 0, totalPages: 1 } });
    });
    render(<SalesPage />);
    expect(await screen.findByTestId('sales-error')).toHaveTextContent('Sales unavailable');
    expect(screen.queryByTestId('sales-empty')).not.toBeInTheDocument();
    await user.click(screen.getByTestId('sales-retry'));
    expect(await screen.findByTestId('sales-empty')).toBeInTheDocument();
  });
});
