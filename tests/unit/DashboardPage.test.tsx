import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import HomePage from '@/app/page';
import { ApiError } from '@/lib/api';
import type { DashboardSummaryResponse } from '@/types/api';

const replaceMock = vi.fn();
const apiRequestMock = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: replaceMock }),
  usePathname: () => '/',
}));

const MOCK_AUTH = {
  user: { id: 'u1', name: 'Store Admin', email: 'admin@inventory.local', role: 'ADMIN' as const },
  isLoading: false,
  authError: null,
  login: vi.fn(),
  logout: vi.fn(),
  retrySession: vi.fn(),
};

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => MOCK_AUTH,
}));

vi.mock('@/context/ThemeContext', () => ({
  ThemeProvider: ({ children }: { children: React.ReactNode }) => children,
  useTheme: () => ({ theme: 'dark', toggleTheme: vi.fn(), setTheme: vi.fn() }),
}));

vi.mock('@/lib/api', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api')>('@/lib/api');
  return {
    ...actual,
    apiRequest: (...args: unknown[]) => apiRequestMock(...args),
  };
});

const SAMPLE_SUMMARY: DashboardSummaryResponse = {
  products: {
    totalProducts: 12,
    activeProducts: 10,
    inactiveProducts: 2,
    lowStockCount: 3,
    totalStockUnits: '2450',
    estimatedRetailValue: '48120.50',
  },
  lowStockProducts: [
    {
      id: 'p1',
      name: 'Mechanical Keyboard TKL',
      sku: 'PERI-KEYB-002',
      currentStock: 4,
      minimumStock: 5,
      isActive: true,
      categoryName: 'Peripherals',
    },
  ],
  categoryBreakdown: [
    {
      categoryId: 'c1',
      categoryName: 'Peripherals',
      productCount: 5,
      totalStock: '1200',
    },
    {
      categoryId: 'c2',
      categoryName: 'Electronics',
      productCount: 3,
      totalStock: '400',
    },
  ],
  sales: {
    completedCount: 18,
    cancelledCount: 2,
    totalRevenue: '9450.00',
  },
  recentMovements: [
    {
      id: 'm1',
      productId: 'p1',
      productName: 'Mechanical Keyboard TKL',
      productSku: 'PERI-KEYB-002',
      movementType: 'ADJUSTMENT_IN',
      quantity: 10,
      previousStock: 0,
      resultingStock: 10,
      reason: 'Initial stock',
      referenceId: null,
      userId: 'u1',
      userName: 'Store Admin',
      userRole: 'ADMIN',
      createdAt: '2026-12-01T07:00:00.000Z',
    },
  ],
};

