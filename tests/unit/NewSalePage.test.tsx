import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import NewSalePage from '@/app/sales/new/page';
import { ApiError } from '@/lib/api';
import type { ProductDto } from '@/types/api';

const apiRequestMock = vi.fn();
const pushMock = vi.fn();
const showToastMock = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: pushMock }) }));
vi.mock('@/components/AppShell', () => ({ AppShell: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
vi.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u1', role: 'STAFF' }, isLoading: false }) }));
vi.mock('@/context/ToastContext', () => ({ useToast: () => ({ showToast: showToastMock }) }));
vi.mock('@/lib/api', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api')>('@/lib/api');
  return { ...actual, apiRequest: (...args: unknown[]) => apiRequestMock(...args) };
});

const PRODUCT: ProductDto = {
  id: 'product-1', name: 'Desk Lamp', sku: 'LAMP-1', description: null, categoryId: 'cat-1',
  categoryName: 'Lighting', sellingPrice: '29.99', currentStock: 8, minimumStock: 2, isActive: true,
  isLowStock: false, createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z',
};

describe('NewSalePage', () => {
  beforeEach(() => { apiRequestMock.mockReset(); pushMock.mockReset(); showToastMock.mockReset(); });

  it('creates a multi-item sale and redirects, with the server as source of truth for totals', async () => {
    const user = userEvent.setup();
    apiRequestMock.mockImplementation((path: string) => {
      if (path === '/products?isActive=true&page=1&limit=100') return Promise.resolve({ items: [PRODUCT, { ...PRODUCT, id: 'product-2', name: 'Cable', sku: 'CAB-2', sellingPrice: '2.00' }], pagination: { page: 1, limit: 100, total: 2, totalPages: 1 } });
      if (path === '/sales') return Promise.resolve({ sale: { id: 'sale-1', saleNumber: 'SALE-001' }, items: [] });
      return Promise.reject(new Error(`Unexpected API request: ${path}`));
    });
    render(<NewSalePage />);
    await screen.findByTestId('new-sale-form');
    await user.selectOptions(screen.getByTestId('sale-product-1'), 'product-1');
    await user.clear(screen.getByTestId('sale-quantity-1'));
    await user.type(screen.getByTestId('sale-quantity-1'), '2');
    await user.click(screen.getByTestId('sale-add-item'));
    await user.selectOptions(screen.getByTestId('sale-product-2'), 'product-2');
    await user.clear(screen.getByTestId('sale-quantity-2'));
    await user.type(screen.getByTestId('sale-quantity-2'), '3');
    expect(screen.getByTestId('sale-estimated-total')).toHaveTextContent('$65.98');
    await user.click(screen.getByTestId('sale-submit'));
    await waitFor(() => expect(pushMock).toHaveBeenCalledWith('/sales/sale-1'));
    expect(apiRequestMock).toHaveBeenCalledWith('/sales', { method: 'POST', body: { items: [{ productId: 'product-1', quantity: 2 }, { productId: 'product-2', quantity: 3 }] } });
    expect(showToastMock).toHaveBeenCalledWith({ type: 'success', message: 'SALE-001 was created.' });
  });

  it('prevents duplicate submits and preserves the cart after insufficient-stock response', async () => {
    const user = userEvent.setup();
    let rejectSale!: (error: unknown) => void;
    apiRequestMock.mockImplementation((path: string) => {
      if (path === '/products?isActive=true&page=1&limit=100') return Promise.resolve({ items: [PRODUCT], pagination: { page: 1, limit: 100, total: 1, totalPages: 1 } });
      if (path === '/sales') return new Promise((_resolve, reject) => { rejectSale = reject; });
      return Promise.reject(new Error(`Unexpected API request: ${path}`));
    });
    render(<NewSalePage />);
    await screen.findByTestId('new-sale-form');
    await user.selectOptions(screen.getByTestId('sale-product-1'), 'product-1');
    await user.clear(screen.getByTestId('sale-quantity-1'));
    await user.type(screen.getByTestId('sale-quantity-1'), '9');
    const form = screen.getByTestId('new-sale-form');
    fireEvent.submit(form);
    fireEvent.submit(form);
    await waitFor(() => expect(apiRequestMock.mock.calls.filter(([path]) => path === '/sales')).toHaveLength(1));
    expect(screen.getByTestId('sale-product-1')).toBeDisabled();
    expect(screen.getByTestId('sale-quantity-1')).toBeDisabled();
    expect(screen.getByTestId('sale-add-item')).toBeDisabled();
    expect(screen.getByRole('link', { name: 'Cancel' })).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByTestId('sale-stock-warning-1')).toBeInTheDocument();
    rejectSale(new ApiError(409, 'INSUFFICIENT_STOCK', 'Stock changed; only 1 remains', { productId: 'product-1', available: 1 }));
    await waitFor(() => expect(screen.getByTestId('sale-submit-error')).toHaveTextContent('only 1 remains'));
    expect(screen.getByTestId('sale-quantity-1')).toHaveValue(9);
    expect(screen.getByText(/1 available/)).toBeInTheDocument();
  });
});
