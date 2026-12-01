import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ProductsPage from '@/app/products/page';
import { ApiError } from '@/lib/api';
import type { CategoriesListResponse, PaginatedProductsResponse } from '@/types/api';

const replaceMock = vi.fn();
const pushMock = vi.fn();
const startNewProductEntryMock = vi.fn();
const apiRequestMock = vi.fn();

let mockRole: 'ADMIN' | 'STAFF' = 'ADMIN';
const MOCK_AUTH = {
  user: { id: 'u1', name: 'Store Admin', email: 'admin@inventory.local', role: 'ADMIN' as 'ADMIN' | 'STAFF' },
  isLoading: false,
  authError: null,
  login: vi.fn(),
  logout: vi.fn(),
  retrySession: vi.fn(),
};

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: replaceMock, push: pushMock }),
  usePathname: () => '/products',
}));

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ ...MOCK_AUTH, user: { ...MOCK_AUTH.user, role: mockRole } }),
}));

vi.mock('@/context/ThemeContext', () => ({
  useTheme: () => ({ theme: 'dark', toggleTheme: vi.fn(), setTheme: vi.fn() }),
}));

vi.mock('@/context/ProductCreateResetContext', () => ({
  useProductCreateReset: () => ({ entryId: 0, startNewProductEntry: startNewProductEntryMock }),
}));

vi.mock('@/lib/api', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api')>('@/lib/api');
  return {
    ...actual,
    apiRequest: (...args: unknown[]) => apiRequestMock(...args),
  };
});

const SAMPLE_CATEGORIES: CategoriesListResponse = {
  categories: [
    { id: 'cat-1', name: 'Peripherals', description: null },
    { id: 'cat-2', name: 'Electronics', description: null },
  ],
};

