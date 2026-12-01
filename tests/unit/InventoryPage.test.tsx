import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import InventoryPage from '@/app/inventory/page';
import { ApiError } from '@/lib/api';
import type { AdjustStockResponse, ProductDto, InventoryMovementItem, PaginatedProductsResponse } from '@/types/api';

const apiRequestMock = vi.fn();
const showToastMock = vi.fn();

vi.mock('@/components/AppShell', () => ({
  AppShell: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'user-1', name: 'Admin', email: 'admin@example.test', role: 'ADMIN' },
    isLoading: false,
    authError: null,
    login: vi.fn(),
    logout: vi.fn(),
    retrySession: vi.fn(),
  }),
}));
vi.mock('@/context/ToastContext', () => ({ useToast: () => ({ showToast: showToastMock }) }));
vi.mock('@/lib/api', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api')>('@/lib/api');
  return { ...actual, apiRequest: (...args: unknown[]) => apiRequestMock(...args) };
});

const PRODUCT: ProductDto = {
  id: 'product-1',
  name: 'Desk Lamp',
  sku: 'LAMP-1',
  description: null,
  categoryId: 'category-1',
  categoryName: 'Lighting',
  sellingPrice: '29.99',
  currentStock: 8,
  minimumStock: 3,
  isActive: true,
  isLowStock: false,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const MOVEMENT: InventoryMovementItem = {
  id: 'movement-1',
  productId: PRODUCT.id,
  productName: PRODUCT.name,
  productSku: PRODUCT.sku,
  movementType: 'ADJUSTMENT_IN',
  quantity: 5,
  previousStock: 3,
  resultingStock: 8,
  reason: 'Opening adjustment',
  referenceId: null,
  userId: 'user-1',
  userName: 'Admin',
  userRole: 'ADMIN',
  createdAt: '2026-01-01T00:00:00.000Z',
};

function productsResponse(items = [PRODUCT], page = 1, totalPages = 1): PaginatedProductsResponse {
  return {
    items,
    pagination: { page, limit: 100, total: items.length, totalPages },
  };
}

function movementsResponse(items = [MOVEMENT], total = items.length) {
  return {
    items,
    pagination: { page: 1, limit: 10, total, totalPages: Math.max(1, Math.ceil(total / 10)) },
  };
}

function setupDefaultApi() {
  let movementRequests = 0;
  apiRequestMock.mockImplementation((path: string, options?: { method?: string }) => {
    if (path === '/products?page=1&limit=100') return Promise.resolve(productsResponse());
    if (path.startsWith('/inventory/movements?')) {
      movementRequests += 1;
      return Promise.resolve(movementsResponse(movementRequests > 1 ? [{ ...MOVEMENT, id: `movement-${movementRequests}` }, MOVEMENT] : [MOVEMENT], 12));
    }
    if (path === '/inventory/adjustments' && options?.method === 'POST') {
      return Promise.resolve({
        movement: { ...MOVEMENT, id: 'movement-new', quantity: 2, previousStock: 8, resultingStock: 10 },
        product: { id: PRODUCT.id, name: PRODUCT.name, sku: PRODUCT.sku, currentStock: 10, minimumStock: 3, isLowStock: false },
      });
    }
    return Promise.reject(new Error(`Unexpected API call: ${path}`));
  });
}

describe('InventoryPage', () => {
  beforeEach(() => {
    apiRequestMock.mockReset();
    showToastMock.mockReset();
  });

  it('loads all product pages and movement ledger, and submits an IN adjustment once', async () => {
    const user = userEvent.setup();
    const secondProduct = { ...PRODUCT, id: 'product-2', name: 'Floor Lamp', sku: 'LAMP-2' };
    let movementRequests = 0;
    apiRequestMock.mockImplementation((path: string, options?: { method?: string; body?: unknown }) => {
      if (path === '/products?page=1&limit=100') {
        return Promise.resolve({ ...productsResponse([PRODUCT], 1, 2), pagination: { page: 1, limit: 100, total: 101, totalPages: 2 } });
      }
      if (path === '/products?page=2&limit=100') return Promise.resolve(productsResponse([secondProduct], 2, 2));
      if (path.startsWith('/inventory/movements?')) {
        movementRequests += 1;
        return Promise.resolve(movementsResponse(movementRequests > 1 ? [{ ...MOVEMENT, id: 'movement-new' }, MOVEMENT] : [MOVEMENT], 12));
      }
      if (path === '/inventory/adjustments' && options?.method === 'POST') {
        return Promise.resolve({
          movement: { ...MOVEMENT, id: 'movement-new', quantity: 2, previousStock: 8, resultingStock: 10 },
          product: { id: PRODUCT.id, name: PRODUCT.name, sku: PRODUCT.sku, currentStock: 10, minimumStock: 3, isLowStock: false },
        });
      }
      return Promise.reject(new Error(`Unexpected API call: ${path}`));
    });

    render(<InventoryPage />);
    await screen.findByText('Opening adjustment');
    expect(apiRequestMock).toHaveBeenCalledWith('/products?page=2&limit=100');

    await user.selectOptions(screen.getByTestId('adjustment-product'), PRODUCT.id);
    await user.type(screen.getByTestId('adjustment-quantity'), '2');
    await user.type(screen.getByTestId('adjustment-reason'), 'Received delivery');
    await user.click(screen.getByTestId('adjustment-submit'));

    await waitFor(() => expect(screen.getByTestId('adjustment-current-stock')).toHaveTextContent('10 units'));
    const postCall = apiRequestMock.mock.calls.find(([path, options]) => path === '/inventory/adjustments' && options?.method === 'POST');
    expect(postCall?.[1]).toMatchObject({
      method: 'POST',
      body: { productId: PRODUCT.id, type: 'IN', quantity: 2, reason: 'Received delivery' },
    });
    expect(apiRequestMock.mock.calls.filter(([path]) => String(path).startsWith('/inventory/movements?'))).toHaveLength(2);
    expect(showToastMock).toHaveBeenCalledWith({ type: 'success', message: 'Stock updated for Desk Lamp.' });
    expect(screen.getByTestId('adjustment-quantity')).toHaveValue(null);
    expect(screen.getByTestId('adjustment-reason')).toHaveValue('');
    expect(within(screen.getByTestId('adjustment-product')).getByRole('option', { name: /Floor Lamp/ })).toBeInTheDocument();
  });

  it('validates required fields locally and preserves values after insufficient stock', async () => {
    const user = userEvent.setup();
    setupDefaultApi();
    render(<InventoryPage />);
    await screen.findByText('Opening adjustment');

    await user.click(screen.getByTestId('adjustment-submit'));
    expect(screen.getByText('Choose a product.')).toBeInTheDocument();
    expect(screen.getByText('Quantity must be a positive whole number.')).toBeInTheDocument();
    expect(screen.getByText('Reason is required.')).toBeInTheDocument();
    expect(apiRequestMock).not.toHaveBeenCalledWith('/inventory/adjustments', expect.anything());

    apiRequestMock.mockImplementation((path: string, options?: { method?: string }) => {
      if (path === '/products?page=1&limit=100') return Promise.resolve(productsResponse());
      if (path.startsWith('/inventory/movements?')) return Promise.resolve(movementsResponse());
      if (path === '/inventory/adjustments' && options?.method === 'POST') {
        return Promise.reject(new ApiError(409, 'INSUFFICIENT_STOCK', 'Insufficient stock for adjustment', { currentStock: 1 }));
      }
      return Promise.reject(new Error(`Unexpected API call: ${path}`));
    });

    await user.selectOptions(screen.getByTestId('adjustment-product'), PRODUCT.id);
    await user.selectOptions(screen.getByTestId('adjustment-type'), 'OUT');
    await user.type(screen.getByTestId('adjustment-quantity'), '99');
    await user.type(screen.getByTestId('adjustment-reason'), 'Damaged items');
    await user.click(screen.getByTestId('adjustment-submit'));

    expect(await screen.findByTestId('adjustment-error')).toHaveTextContent('Insufficient stock');
    expect(screen.getByTestId('adjustment-current-stock')).toHaveTextContent('1 units');
    expect(screen.getByTestId('adjustment-quantity')).toHaveValue(99);
    expect(screen.getByTestId('adjustment-reason')).toHaveValue('Damaged items');
    expect(showToastMock).toHaveBeenCalledWith({ type: 'error', message: 'Insufficient stock for adjustment' });
  });

  it('submits an OUT adjustment with the exact backend payload', async () => {
    const user = userEvent.setup();
    setupDefaultApi();
    apiRequestMock.mockImplementation((path: string, options?: { method?: string; body?: { type?: string } }) => {
      if (path === '/products?page=1&limit=100') return Promise.resolve(productsResponse());
      if (path.startsWith('/inventory/movements?')) return Promise.resolve(movementsResponse());
      if (path === '/inventory/adjustments' && options?.method === 'POST') {
        return Promise.resolve({
          movement: { ...MOVEMENT, movementType: 'ADJUSTMENT_OUT', id: 'movement-out', quantity: 2, previousStock: 8, resultingStock: 6 },
          product: { id: PRODUCT.id, name: PRODUCT.name, sku: PRODUCT.sku, currentStock: 6, minimumStock: 3, isLowStock: false },
        });
      }
      return Promise.reject(new Error(`Unexpected API call: ${path}`));
    });

    render(<InventoryPage />);
    await screen.findByText('Opening adjustment');
    await user.selectOptions(screen.getByTestId('adjustment-product'), PRODUCT.id);
    await user.selectOptions(screen.getByTestId('adjustment-type'), 'OUT');
    await user.type(screen.getByTestId('adjustment-quantity'), '2');
    await user.type(screen.getByTestId('adjustment-reason'), 'Damaged in handling');
    await user.click(screen.getByTestId('adjustment-submit'));

    await waitFor(() => expect(screen.getByTestId('adjustment-current-stock')).toHaveTextContent('6 units'));
    const postCall = apiRequestMock.mock.calls.find(([path, options]) => path === '/inventory/adjustments' && options?.method === 'POST');
    expect(postCall?.[1]).toMatchObject({ body: { productId: PRODUCT.id, type: 'OUT', quantity: 2, reason: 'Damaged in handling' } });
  });

  it('prevents duplicate adjustment requests while the first submit is pending', async () => {
    const user = userEvent.setup();
    let resolveAdjustment!: (result: AdjustStockResponse) => void;
    apiRequestMock.mockImplementation((path: string, options?: { method?: string }) => {
      if (path === '/products?page=1&limit=100') return Promise.resolve(productsResponse());
      if (path.startsWith('/inventory/movements?')) return Promise.resolve(movementsResponse());
      if (path === '/inventory/adjustments' && options?.method === 'POST') {
        return new Promise((resolve) => {
          resolveAdjustment = resolve;
        });
      }
      return Promise.reject(new Error(`Unexpected API call: ${path}`));
    });

    render(<InventoryPage />);
    await screen.findByText('Opening adjustment');
    await user.selectOptions(screen.getByTestId('adjustment-product'), PRODUCT.id);
    await user.type(screen.getByTestId('adjustment-quantity'), '1');
    await user.type(screen.getByTestId('adjustment-reason'), 'Cycle count');
    const form = screen.getByTestId('adjustment-submit').closest('form');
    expect(form).not.toBeNull();
    fireEvent.submit(form!);
    fireEvent.submit(form!);

    await waitFor(() => {
      expect(apiRequestMock.mock.calls.filter(([path]) => path === '/inventory/adjustments')).toHaveLength(1);
    });
    resolveAdjustment({
      movement: { ...MOVEMENT, quantity: 1, previousStock: 8, resultingStock: 9 },
      product: { id: PRODUCT.id, name: PRODUCT.name, sku: PRODUCT.sku, currentStock: 9, minimumStock: 3, isLowStock: false },
    });
    await waitFor(() => expect(screen.getByTestId('adjustment-current-stock')).toHaveTextContent('9 units'));
  });

  it('filters movement ledger through the API and clears stale rows when a filter request fails', async () => {
    const user = userEvent.setup();
    setupDefaultApi();
    apiRequestMock.mockImplementation((path: string) => {
      if (path === '/products?page=1&limit=100') return Promise.resolve(productsResponse());
      if (path === '/inventory/movements?page=1&limit=10') return Promise.resolve(movementsResponse());
      if (path === '/inventory/movements?page=1&limit=10&movementType=SALE') {
        return Promise.reject(new ApiError(503, 'UNAVAILABLE', 'Ledger unavailable'));
      }
      return Promise.reject(new Error(`Unexpected API call: ${path}`));
    });

    render(<InventoryPage />);
    await screen.findByText('Opening adjustment');
    await user.selectOptions(screen.getByTestId('movement-type-filter'), 'SALE');

    expect(await screen.findByTestId('movements-error')).toHaveTextContent('Ledger unavailable');
    expect(screen.queryByText('Opening adjustment')).not.toBeInTheDocument();
    expect(apiRequestMock).toHaveBeenCalledWith('/inventory/movements?page=1&limit=10&movementType=SALE');
  });

  it('retries a failed movement request and displays the recovered ledger', async () => {
    const user = userEvent.setup();
    let attempts = 0;
    apiRequestMock.mockImplementation((path: string) => {
      if (path === '/products?page=1&limit=100') return Promise.resolve(productsResponse());
      if (path === '/inventory/movements?page=1&limit=10') {
        attempts += 1;
        return attempts === 1
          ? Promise.reject(new ApiError(503, 'UNAVAILABLE', 'Ledger unavailable'))
          : Promise.resolve(movementsResponse());
      }
      return Promise.reject(new Error(`Unexpected API call: ${path}`));
    });

    render(<InventoryPage />);
    await screen.findByTestId('movements-error');
    await user.click(screen.getByTestId('movements-retry'));
    expect(await screen.findByText('Opening adjustment')).toBeInTheDocument();
    expect(attempts).toBe(2);
  });

  it('ignores an older filter response that arrives after a newer response', async () => {
    const user = userEvent.setup();
    let resolveInitial!: (response: ReturnType<typeof movementsResponse>) => void;
    apiRequestMock.mockImplementation((path: string) => {
      if (path === '/products?page=1&limit=100') return Promise.resolve(productsResponse());
      if (path === '/inventory/movements?page=1&limit=10') {
        return new Promise((resolve) => {
          resolveInitial = resolve;
        });
      }
      if (path === '/inventory/movements?page=1&limit=10&movementType=SALE') {
        return Promise.resolve(movementsResponse([{ ...MOVEMENT, id: 'sale-movement', movementType: 'SALE', reason: 'Completed sale' }]));
      }
      return Promise.reject(new Error(`Unexpected API call: ${path}`));
    });

    render(<InventoryPage />);
    await waitFor(() => expect(apiRequestMock).toHaveBeenCalledWith('/inventory/movements?page=1&limit=10'));
    await user.selectOptions(screen.getByTestId('movement-type-filter'), 'SALE');
    expect(await screen.findByText('Completed sale')).toBeInTheDocument();

    resolveInitial(movementsResponse([MOVEMENT]));
    await waitFor(() => expect(screen.getByText('Completed sale')).toBeInTheDocument());
    expect(screen.queryByText('Opening adjustment')).not.toBeInTheDocument();
  });

  it('paginates movement ledger from the server', async () => {
    setupDefaultApi();
    apiRequestMock.mockImplementation((path: string) => {
      if (path === '/products?page=1&limit=100') return Promise.resolve(productsResponse());
      if (path === '/inventory/movements?page=1&limit=10') return Promise.resolve(movementsResponse([MOVEMENT], 12));
      if (path === '/inventory/movements?page=2&limit=10') return Promise.resolve(movementsResponse([{ ...MOVEMENT, id: 'movement-2', reason: 'Second page row' }], 12));
      return Promise.reject(new Error(`Unexpected API call: ${path}`));
    });

    render(<InventoryPage />);
    await screen.findByText('Opening adjustment');
    const pageTwo = screen.getByRole('listitem', { name: '2' });
    fireEvent.click(within(pageTwo).getByRole('button'));
    expect(await screen.findByText('Second page row')).toBeInTheDocument();
    expect(apiRequestMock).toHaveBeenCalledWith('/inventory/movements?page=2&limit=10');
  });

  it('combines supported filters including My movements without needing a users endpoint', async () => {
    const user = userEvent.setup();
    apiRequestMock.mockImplementation((path: string) => {
      if (path === '/products?page=1&limit=100') return Promise.resolve(productsResponse());
      if (path === '/inventory/movements?page=1&limit=10') return Promise.resolve(movementsResponse());
      if (path === `/inventory/movements?page=1&limit=10&productId=${PRODUCT.id}&movementType=SALE&userId=user-1`) {
        return Promise.resolve(movementsResponse([]));
      }
      return Promise.reject(new Error(`Unexpected API call: ${path}`));
    });

    render(<InventoryPage />);
    await screen.findByText('Opening adjustment');
    await user.selectOptions(screen.getByTestId('movement-product-filter'), PRODUCT.id);
    await user.selectOptions(screen.getByTestId('movement-type-filter'), 'SALE');
    await user.click(screen.getByTestId('movement-my-filter'));

    await screen.findByTestId('movements-empty');
    expect(apiRequestMock).toHaveBeenCalledWith(
      `/inventory/movements?page=1&limit=10&productId=${PRODUCT.id}&movementType=SALE&userId=user-1`
    );
    expect(screen.getByTestId('movement-clear-filters')).toBeInTheDocument();
  });
});
