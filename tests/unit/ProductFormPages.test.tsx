import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import NewProductPage from '@/app/products/new/page';
import EditProductPage from '@/app/products/[id]/edit/page';
import { ApiError } from '@/lib/api';
import type { ProductDetailResponse } from '@/types/api';

const pushMock = vi.fn();
const apiRequestMock = vi.fn();
const showToastMock = vi.fn();
let mockRole: 'ADMIN' | 'STAFF' = 'ADMIN';

const CATEGORY_ID = '11111111-1111-4111-8111-111111111111';
const PRODUCT_ID = '22222222-2222-4222-8222-222222222222';
const SAMPLE_DETAIL: ProductDetailResponse = {
  product: {
    id: PRODUCT_ID,
    name: 'Desk Lamp',
    sku: 'LAMP-01',
    description: 'LED lamp',
    categoryId: CATEGORY_ID,
    categoryName: 'Lighting',
    sellingPrice: '25.00',
    currentStock: 7,
    minimumStock: 2,
    isActive: true,
    isLowStock: false,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
  },
  recentMovements: [],
};

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock }),
  useParams: () => ({ id: PRODUCT_ID }),
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock('@/components/AppShell', () => ({
  AppShell: ({ children }: { children: React.ReactNode }) => <main>{children}</main>,
}));

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'user-1', name: 'Test Admin', email: 'admin@example.test', role: mockRole },
    isLoading: false,
  }),
}));

vi.mock('@/context/ToastContext', () => ({ useToast: () => ({ showToast: showToastMock }) }));
vi.mock('@/context/ProductCreateResetContext', () => ({
  useProductCreateReset: () => ({ entryId: 0, startNewProductEntry: vi.fn() }),
}));

vi.mock('@/lib/api', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api')>('@/lib/api');
  return { ...actual, apiRequest: (...args: unknown[]) => apiRequestMock(...args) };
});

