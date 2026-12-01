'use client';

import type { TableColumnsType } from 'antd';
import { ArrowLeft, Pencil } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Suspense, useEffect, useRef, useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DataTable } from '@/components/ui/DataTable';
import { DiamondLoader } from '@/components/ui/DiamondLoader';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { ApiError, apiRequest } from '@/lib/api';
import { formatCurrencyString, formatDateTime } from '@/lib/format';
import type {
  MovementType,
  ProductDetailResponse,
  ProductDto,
  ProductRecentMovement,
  ProductStatusResponse,
} from '@/types/api';

const MOVEMENT_LABELS: Record<MovementType, { label: string; className: string }> = {
  ADJUSTMENT_IN: { label: 'Adjustment In', className: 'text-[var(--badge-mint-text)]' },
  ADJUSTMENT_OUT: { label: 'Adjustment Out', className: 'text-[var(--badge-yellow-text)]' },
  SALE: { label: 'Sale', className: 'text-[var(--badge-lavender-text)]' },
  SALE_CANCEL: { label: 'Sale Cancel', className: 'text-accent-coral' },
};

const MOVEMENT_COLUMNS: TableColumnsType<ProductRecentMovement> = [
  {
    title: 'Type',
    dataIndex: 'movementType',
    key: 'movementType',
    render: (type: MovementType) => {
      const style = MOVEMENT_LABELS[type];
      return <span className={`text-xs font-semibold ${style.className}`}>{style.label}</span>;
    },
  },
  {
    title: 'Change',
    dataIndex: 'quantity',
    key: 'quantity',
    align: 'right',
    render: (_: number, record) => {
      const isIncrease =
        record.movementType === 'ADJUSTMENT_IN' || record.movementType === 'SALE_CANCEL';
      return (
        <div className="font-mono text-xs">
          <span className={isIncrease ? 'text-[var(--badge-mint-text)]' : 'text-accent-coral'}>
            {isIncrease ? `+${record.quantity}` : `-${record.quantity}`}
          </span>
          <span className="text-text-muted block text-[11px]">
            {record.previousStock} → {record.resultingStock}
          </span>
        </div>
      );
    },
  },
  {
    title: 'Reason',
    dataIndex: 'reason',
    key: 'reason',
    render: (reason: string) => <span className="text-xs text-text-muted">{reason}</span>,
  },
  {
    title: 'By',
    dataIndex: 'userName',
    key: 'userName',
    render: (name: string | null) => (
      <span className="text-xs text-text-muted">{name ?? '—'}</span>
    ),
  },
  {
    title: 'When',
    dataIndex: 'createdAt',
    key: 'createdAt',
    align: 'right',
    render: (iso: string) => (
      <span className="text-xs text-text-muted whitespace-nowrap">{formatDateTime(iso)}</span>
    ),
  },
];

function getStatusButtonLabel(isActive: boolean, statusPending: boolean): string {
  if (statusPending) {
    return 'Updating...';
  }
  return isActive ? 'Deactivate Product' : 'Activate Product';
}

function ProductDetailHeader({
  product,
  isAdmin,
  statusPending,
  onRequestToggle,
}: Readonly<{
  product: ProductDto | null;
  isAdmin: boolean;
  statusPending: boolean;
  onRequestToggle: () => void;
}>) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <Link
        href="/products"
        data-testid="back-to-products"
        className="inline-flex items-center gap-2 text-xs font-medium text-text-muted hover:text-text-primary transition"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Products
      </Link>

      {isAdmin && product && (
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href={`/products/${product.id}/edit`}
            data-testid="product-edit-link"
            className="inline-flex items-center gap-2 rounded-xl border border-border-subtle bg-input-bg px-4 py-2 text-xs font-semibold text-text-primary hover:bg-surface-hover"
          >
            <Pencil className="h-3.5 w-3.5" /> Edit Product
          </Link>
          <button
            type="button"
            data-testid="product-status-toggle"
            disabled={statusPending}
            onClick={onRequestToggle}
            className={`px-4 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer disabled:opacity-55 ${
              product.isActive
                ? 'bg-[var(--badge-coral-bg)] text-accent-coral border-[var(--badge-coral-border)]'
                : 'bg-[var(--badge-mint-bg)] text-[var(--badge-mint-text)] border-[var(--badge-mint-border)]'
            }`}
          >
            {getStatusButtonLabel(product.isActive, statusPending)}
          </button>
        </div>
      )}
    </div>
  );
}