describe('DashboardPage', () => {
  beforeEach(() => {
    apiRequestMock.mockReset();
    replaceMock.mockReset();
  });

  it('renders KPI cards, category breakdown, low stock alerts, and recent movements', async () => {
    apiRequestMock.mockResolvedValueOnce(SAMPLE_SUMMARY);

    render(<HomePage />);

    expect(screen.getByText('Inventory snapshot, low-stock alerts, and sales overview')).toBeInTheDocument();

    expect(screen.getByTestId('dashboard-loading')).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByTestId('dashboard-ready')).toBeInTheDocument();
    });

    expect(apiRequestMock).toHaveBeenCalledWith(
      '/dashboard/summary?lowStockLimit=10&recentMovementsLimit=10'
    );
    expect(screen.getByTestId('kpi-total-products')).toHaveTextContent('12');
    expect(screen.getByTestId('kpi-low-stock')).toHaveTextContent('3');
    expect(screen.getByTestId('kpi-sales-revenue')).toHaveTextContent('$9,450.00');
    expect(screen.getByTestId('metric-retail-value')).toHaveTextContent('$48,120.50');
    expect(screen.getByTestId('metric-total-units')).toHaveTextContent('2,450');
    expect(screen.getByTestId('category-pie-chart')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /Stock by Category 3D Pie Chart/i })).toBeInTheDocument();
    expect(screen.getByTestId('category-slice-c1')).toBeInTheDocument();
    expect(screen.getByTestId('category-slice-c2')).toBeInTheDocument();
    expect(screen.getByTestId('category-row-c1')).toHaveTextContent('Peripherals');
    expect(screen.getByTestId('category-row-c1')).toHaveTextContent('1,200 units · 75.0% · 5 SKUs');
    expect(screen.getByTestId('category-row-c2')).toHaveTextContent('400 units · 25.0% · 3 SKUs');
    expect(screen.getByTestId('low-stock-row-p1')).toHaveTextContent('PERI-KEYB-002');
    expect(screen.getByTestId('low-stock-product-link-p1')).toHaveAttribute('href', '/products/p1');
    expect(screen.getByTestId('low-stock-section')).toHaveTextContent(
      'Showing 1 of 3 low-stock products (preview capped at 10)'
    );
    expect(screen.getByTestId('movement-row-m1')).toHaveTextContent('+10');
    expect(screen.getByTestId('last-refreshed')).toHaveTextContent('Updated just now');
  });

  it('renders empty states when no low-stock alerts or movements exist', async () => {
    apiRequestMock.mockResolvedValueOnce({
      ...SAMPLE_SUMMARY,
      lowStockProducts: [],
      categoryBreakdown: [],
      recentMovements: [],
    });

    render(<HomePage />);

    await waitFor(() => {
      expect(screen.getByTestId('dashboard-ready')).toBeInTheDocument();
    });

    expect(screen.getByTestId('low-stock-empty')).toBeInTheDocument();
    expect(screen.getByTestId('category-empty')).toBeInTheDocument();
    expect(screen.getByTestId('recent-movements-empty')).toBeInTheDocument();
  });

  it('renders zero-stock chart state when all categories have 0 units', async () => {
    apiRequestMock.mockResolvedValueOnce({
      ...SAMPLE_SUMMARY,
      categoryBreakdown: [
        { categoryId: 'c1', categoryName: 'Peripherals', productCount: 2, totalStock: '0' },
      ],
    });

    render(<HomePage />);

    await waitFor(() => {
      expect(screen.getByTestId('dashboard-ready')).toBeInTheDocument();
    });

    expect(screen.getByTestId('category-zero-stock')).toHaveTextContent('No stock to chart');
  });

  it('refreshes dashboard data with dedupe: false when clicking Refresh', async () => {
    const user = userEvent.setup();
    apiRequestMock
      .mockResolvedValueOnce(SAMPLE_SUMMARY)
      .mockResolvedValueOnce({
        ...SAMPLE_SUMMARY,
        products: { ...SAMPLE_SUMMARY.products, totalProducts: 15 },
      });

    render(<HomePage />);

    await waitFor(() => {
      expect(screen.getByTestId('kpi-total-products')).toHaveTextContent('12');
    });

    await user.click(screen.getByTestId('dashboard-refresh'));

    await waitFor(() => {
      expect(screen.getByTestId('kpi-total-products')).toHaveTextContent('15');
    });
    expect(apiRequestMock).toHaveBeenCalledTimes(2);
    expect(apiRequestMock).toHaveBeenLastCalledWith(
      '/dashboard/summary?lowStockLimit=10&recentMovementsLimit=10',
      { dedupe: false }
    );
  });

  it('shows recoverable error banner and retries with dedupe: false on failure', async () => {
    const user = userEvent.setup();
    apiRequestMock
      .mockRejectedValueOnce(new ApiError(500, 'INTERNAL_SERVER_ERROR', 'Database unavailable'))
      .mockResolvedValueOnce(SAMPLE_SUMMARY);

    render(<HomePage />);

    await waitFor(() => {
      expect(screen.getByTestId('dashboard-error')).toHaveTextContent('Database unavailable');
    });

    await user.click(screen.getByTestId('dashboard-retry'));

    await waitFor(() => {
      expect(screen.getByTestId('dashboard-ready')).toBeInTheDocument();
    });
    expect(apiRequestMock).toHaveBeenLastCalledWith(
      '/dashboard/summary?lowStockLimit=10&recentMovementsLimit=10',
      { dedupe: false }
    );
  });

  it('keeps SVG keys stable and unique without React key warnings when categories change', async () => {
    const user = userEvent.setup();
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    apiRequestMock
      .mockResolvedValueOnce({
        ...SAMPLE_SUMMARY,
        categoryBreakdown: [
          { categoryId: 'c1', categoryName: 'Peripherals', productCount: 5, totalStock: '1200' },
        ],
      })
      .mockResolvedValueOnce({
        ...SAMPLE_SUMMARY,
        categoryBreakdown: [
          { categoryId: 'c2', categoryName: 'Displays', productCount: 3, totalStock: '400' },
          { categoryId: 'c1', categoryName: 'Peripherals', productCount: 5, totalStock: '1200' },
          { categoryId: 'c3', categoryName: 'Cables', productCount: 2, totalStock: '200' },
        ],
      });

    try {
      render(<HomePage />);

      await waitFor(() => {
        expect(screen.getByTestId('category-slice-c1')).toBeInTheDocument();
      });

      await user.click(screen.getByTestId('dashboard-refresh'));

      await waitFor(() => {
        expect(screen.getByTestId('category-slice-c3')).toBeInTheDocument();
      });
      expect(screen.getByTestId('category-slice-c2')).toBeInTheDocument();
      expect(screen.getByTestId('category-slice-c1')).toBeInTheDocument();

      const keyWarnings = errorSpy.mock.calls.filter((args) =>
        args.some((arg) => typeof arg === 'string' && arg.toLowerCase().includes('key'))
      );
      expect(keyWarnings).toHaveLength(0);
    } finally {
      errorSpy.mockRestore();
    }
  });
});