describe('product create and edit pages', () => {
  beforeEach(() => {
    mockRole = 'ADMIN';
    pushMock.mockReset();
    apiRequestMock.mockReset();
    showToastMock.mockReset();
    apiRequestMock.mockImplementation((path: string) => {
      if (path === '/categories') {
        return Promise.resolve({ categories: [{ id: CATEGORY_ID, name: 'Lighting', description: null }] });
      }
      if (path === `/products/${PRODUCT_ID}`) return Promise.resolve(SAMPLE_DETAIL);
      return Promise.reject(new Error(`Unexpected request: ${path}`));
    });
  });

  it('creates a product with valid input, shows success, and navigates to its detail', async () => {
    const user = userEvent.setup();
    apiRequestMock.mockImplementation((path: string, options?: { method?: string }) => {
      if (path === '/categories') {
        return Promise.resolve({ categories: [{ id: CATEGORY_ID, name: 'Lighting', description: null }] });
      }
      if (path === '/products' && options?.method === 'POST') {
        return Promise.resolve({ product: { ...SAMPLE_DETAIL.product, id: PRODUCT_ID } });
      }
      return Promise.reject(new Error(`Unexpected request: ${path}`));
    });

    render(<NewProductPage />);
    await screen.findByRole('option', { name: 'Lighting' });
    await user.type(screen.getByTestId('product-name'), 'Desk Lamp');
    await user.type(screen.getByTestId('product-sku'), 'LAMP-01');
    await user.selectOptions(screen.getByTestId('product-category'), CATEGORY_ID);
    await user.type(screen.getByTestId('product-selling-price'), '25.00');
    await user.click(screen.getByTestId('product-submit'));

    await waitFor(() => expect(pushMock).toHaveBeenCalledWith(`/products/${PRODUCT_ID}`));
    expect(apiRequestMock).toHaveBeenCalledWith('/products', {
      method: 'POST',
      body: {
        name: 'Desk Lamp', sku: 'LAMP-01', description: null, categoryId: CATEGORY_ID,
        sellingPrice: '25.00', minimumStock: 0, isActive: true,
      },
    });
    expect(showToastMock).toHaveBeenCalledWith({ type: 'success', message: 'Desk Lamp was created.' });
  });

  it('guards against two rapid create submissions', async () => {
    const user = userEvent.setup();
    let finishCreate!: (value: { product: ProductDetailResponse['product'] }) => void;
    apiRequestMock.mockImplementation((path: string, options?: { method?: string }) => {
      if (path === '/categories') return Promise.resolve({ categories: [{ id: CATEGORY_ID, name: 'Lighting', description: null }] });
      if (path === '/products' && options?.method === 'POST') {
        return new Promise((resolve) => { finishCreate = resolve; });
      }
      return Promise.reject(new Error(`Unexpected request: ${path}`));
    });

    render(<NewProductPage />);
    await screen.findByRole('option', { name: 'Lighting' });
    await user.type(screen.getByTestId('product-name'), 'Desk Lamp');
    await user.type(screen.getByTestId('product-sku'), 'LAMP-01');
    await user.selectOptions(screen.getByTestId('product-category'), CATEGORY_ID);
    await user.type(screen.getByTestId('product-selling-price'), '25.00');
    const form = screen.getByTestId('product-submit').closest('form');
    expect(form).not.toBeNull();
    fireEvent.submit(form!);
    fireEvent.submit(form!);

    await waitFor(() => {
      expect(apiRequestMock.mock.calls.filter((call) => call[0] === '/products')).toHaveLength(1);
    });
    expect(screen.getByTestId('product-name')).toBeDisabled();
    expect(screen.getByRole('link', { name: 'Cancel' })).toHaveAttribute('aria-disabled', 'true');
    finishCreate({ product: SAMPLE_DETAIL.product });
    await waitFor(() => expect(pushMock).toHaveBeenCalledWith(`/products/${PRODUCT_ID}`));
  });

  it('shows client validation and does not submit invalid values', async () => {
    const user = userEvent.setup();
    render(<NewProductPage />);
    await screen.findByRole('option', { name: 'Lighting' });
    await user.click(screen.getByTestId('product-submit'));
    expect(await screen.findByText('Name is required.')).toBeInTheDocument();
    expect(apiRequestMock).toHaveBeenCalledTimes(1);
  });

  it('renders a duplicate SKU response inline without repeating it in a toast', async () => {
    const user = userEvent.setup();
    apiRequestMock.mockImplementation((path: string, options?: { method?: string }) => {
      if (path === '/categories') return Promise.resolve({ categories: [{ id: CATEGORY_ID, name: 'Lighting', description: null }] });
      if (path === '/products' && options?.method === 'POST') {
        return Promise.reject(new ApiError(409, 'DUPLICATE_SKU', 'That SKU is already in use.'));
      }
      return Promise.reject(new Error(`Unexpected request: ${path}`));
    });
    render(<NewProductPage />);
    await screen.findByRole('option', { name: 'Lighting' });
    await user.type(screen.getByTestId('product-name'), 'Desk Lamp');
    await user.type(screen.getByTestId('product-sku'), 'LAMP-01');
    await user.selectOptions(screen.getByTestId('product-category'), CATEGORY_ID);
    await user.type(screen.getByTestId('product-selling-price'), '25.00');
    await user.click(screen.getByTestId('product-submit'));
    expect(await screen.findByTestId('product-sku-error')).toHaveTextContent('already in use');
    expect(screen.queryByTestId('product-form-error')).not.toBeInTheDocument();
    expect(showToastMock).not.toHaveBeenCalledWith({ type: 'error', message: 'That SKU is already in use.' });
  });

  it('does not fetch categories or submit when a STAFF user opens create directly', async () => {
    mockRole = 'STAFF';
    render(<NewProductPage />);
    expect(await screen.findByTestId('product-admin-guard')).toBeInTheDocument();
    expect(apiRequestMock).not.toHaveBeenCalled();
  });

  it('allows retry after the category request fails on create', async () => {
    const user = userEvent.setup();
    let attempts = 0;
    apiRequestMock.mockImplementation((path: string) => {
      if (path !== '/categories') return Promise.reject(new Error(`Unexpected request: ${path}`));
      attempts += 1;
      return attempts === 1
        ? Promise.reject(new ApiError(500, 'HTTP_ERROR', 'Category service unavailable.'))
        : Promise.resolve({ categories: [{ id: CATEGORY_ID, name: 'Lighting', description: null }] });
    });
    render(<NewProductPage />);
    expect(await screen.findByTestId('product-categories-error')).toHaveTextContent('Category service unavailable');
    await user.click(screen.getByTestId('product-categories-retry'));
    expect(await screen.findByTestId('product-name')).toBeInTheDocument();
    expect(attempts).toBe(2);
  });

  it('loads edit data, shows stock read-only, and PUTs no stock/status fields', async () => {
    const user = userEvent.setup();
    render(<EditProductPage />);
    expect(await screen.findByTestId('product-current-stock')).toHaveTextContent('7 units');
    fireEvent.change(screen.getByTestId('product-name'), { target: { value: 'Updated Lamp' } });
    apiRequestMock.mockImplementation((path: string, options?: { method?: string; body?: unknown }) => {
      if (path === '/categories') return Promise.resolve({ categories: [{ id: CATEGORY_ID, name: 'Lighting', description: null }] });
      if (path === `/products/${PRODUCT_ID}` && options?.method === 'PUT') return Promise.resolve({ product: SAMPLE_DETAIL.product });
      if (path === `/products/${PRODUCT_ID}` && !options?.method) return Promise.resolve(SAMPLE_DETAIL);
      return Promise.reject(new Error(`Unexpected request: ${path}`));
    });
    await user.click(screen.getByTestId('product-submit'));
    await waitFor(() => expect(apiRequestMock).toHaveBeenCalledWith(`/products/${PRODUCT_ID}`, expect.objectContaining({ method: 'PUT' })));
    const putCall = apiRequestMock.mock.calls.find((call) => call[0] === `/products/${PRODUCT_ID}` && call[1]?.method === 'PUT');
    expect(putCall?.[1]?.body).not.toHaveProperty('currentStock');
    expect(putCall?.[1]?.body).not.toHaveProperty('isActive');
  });

  it('blocks direct edit requests for STAFF', async () => {
    mockRole = 'STAFF';
    render(<EditProductPage />);
    expect(await screen.findByTestId('product-admin-guard')).toBeInTheDocument();
    expect(apiRequestMock).not.toHaveBeenCalled();
  });

  it('shows a retryable 404 state when the product disappears during edit loading', async () => {
    const user = userEvent.setup();
    let productAttempts = 0;
    apiRequestMock.mockImplementation((path: string) => {
      if (path === '/categories') return Promise.resolve({ categories: [{ id: CATEGORY_ID, name: 'Lighting', description: null }] });
      if (path === `/products/${PRODUCT_ID}`) {
        productAttempts += 1;
        return productAttempts === 1
          ? Promise.reject(new ApiError(404, 'PRODUCT_NOT_FOUND', 'Product not found.'))
          : Promise.resolve(SAMPLE_DETAIL);
      }
      return Promise.reject(new Error(`Unexpected request: ${path}`));
    });
    render(<EditProductPage />);
    expect(await screen.findByTestId('product-edit-load-error')).toHaveTextContent('Product not found');
    await user.click(screen.getByTestId('product-edit-retry'));
    expect(await screen.findByTestId('product-current-stock')).toHaveTextContent('7 units');
    expect(productAttempts).toBe(2);
  });

  it('keeps the loaded product form visible when categories fail and retries them independently', async () => {
    const user = userEvent.setup();
    let categoryAttempts = 0;
    apiRequestMock.mockImplementation((path: string) => {
      if (path === '/categories') {
        categoryAttempts += 1;
        return categoryAttempts === 1
          ? Promise.reject(new ApiError(503, 'HTTP_ERROR', 'Categories unavailable.'))
          : Promise.resolve({ categories: [{ id: CATEGORY_ID, name: 'Lighting', description: null }] });
      }
      if (path === `/products/${PRODUCT_ID}`) return Promise.resolve(SAMPLE_DETAIL);
      return Promise.reject(new Error(`Unexpected request: ${path}`));
    });

    render(<EditProductPage />);
    expect(await screen.findByTestId('product-current-stock')).toHaveTextContent('7 units');
    expect(screen.getByTestId('product-edit-categories-notice')).toHaveTextContent('Categories unavailable');
    expect(screen.getByTestId('product-name')).toHaveValue('Desk Lamp');
    expect(screen.getByTestId('product-category')).toBeDisabled();

    await user.click(screen.getByTestId('product-edit-categories-retry'));
    expect(await screen.findByRole('option', { name: 'Lighting' })).toBeInTheDocument();
    expect(screen.getByTestId('product-name')).toHaveValue('Desk Lamp');
    expect(categoryAttempts).toBe(2);
  });
});