function ProductDetailCard({ product }: Readonly<{ product: ProductDto }>) {
  return (
    <section data-testid="product-detail-card" className="card-surface p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-mono text-xs text-text-muted">{product.sku}</p>
          <h2 className="text-2xl font-semibold text-text-primary mt-1">{product.name}</h2>
          {product.description && (
            <p className="text-sm text-text-muted mt-2 max-w-2xl">{product.description}</p>
          )}
        </div>

        <div className="flex items-center gap-2">
          {product.isLowStock && (
            <span
              data-testid="product-low-stock-badge"
              className="px-3 py-1 rounded-full text-xs font-semibold border bg-[var(--badge-coral-bg)] text-accent-coral border-[var(--badge-coral-border)]"
            >
              Low Stock
            </span>
          )}
          <span
            data-testid="product-active-badge"
            className={`px-3 py-1 rounded-full text-xs font-semibold border ${
              product.isActive
                ? 'bg-[var(--badge-mint-bg)] text-[var(--badge-mint-text)] border-[var(--badge-mint-border)]'
                : 'bg-input-bg text-text-muted border-border-subtle'
            }`}
          >
            {product.isActive ? 'Active' : 'Inactive'}
          </span>
        </div>
      </div>

      <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-border-subtle">
        <div className="rounded-xl bg-input-bg border border-border-subtle p-3.5">
          <dt className="text-xs text-text-muted">Category</dt>
          <dd className="text-sm font-semibold text-text-primary mt-1">
            {product.categoryName ?? '—'}
          </dd>
        </div>
        <div className="rounded-xl bg-input-bg border border-border-subtle p-3.5">
          <dt className="text-xs text-text-muted">Selling Price</dt>
          <dd className="text-sm font-semibold text-text-primary mt-1 font-mono">
            {formatCurrencyString(product.sellingPrice)}
          </dd>
        </div>
        <div className="rounded-xl bg-input-bg border border-border-subtle p-3.5">
          <dt className="text-xs text-text-muted">Current Stock</dt>
          <dd className="text-sm font-semibold text-text-primary mt-1 font-mono">
            {product.currentStock} units
          </dd>
        </div>
        <div className="rounded-xl bg-input-bg border border-border-subtle p-3.5">
          <dt className="text-xs text-text-muted">Minimum Stock</dt>
          <dd className="text-sm font-semibold text-text-primary mt-1 font-mono">
            {product.minimumStock} units
          </dd>
        </div>
      </dl>

      <p className="text-xs text-text-muted">Last updated {formatDateTime(product.updatedAt)}</p>
    </section>
  );
}

function ProductDetailBody({
  loading,
  product,
  recentMovements,
}: Readonly<{
  loading: boolean;
  product: ProductDto | null;
  recentMovements: ProductRecentMovement[];
}>) {
  if (loading && !product) {
    return (
      <div className="card-surface">
        <DiamondLoader testId="product-detail-loading" />
      </div>
    );
  }

  if (!product) {
    return null;
  }

  return (
    <>
      <ProductDetailCard product={product} />
      <DataTable<ProductRecentMovement>
        testId="product-movements-section"
        title="Recent Movements"
        subtitle="Preview of up to 10 most recent stock movements"
        dataSource={recentMovements}
        columns={MOVEMENT_COLUMNS}
        rowKey="id"
        pageSize={10}
        scrollX={620}
        rowTestId={(record) => `product-movement-row-${record.id}`}
        emptyState={
          <div
            data-testid="product-movements-empty"
            className="rounded-xl border border-border-subtle bg-canvas px-4 py-8 text-center text-sm text-text-muted"
          >
            No stock movements recorded for this product yet.
          </div>
        }
      />
    </>
  );
}

