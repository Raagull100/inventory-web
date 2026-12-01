import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ProductDetailPage from '@/app/products/[id]/page';
import { ApiError } from '@/lib/api';
import type { ProductDetailResponse } from '@/types/api';

const replaceMock = vi.fn();
const apiRequestMock = vi.fn();
const showToastMock = vi.fn();

let mockRole: 'ADMIN' | 'STAFF' = 'ADMIN';
let mockProductId = 'prod-1';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: replaceMock }),
  usePathname: () => `/products/${mockProductId}`,
  useParams: () => ({ id: mockProductId }),
}));

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'u1', name: 'Test User', email: 'user@inventory.local', role: mockRole },
    isLoading: false,
    authError: null,
    login: vi.fn(),
    logout: vi.fn(),
    retrySession: vi.fn(),
  }),
}));

vi.mock('@/context/ThemeContext', () => ({
  useTheme: () => ({ theme: 'dark', toggleTheme: vi.fn(), setTheme: vi.fn() }),
}));

vi.mock('@/context/ToastContext', () => ({
  useToast: () => ({ showToast: showToastMock }),
}));

vi.mock('@/lib/api', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api')>('@/lib/api');
  return {
    ...actual,
    apiRequest: (...args: unknown[]) => apiRequestMock(...args),
  };
});

const SAMPLE_DETAIL: ProductDetailResponse = {
  product: {
    id: 'prod-1',
    name: 'Mechanical Keyboard TKL',
    sku: 'PERI-KEYB-002',
    description: 'Tactile switches',
    categoryId: 'cat-1',
    categoryName: 'Peripherals',
    sellingPrice: '89.50',
    currentStock: 4,
    minimumStock: 5,
    isActive: true,
    isLowStock: true,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
  },
  recentMovements: [
    {
      id: 'mov-1',
      movementType: 'ADJUSTMENT_IN',
      quantity: 4,
      previousStock: 0,
      resultingStock: 4,
      reason: 'Initial seed stock',
      referenceId: null,
      userName: 'Store Admin',
      createdAt: '2026-12-01T00:00:00.000Z',
    },
  ],
};

