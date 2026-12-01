'use client';

import type { TableColumnsType, TableProps } from 'antd';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { DataTable } from '@/components/ui/DataTable';
import { DiamondLoader } from '@/components/ui/DiamondLoader';
import { useAuth } from '@/context/AuthContext';
import { useProductCreateReset } from '@/context/ProductCreateResetContext';
import { ApiError, apiRequest } from '@/lib/api';
import { formatCurrencyString } from '@/lib/format';
import type {
  CategoriesListResponse,
  CategoryItem,
  PaginatedProductsResponse,
  PaginationMeta,
  ProductDto,
} from '@/types/api';

const PAGE_SIZE = 10;

export default function ProductsPage() {
  const { user, isLoading: authLoading } = useAuth();
  const { startNewProductEntry } = useProductCreateReset();
  const userId = user?.id;

  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [categoriesError, setCategoriesError] = useState<string | null>(null);
  const [categoriesReloadNonce, setCategoriesReloadNonce] = useState(0);
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [statusFilter, setStatusFilter] = useState<'' | 'true' | 'false'>('');
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [reloadNonce, setReloadNonce] = useState(0);

  const [items, setItems] = useState<ProductDto[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: PAGE_SIZE,
    total: 0,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestEpochRef = useRef(0);

  function openCreateProduct(event: React.MouseEvent<HTMLAnchorElement>) {
    if (
      event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey ||
      event.shiftKey || event.altKey
    ) return;
    startNewProductEntry();
  }

  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === debouncedQ) {
      return;
    }
    const timer = window.setTimeout(() => {
      setLoading(true);
      setDebouncedQ(trimmed);
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput, debouncedQ]);

  useEffect(() => {
    if (authLoading || !userId) {
      return;
    }

    let cancelled = false;
    apiRequest<CategoriesListResponse>('/categories')
      .then((res) => {
        if (!cancelled) {
          setCategories(Array.isArray(res.categories) ? res.categories : []);
          setCategoriesError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setCategories([]);
          setCategoriesError(
            err instanceof ApiError ? err.message : 'Unable to load category filters.'
          );
        }
      });

    return () => {
      cancelled = true;
    };
  }, [authLoading, userId, categoriesReloadNonce]);

  useEffect(() => {
    if (authLoading || !userId) {
      return;
    }

    let cancelled = false;
    const epoch = ++requestEpochRef.current;
    const params = new URLSearchParams();
    params.set('page', String(page));
    params.set('limit', String(PAGE_SIZE));
    if (debouncedQ) params.set('q', debouncedQ);
    if (categoryId) params.set('categoryId', categoryId);
    if (statusFilter) params.set('isActive', statusFilter);
    if (lowStockOnly) params.set('lowStockOnly', 'true');

    apiRequest<PaginatedProductsResponse>(`/products?${params.toString()}`)
      .then((res) => {
        if (cancelled || epoch !== requestEpochRef.current) {
          return;
        }
        setItems(res.items);
        setPagination(res.pagination);
        setError(null);
      })
      .catch((err: unknown) => {
        if (cancelled || epoch !== requestEpochRef.current) {
          return;
        }
        setItems([]);
        setPagination({ page, limit: PAGE_SIZE, total: 0, totalPages: 1 });
        setError(
          err instanceof ApiError ? err.message : 'Unable to load products. Please try again.'
        );
      })
      .finally(() => {
        if (!cancelled && epoch === requestEpochRef.current) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [authLoading, userId, debouncedQ, categoryId, statusFilter, lowStockOnly, page, reloadNonce]);

  function handleRetry() {
    setLoading(true);
    setError(null);
    setReloadNonce((n) => n + 1);
  }

  function handleRetryCategories() {
    setCategoriesError(null);
    setCategoriesReloadNonce((n) => n + 1);
  }

  function handleResetAllFilters() {
    setLoading(true);
    setSearchInput('');
    setDebouncedQ('');
    setCategoryId('');
    setStatusFilter('');
    setLowStockOnly(false);
    setPage(1);
  }

  const handleTableChange: TableProps<ProductDto>['onChange'] = (nextPagination, filters) => {
    const nextCategory = (filters.categoryName?.[0] as string | undefined) ?? '';
    const nextLowStock = filters.currentStock?.[0] === 'true';
    const nextStatus = ((filters.isActive?.[0] as string | undefined) ?? '') as '' | 'true' | 'false';

    const filtersChanged =
      nextCategory !== categoryId ||
      nextLowStock !== lowStockOnly ||
      nextStatus !== statusFilter;

    setLoading(true);
    setCategoryId(nextCategory);
    setLowStockOnly(nextLowStock);
    setStatusFilter(nextStatus);
    setPage(filtersChanged ? 1 : (nextPagination.current ?? 1));
  };

  const hasActiveFilters = Boolean(debouncedQ || categoryId || statusFilter || lowStockOnly);

  const columns: TableColumnsType<ProductDto> = [
    {
      title: 'SKU',
      dataIndex: 'sku',
      key: 'sku',
      render: (sku: string) => <span className="font-mono text-xs text-text-muted">{sku}</span>,
    },
    {
      title: 'Product',
      dataIndex: 'name',
      key: 'name',
      render: (name: string, record) => (
        <Link
          href={`/products/${record.id}`}
          data-testid={`product-link-${record.id}`}
          className="font-medium underline underline-offset-4"
        >
          {name}
        </Link>
      ),
    },
    {
      title: 'Category',
      dataIndex: 'categoryName',
      key: 'categoryName',
      filters: categoriesError
        ? undefined
        : categories.map((cat) => ({ text: cat.name, value: cat.id })),
      filterMultiple: false,
      filteredValue: categoryId ? [categoryId] : null,
      render: (cat: string | null) => <span className="text-text-muted">{cat ?? '—'}</span>,
    },
    {
      title: 'Price',
      dataIndex: 'sellingPrice',
      key: 'sellingPrice',
      align: 'right',
      render: (price: string) => (
        <span className="font-mono text-xs font-medium text-text-primary">
          {formatCurrencyString(price)}
        </span>
      ),
    },
    {
      title: 'Stock',
      dataIndex: 'currentStock',
      key: 'currentStock',
      align: 'right',
      filters: [{ text: 'Low Stock Only', value: 'true' }],
      filterMultiple: false,
      filteredValue: lowStockOnly ? ['true'] : null,
      render: (_: number, record) => (
        <div className="inline-flex items-center gap-2">
          <span className="font-mono text-xs text-text-primary">
            {record.currentStock} / {record.minimumStock}
          </span>
          {record.isLowStock && (
            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold border bg-[var(--badge-coral-bg)] text-accent-coral border-[var(--badge-coral-border)]">
              Low
            </span>
          )}
        </div>
      ),
    },
    {
      title: 'Status',
      dataIndex: 'isActive',
      key: 'isActive',
      align: 'right',
      filters: [
        { text: 'Active', value: 'true' },
        { text: 'Inactive', value: 'false' },
      ],
      filterMultiple: false,
      filteredValue: statusFilter ? [statusFilter] : null,
      render: (isActive: boolean) => (
        <span
          className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
            isActive
              ? 'bg-[var(--badge-mint-bg)] text-[var(--badge-mint-text)] border-[var(--badge-mint-border)]'
              : 'bg-input-bg text-text-muted border-border-subtle'
          }`}
        >
          {isActive ? 'Active' : 'Inactive'}
        </span>
      ),
    },
  ];

  return (
    <AppShell title="Products">
      <div className="space-y-5">
        {categoriesError && (
          <div
            data-testid="categories-error"
            role="alert"
            className="card-surface border-[var(--badge-yellow-border)] bg-[var(--badge-yellow-bg)] p-3.5 flex flex-wrap items-center justify-between gap-3"
          >
            <p className="text-xs font-medium text-[var(--badge-yellow-text)]">
              Category filters unavailable: {categoriesError}
            </p>
            <button
              type="button"
              data-testid="categories-retry"
              onClick={handleRetryCategories}
              className="rounded-xl border border-[var(--badge-yellow-border)] bg-surface px-3 py-1.5 text-xs font-medium text-text-primary hover:bg-surface-hover transition cursor-pointer"
            >
              Retry Categories
            </button>
          </div>
        )}

        {error && (
          <div
            data-testid="products-error"
            role="alert"
            className="card-surface border-[var(--badge-coral-border)] bg-[var(--badge-coral-bg)] p-4 flex flex-wrap items-center justify-between gap-3"
          >
            <p className="text-sm text-accent-coral">{error}</p>
            <button
              type="button"
              data-testid="products-retry"
              onClick={handleRetry}
              className="rounded-xl border border-[var(--badge-coral-border)] bg-surface px-3 py-1.5 text-xs font-medium text-text-primary hover:bg-surface-hover transition cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {loading && items.length === 0 && !hasActiveFilters ? (
          <div className="card-surface">
            <DiamondLoader testId="products-loading" />
          </div>
        ) : (
          <DataTable<ProductDto>
            testId="products-table-section"
            title="Product Catalog"
            subtitle={`Showing ${PAGE_SIZE} items per page`}
            dataSource={items}
            columns={columns}
            rowKey="id"
            loading={loading}
            searchValue={searchInput}
            searchPlaceholder="Search name or SKU..."
            onSearchChange={setSearchInput}
            onTableChange={handleTableChange}
            rowTestId={(record) => `product-row-${record.id}`}
            actions={
              <div className="flex flex-wrap items-center gap-2.5">
                {hasActiveFilters && (
                  <button
                    type="button"
                    data-testid="products-clear-filters"
                    onClick={handleResetAllFilters}
                    className="rounded-xl border border-border-subtle bg-input-bg px-3 py-1.5 text-xs font-medium text-text-primary hover:bg-surface-hover transition cursor-pointer"
                  >
                    Clear filters
                  </button>
                )}
                {user?.role === 'ADMIN' && (
                  <Link
                    href="/products/new"
                    data-testid="product-create-link"
                    onClick={openCreateProduct}
                    className="btn-primary inline-flex items-center px-3 py-1.5 text-xs font-semibold"
                  >
                    New Product
                  </Link>
                )}
              </div>
            }
            pagination={{
              current: pagination.page,
              pageSize: PAGE_SIZE,
              total: pagination.total,
              showSizeChanger: false,
              showTotal: (total, range) => `${range[0]}–${range[1]} of ${total}`,
            }}
            emptyState={
              <div
                data-testid="products-empty"
                className="rounded-xl border border-border-subtle bg-canvas px-4 py-10 text-center text-sm text-text-muted"
              >
                No products match your current search or filters.
              </div>
            }
          />
        )}
      </div>
    </AppShell>
  );
}
