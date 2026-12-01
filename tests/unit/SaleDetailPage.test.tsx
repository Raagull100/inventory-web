import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import SaleDetailPage from '@/app/sales/[id]/page';
import type { SaleDetailResponse } from '@/types/api';

const apiRequestMock = vi.fn();
const showToastMock = vi.fn();
let mockRole: 'ADMIN' | 'STAFF' = 'ADMIN';
vi.mock('next/navigation', () => ({ useParams: () => ({ id: 'sale-1' }) }));
vi.mock('@/components/AppShell', () => ({ AppShell: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
vi.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u1', name: 'Cashier', role: mockRole }, isLoading: false }) }));
vi.mock('@/context/ToastContext', () => ({ useToast: () => ({ showToast: showToastMock }) }));
vi.mock('@/lib/api', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api')>('@/lib/api');
  return { ...actual, apiRequest: (...args: unknown[]) => apiRequestMock(...args) };
});

const DETAIL: SaleDetailResponse = {
  sale: { id: 'sale-1', saleNumber: 'SALE-001', status: 'COMPLETED', totalAmount: '29.99', createdById: 'u1', createdByName: 'Cashier', cancelledById: null, cancelReason: null, cancelledAt: null, createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z' },
  items: [{ id: 'item-1', productId: 'product-1', productName: 'Desk Lamp', productSku: 'LAMP-1', quantity: 1, unitPrice: '29.99', lineTotal: '29.99' }],
};

describe('SaleDetailPage', () => {
  beforeEach(() => { apiRequestMock.mockReset(); showToastMock.mockReset(); mockRole = 'ADMIN'; });

  it('renders details and lets ADMIN cancel with a reason', async () => {
    const user = userEvent.setup();
    apiRequestMock.mockImplementation((path: string) => {
      if (path === '/sales/sale-1') return Promise.resolve(DETAIL);
      if (path === '/sales/sale-1/cancel') return Promise.resolve({ sale: { ...DETAIL.sale, status: 'CANCELLED', cancelledById: 'u1', cancelReason: 'Customer returned it', cancelledAt: '2026-12-01T01:00:00.000Z' } });
      return Promise.reject(new Error(`Unexpected API request: ${path}`));
    });
    render(<SaleDetailPage />);
    await screen.findByTestId('sale-detail-card');
    expect(screen.getByText('Desk Lamp')).toBeInTheDocument();
    await user.click(screen.getByTestId('sale-cancel-open'));
    await user.type(screen.getByTestId('cancel-sale-reason'), 'Customer returned it');
    await user.click(screen.getByTestId('cancel-sale-confirm'));
    await waitFor(() => expect(screen.getByTestId('sale-status')).toHaveTextContent('Cancelled'));
    expect(apiRequestMock).toHaveBeenCalledWith('/sales/sale-1/cancel', { method: 'POST', body: { reason: 'Customer returned it' } });
    expect(showToastMock).toHaveBeenCalledWith({ type: 'success', message: 'SALE-001 was cancelled and stock was restored.' });
    expect(screen.queryByTestId('sale-cancel-open')).not.toBeInTheDocument();
  });

  it('hides cancellation for STAFF even when the sale is completed', async () => {
    mockRole = 'STAFF';
    apiRequestMock.mockResolvedValueOnce(DETAIL);
    render(<SaleDetailPage />);
    await screen.findByTestId('sale-detail-card');
    expect(screen.queryByTestId('sale-cancel-open')).not.toBeInTheDocument();
  });

  it('hides cancellation for an already cancelled sale', async () => {
    apiRequestMock.mockResolvedValueOnce({ ...DETAIL, sale: { ...DETAIL.sale, status: 'CANCELLED', cancelReason: 'Already handled' } });
    render(<SaleDetailPage />);
    await screen.findByTestId('sale-detail-card');
    expect(screen.getByTestId('sale-cancel-reason')).toHaveTextContent('Already handled');
    expect(screen.queryByTestId('sale-cancel-open')).not.toBeInTheDocument();
  });

  it('omits a blank optional cancellation reason from the request body', async () => {
    const user = userEvent.setup();
    apiRequestMock.mockImplementation((path: string) => {
      if (path === '/sales/sale-1') return Promise.resolve(DETAIL);
      if (path === '/sales/sale-1/cancel') return Promise.resolve({ sale: { ...DETAIL.sale, status: 'CANCELLED', cancelledById: 'u1', cancelReason: 'Sale cancelled by Admin', cancelledAt: '2026-12-01T01:00:00.000Z' } });
      return Promise.reject(new Error(`Unexpected API request: ${path}`));
    });
    render(<SaleDetailPage />);
    await screen.findByTestId('sale-detail-card');
    await user.click(screen.getByTestId('sale-cancel-open'));
    await user.click(screen.getByTestId('cancel-sale-confirm'));
    await waitFor(() => expect(screen.getByTestId('sale-status')).toHaveTextContent('Cancelled'));
    expect(apiRequestMock).toHaveBeenCalledWith('/sales/sale-1/cancel', { method: 'POST', body: {} });
  });

  it('guards duplicate cancellation requests while the first request is pending', async () => {
    const user = userEvent.setup();
    let resolveCancel!: (value: unknown) => void;
    apiRequestMock.mockImplementation((path: string) => {
      if (path === '/sales/sale-1') return Promise.resolve(DETAIL);
      if (path === '/sales/sale-1/cancel') return new Promise((resolve) => { resolveCancel = resolve; });
      return Promise.reject(new Error(`Unexpected API request: ${path}`));
    });
    render(<SaleDetailPage />);
    await screen.findByTestId('sale-detail-card');
    await user.click(screen.getByTestId('sale-cancel-open'));
    const confirm = screen.getByTestId('cancel-sale-confirm');
    fireEvent.click(confirm);
    fireEvent.click(confirm);
    await waitFor(() => expect(apiRequestMock.mock.calls.filter(([path]) => path === '/sales/sale-1/cancel')).toHaveLength(1));
    expect(screen.getByTestId('cancel-sale-reason')).toBeDisabled();
    expect(screen.getByTestId('cancel-sale-dismiss')).toBeDisabled();
    resolveCancel({ sale: { ...DETAIL.sale, status: 'CANCELLED', cancelledById: 'u1', cancelReason: 'Sale cancelled by Admin', cancelledAt: '2026-12-01T01:00:00.000Z' } });
    await waitFor(() => expect(screen.getByTestId('sale-status')).toHaveTextContent('Cancelled'));
  });
});