describe('ProductDetailPage', () => {
  beforeEach(() => {
    apiRequestMock.mockReset();
    replaceMock.mockReset();
    showToastMock.mockReset();
    mockRole = 'ADMIN';
    mockProductId = 'prod-1';
  });

  it('renders product details, low stock badge, recent movements, and lets ADMIN confirm status toggle with snackbar', async () => {
    const user = userEvent.setup();
    apiRequestMock
      .mockResolvedValueOnce(SAMPLE_DETAIL)
      .mockResolvedValueOnce({
        product: { ...SAMPLE_DETAIL.product, isActive: false },
      });

    render(<ProductDetailPage />);

    await waitFor(() => {
      expect(screen.getByTestId('product-detail-card')).toBeInTheDocument();
    });

    expect(screen.getByTestId('product-low-stock-badge')).toHaveTextContent('Low Stock');
    expect(screen.getByTestId('product-active-badge')).toHaveTextContent('Active');
    expect(screen.getByTestId('product-movement-row-mov-1')).toHaveTextContent('+4');

    const toggleBtn = screen.getByTestId('product-status-toggle');
    expect(toggleBtn).toHaveTextContent('Deactivate Product');
    await user.click(toggleBtn);

    expect(screen.getByTestId('confirm-dialog')).toHaveTextContent(
      'Are you sure you want to deactivate Mechanical Keyboard TKL?'
    );
    await user.click(screen.getByTestId('confirm-dialog-no'));
    expect(screen.queryByTestId('confirm-dialog')).not.toBeInTheDocument();
    expect(apiRequestMock).toHaveBeenCalledTimes(1);

    await user.click(toggleBtn);
    await user.click(screen.getByTestId('confirm-dialog-yes'));

    await waitFor(() => {
      expect(screen.getByTestId('product-active-badge')).toHaveTextContent('Inactive');
    });
    expect(apiRequestMock).toHaveBeenCalledWith('/products/prod-1/status', {
      method: 'PATCH',
      body: { isActive: false },
    });
    expect(showToastMock).toHaveBeenCalledWith({
      type: 'success',
      message: 'Mechanical Keyboard TKL deactivated.',
    });
  });

  it('hides status toggle button for STAFF users', async () => {
    mockRole = 'STAFF';
    apiRequestMock.mockResolvedValueOnce(SAMPLE_DETAIL);

    render(<ProductDetailPage />);

    await waitFor(() => {
      expect(screen.getByTestId('product-detail-card')).toBeInTheDocument();
    });
    expect(screen.queryByTestId('product-status-toggle')).not.toBeInTheDocument();
    expect(screen.queryByTestId('product-edit-link')).not.toBeInTheDocument();
  });

  it('sends only one status request when confirmation is submitted twice before rerender', async () => {
    const user = userEvent.setup();
    let resolveStatus!: (value: { product: ProductDetailResponse['product'] }) => void;
    apiRequestMock.mockImplementation((path: string) => {
      if (path === '/products/prod-1') return Promise.resolve(SAMPLE_DETAIL);
      if (path === '/products/prod-1/status') {
        return new Promise((resolve) => {
          resolveStatus = resolve;
        });
      }
      return Promise.reject(new Error(`Unexpected API call: ${path}`));
    });

    render(<ProductDetailPage />);
    await screen.findByTestId('product-detail-card');
    await user.click(screen.getByTestId('product-status-toggle'));
    const confirmButton = screen.getByTestId('confirm-dialog-yes');
    fireEvent.click(confirmButton);
    fireEvent.click(confirmButton);

    expect(apiRequestMock.mock.calls.filter(([path]) => path === '/products/prod-1/status')).toHaveLength(1);
    resolveStatus({ product: { ...SAMPLE_DETAIL.product, isActive: false } });
    await waitFor(() => expect(screen.getByTestId('product-active-badge')).toHaveTextContent('Inactive'));
  });

  it('renders error banner on 404 or server failure', async () => {
    apiRequestMock.mockRejectedValueOnce(new ApiError(404, 'PRODUCT_NOT_FOUND', 'Product not found'));

    render(<ProductDetailPage />);

    await waitFor(() => {
      expect(screen.getByTestId('product-detail-error')).toHaveTextContent('Product not found');
    });
  });

  it('clears previous product immediately when productId route changes', async () => {
    let resolveSecond!: (value: ProductDetailResponse) => void;
    apiRequestMock
      .mockResolvedValueOnce(SAMPLE_DETAIL)
      .mockReturnValueOnce(
        new Promise<ProductDetailResponse>((resolve) => {
          resolveSecond = resolve;
        })
      );

    const { rerender } = render(<ProductDetailPage />);

    await waitFor(() => {
      expect(screen.getByTestId('product-detail-card')).toHaveTextContent('Mechanical Keyboard TKL');
    });

    mockProductId = 'prod-2';
    rerender(<ProductDetailPage />);

    expect(screen.queryByTestId('product-detail-card')).not.toBeInTheDocument();
    expect(screen.getByTestId('product-detail-loading')).toBeInTheDocument();

    resolveSecond({
      ...SAMPLE_DETAIL,
      product: { ...SAMPLE_DETAIL.product, id: 'prod-2', name: 'USB-C Hub', sku: 'ELEC-HUB-003' },
    });

    await waitFor(() => {
      expect(screen.getByTestId('product-detail-card')).toHaveTextContent('USB-C Hub');
    });
  });

  it('shows loading state initially and recovers via Retry after an error', async () => {
    const user = userEvent.setup();
    let rejectFirst!: (reason?: unknown) => void;
    apiRequestMock
      .mockReturnValueOnce(
        new Promise<ProductDetailResponse>((_, reject) => {
          rejectFirst = reject;
        })
      )
      .mockResolvedValueOnce(SAMPLE_DETAIL);

    render(<ProductDetailPage />);
    expect(screen.getByTestId('product-detail-loading')).toBeInTheDocument();

    rejectFirst(new ApiError(500, 'INTERNAL_SERVER_ERROR', 'Server timeout'));

    await waitFor(() => {
      expect(screen.getByTestId('product-detail-error')).toHaveTextContent('Server timeout');
    });

    await user.click(screen.getByTestId('product-detail-retry'));

    await waitFor(() => {
      expect(screen.getByTestId('product-detail-card')).toHaveTextContent('Mechanical Keyboard TKL');
    });
    expect(screen.queryByTestId('product-detail-error')).not.toBeInTheDocument();
  });
});