const SAMPLE_PRODUCTS: PaginatedProductsResponse = {
  items: [
    {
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
  ],
  pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
};

describe('ProductsPage', () => {
  beforeEach(() => {
    mockRole = 'ADMIN';
    apiRequestMock.mockReset();
    replaceMock.mockReset();
    pushMock.mockReset();
    startNewProductEntryMock.mockReset();
  });

  it('fetches categories and products without blank query params and renders keyboard-accessible product links', async () => {
    apiRequestMock.mockImplementation((path: string) => {
      if (path === '/categories') return Promise.resolve(SAMPLE_CATEGORIES);
      if (path.startsWith('/products?')) return Promise.resolve(SAMPLE_PRODUCTS);
      return Promise.reject(new Error(`Unexpected path: ${path}`));
    });

    render(<ProductsPage />);

    await waitFor(() => {
      expect(screen.getByTestId('product-row-prod-1')).toBeInTheDocument();
    });

    const productCalls = apiRequestMock.mock.calls
      .map((c) => c[0] as string)
      .filter((p) => p.startsWith('/products?'));
    expect(productCalls[0]).toBe('/products?page=1&limit=10');

    const link = screen.getByTestId('product-link-prod-1');
    expect(link).toHaveAttribute('href', '/products/prod-1');
    expect(link).toHaveTextContent('Mechanical Keyboard TKL');
    expect(screen.getByTestId('product-create-link')).toHaveAttribute('href', '/products/new');
  });

  it('hides the create-product link for STAFF', async () => {
    mockRole = 'STAFF';
    apiRequestMock.mockImplementation((path: string) => {
      if (path === '/categories') return Promise.resolve(SAMPLE_CATEGORIES);
      if (path.startsWith('/products?')) return Promise.resolve(SAMPLE_PRODUCTS);
      return Promise.reject(new Error(`Unexpected path: ${path}`));
    });

    render(<ProductsPage />);
    await waitFor(() => expect(screen.getByTestId('product-row-prod-1')).toBeInTheDocument());
    expect(screen.queryByTestId('product-create-link')).not.toBeInTheDocument();
  });

  it('starts a fresh create-form session while preserving the normal link destination', async () => {
    const user = userEvent.setup();
    apiRequestMock.mockImplementation((path: string) => {
      if (path === '/categories') return Promise.resolve(SAMPLE_CATEGORIES);
      if (path.startsWith('/products?')) return Promise.resolve(SAMPLE_PRODUCTS);
      return Promise.reject(new Error(`Unexpected path: ${path}`));
    });
    render(<ProductsPage />);
    await screen.findByTestId('product-row-prod-1');
    const createLink = screen.getByTestId('product-create-link');
    expect(createLink).toHaveAttribute('href', '/products/new');
    await user.click(createLink);
    expect(startNewProductEntryMock).toHaveBeenCalledTimes(1);
    expect(pushMock).not.toHaveBeenCalled();
  });

  it('applies Ant Design table column filters via GET /products and handles empty state', async () => {
    const user = userEvent.setup();

    apiRequestMock.mockImplementation((path: string) => {
      if (path === '/categories') return Promise.resolve(SAMPLE_CATEGORIES);
      if (path === '/products?page=1&limit=10') {
        return Promise.resolve(SAMPLE_PRODUCTS);
      }
      if (path === '/products?page=1&limit=10&categoryId=cat-1') {
        return Promise.resolve({
          items: [],
          pagination: { page: 1, limit: 10, total: 0, totalPages: 1 },
        });
      }
      return Promise.reject(new Error(`Unexpected path: ${path}`));
    });

    render(<ProductsPage />);

    await waitFor(() => {
      expect(screen.getByTestId('product-row-prod-1')).toBeInTheDocument();
    });

    // Open Ant Design Category column filter popover
    const categoryHeader = screen.getByText('Category').closest('th')!;
    const filterTrigger = within(categoryHeader).getByRole('button');
    await user.click(filterTrigger);

    const option = await screen.findByRole('menuitem', { name: 'Peripherals' });
    await user.click(option);
    await user.click(screen.getByRole('button', { name: 'OK' }));

    await waitFor(() => {
      expect(screen.getByTestId('products-empty')).toBeInTheDocument();
    });
    expect(screen.getByTestId('products-clear-filters')).toBeInTheDocument();
    expect(screen.getByText('Category')).toBeInTheDocument();
    expect(screen.getByText('Status')).toBeInTheDocument();
  });

  it('shows recoverable error banner and retries on failure', async () => {
    const user = userEvent.setup();
    let attempt = 0;

    apiRequestMock.mockImplementation((path: string) => {
      if (path === '/categories') return Promise.resolve(SAMPLE_CATEGORIES);
      if (path.startsWith('/products?')) {
        attempt += 1;
        if (attempt === 1) {
          return Promise.reject(new ApiError(500, 'INTERNAL_SERVER_ERROR', 'Products unavailable'));
        }
        return Promise.resolve(SAMPLE_PRODUCTS);
      }
      return Promise.reject(new Error(`Unexpected path: ${path}`));
    });

    render(<ProductsPage />);

    await waitFor(() => {
      expect(screen.getByTestId('products-error')).toHaveTextContent('Products unavailable');
    });
    expect(screen.queryByTestId('products-empty')).not.toBeInTheDocument();

    await user.click(screen.getByTestId('products-retry'));
    await waitFor(() => {
      expect(screen.getByTestId('product-row-prod-1')).toBeInTheDocument();
    });
  });

  it('shows category error banner when /categories fails and recovers on retry', async () => {
    const user = userEvent.setup();
    let catAttempt = 0;

    apiRequestMock.mockImplementation((path: string) => {
      if (path === '/categories') {
        catAttempt += 1;
        if (catAttempt === 1) {
          return Promise.reject(new ApiError(500, 'INTERNAL_SERVER_ERROR', 'Categories down'));
        }
        return Promise.resolve(SAMPLE_CATEGORIES);
      }
      if (path.startsWith('/products?')) return Promise.resolve(SAMPLE_PRODUCTS);
      return Promise.reject(new Error(`Unexpected path: ${path}`));
    });

    render(<ProductsPage />);

    await waitFor(() => {
      expect(screen.getByTestId('categories-error')).toHaveTextContent('Categories down');
    });

    await user.click(screen.getByTestId('categories-retry'));
    await waitFor(() => {
      expect(screen.queryByTestId('categories-error')).not.toBeInTheDocument();
    });
  });

  it('clears stale items when a filtered /products request fails', async () => {
    const user = userEvent.setup();

    apiRequestMock.mockImplementation((path: string) => {
      if (path === '/categories') return Promise.resolve(SAMPLE_CATEGORIES);
      if (path === '/products?page=1&limit=10') {
        return Promise.resolve(SAMPLE_PRODUCTS);
      }
      if (path === '/products?page=1&limit=10&categoryId=cat-1') {
        return Promise.reject(new ApiError(500, 'INTERNAL_SERVER_ERROR', 'Filter failed'));
      }
      return Promise.reject(new Error(`Unexpected path: ${path}`));
    });

    render(<ProductsPage />);

    await waitFor(() => {
      expect(screen.getByTestId('product-row-prod-1')).toBeInTheDocument();
    });

    const categoryHeader = screen.getByText('Category').closest('th')!;
    await user.click(within(categoryHeader).getByRole('button'));
    await user.click(await screen.findByRole('menuitem', { name: 'Peripherals' }));
    await user.click(screen.getByRole('button', { name: 'OK' }));

    await waitFor(() => {
      expect(screen.getByTestId('products-error')).toHaveTextContent('Filter failed');
    });
    expect(screen.queryByTestId('product-row-prod-1')).not.toBeInTheDocument();
    expect(screen.queryByTestId('products-empty')).not.toBeInTheDocument();
  });
});