function ProductDetailContent({ productId }: Readonly<{ productId?: string }>) {
  const { user, isLoading: authLoading } = useAuth();
  const { showToast } = useToast();
  const userId = user?.id;
  const isAdmin = user?.role === 'ADMIN';

  const [product, setProduct] = useState<ProductDto | null>(null);
  const [recentMovements, setRecentMovements] = useState<ProductRecentMovement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [statusPending, setStatusPending] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);
  const requestEpochRef = useRef(0);
  const statusToggleInFlightRef = useRef(false);

  useEffect(() => {
    if (authLoading || !userId || !productId) {
      return;
    }

    let cancelled = false;
    const epoch = ++requestEpochRef.current;
    apiRequest<ProductDetailResponse>(`/products/${productId}`)
      .then((res) => {
        if (cancelled || epoch !== requestEpochRef.current) {
          return;
        }
        setProduct(res.product);
        setRecentMovements(res.recentMovements);
        setError(null);
      })
      .catch((err: unknown) => {
        if (cancelled || epoch !== requestEpochRef.current) {
          return;
        }
        setError(
          err instanceof ApiError
            ? err.message
            : 'Unable to load product details. Please try again.'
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
  }, [authLoading, userId, productId, reloadNonce]);

  function handleRetry() {
    setLoading(true);
    setError(null);
    setReloadNonce((n) => n + 1);
  }

  async function handleConfirmStatusToggle() {
    if (statusToggleInFlightRef.current || !product || !isAdmin) {
      return;
    }
    statusToggleInFlightRef.current = true;
    setStatusPending(true);
    setStatusError(null);

    try {
      const res = await apiRequest<ProductStatusResponse>(`/products/${product.id}/status`, {
        method: 'PATCH',
        body: { isActive: !product.isActive },
      });
      setProduct(res.product);
      setConfirmOpen(false);
      showToast({
        type: 'success',
        message: `${res.product.name} ${res.product.isActive ? 'activated' : 'deactivated'}.`,
      });
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Unable to update product status.';
      setStatusError(msg);
      setConfirmOpen(false);
      showToast({ type: 'error', message: msg });
    } finally {
      statusToggleInFlightRef.current = false;
      setStatusPending(false);
    }
  }

  return (
    <AppShell title="Product Details">
      <div className="space-y-6">
        <ProductDetailHeader
          product={product}
          isAdmin={isAdmin}
          statusPending={statusPending}
          onRequestToggle={() => setConfirmOpen(true)}
        />

        {statusError && (
          <div
            data-testid="product-status-error"
            role="alert"
            className="card-surface border-[var(--badge-coral-border)] bg-[var(--badge-coral-bg)] p-4 text-sm text-accent-coral"
          >
            {statusError}
          </div>
        )}

        {error && (
          <div
            data-testid="product-detail-error"
            role="alert"
            className="card-surface border-[var(--badge-coral-border)] bg-[var(--badge-coral-bg)] p-4 flex flex-wrap items-center justify-between gap-3"
          >
            <p className="text-sm text-accent-coral">{error}</p>
            <button
              type="button"
              data-testid="product-detail-retry"
              onClick={handleRetry}
              className="rounded-xl border border-[var(--badge-coral-border)] bg-surface px-3 py-1.5 text-xs font-medium text-text-primary hover:bg-surface-hover transition cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        <ProductDetailBody
          loading={loading}
          product={product}
          recentMovements={recentMovements}
        />

        {product && (
          <ConfirmDialog
            open={confirmOpen}
            title={product.isActive ? 'Deactivate Product?' : 'Activate Product?'}
            message={
              product.isActive
                ? `Are you sure you want to deactivate ${product.name}?`
                : `Are you sure you want to activate ${product.name}?`
            }
            confirmLabel="Yes"
            cancelLabel="No"
            destructive={product.isActive}
            loading={statusPending}
            onConfirm={() => void handleConfirmStatusToggle()}
            onCancel={() => setConfirmOpen(false)}
          />
        )}
      </div>
    </AppShell>
  );
}

function ProductDetailInner() {
  const params = useParams<{ id: string }>();
  return <ProductDetailContent key={params?.id ?? 'unknown'} productId={params?.id} />;
}

export default function ProductDetailPage() {
  return (
    <Suspense fallback={<DiamondLoader testId="product-detail-loading" fullScreen />}>
      <ProductDetailInner />
    </Suspense>
  );
}
