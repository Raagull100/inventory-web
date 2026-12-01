'use client';

import type { TableColumnsType } from 'antd';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Suspense, useEffect, useRef, useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { CancelSaleDialog } from '@/components/sales/CancelSaleDialog';
import { DataTable } from '@/components/ui/DataTable';
import { DiamondLoader } from '@/components/ui/DiamondLoader';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { ApiError, apiRequest } from '@/lib/api';
import { formatCurrencyString, formatDateTime } from '@/lib/format';
import { validateCancelReason } from '@/lib/salesForm';
import type { CancelSaleResponse, SaleDetailResponse, SaleItemDto, SaleRecord } from '@/types/api';

const ITEM_COLUMNS: TableColumnsType<SaleItemDto> = [
  {
    title: 'Product', dataIndex: 'productName', key: 'productName',
    render: (name: string | null, item) => <div><p className="font-medium text-text-primary">{name ?? 'Product no longer available'}</p><p className="font-mono text-[11px] text-text-muted">{item.productSku ?? '—'}</p></div>,
  },
  { title: 'Quantity', dataIndex: 'quantity', key: 'quantity', align: 'right' },
  { title: 'Unit price', dataIndex: 'unitPrice', key: 'unitPrice', align: 'right', render: (value: string) => <span className="font-mono text-xs">{formatCurrencyString(value)}</span> },
  { title: 'Line total', dataIndex: 'lineTotal', key: 'lineTotal', align: 'right', render: (value: string) => <span className="font-mono text-xs font-semibold">{formatCurrencyString(value)}</span> },
];

function SaleDetailContent({ saleId }: Readonly<{ saleId?: string }>) {
  const { user, isLoading: authLoading } = useAuth();
  const { showToast } = useToast();
  const [sale, setSale] = useState<SaleRecord | null>(null);
  const [items, setItems] = useState<SaleItemDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [cancelLoading, setCancelLoading] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);
  const requestEpochRef = useRef(0);
  const cancelInFlightRef = useRef(false);
  const userId = user?.id;
  const isAdmin = user?.role === 'ADMIN';

  useEffect(() => {
    if (authLoading || !userId || !saleId) return;
    let cancelled = false;
    const epoch = ++requestEpochRef.current;
    apiRequest<SaleDetailResponse>(`/sales/${saleId}`)
      .then((response) => {
        if (cancelled || epoch !== requestEpochRef.current) return;
        setSale(response.sale);
        setItems(response.items);
        setError(null);
      })
      .catch((err: unknown) => {
        if (cancelled || epoch !== requestEpochRef.current) return;
        setError(err instanceof ApiError ? err.message : 'Unable to load sale details.');
      })
      .finally(() => { if (!cancelled && epoch === requestEpochRef.current) setLoading(false); });
    return () => { cancelled = true; };
  }, [authLoading, userId, saleId, reloadNonce]);

  function retry() {
    setLoading(true);
    setError(null);
    setReloadNonce((value) => value + 1);
  }

  async function cancelSale(reason: string) {
    if (!sale || !isAdmin || sale.status !== 'COMPLETED' || cancelInFlightRef.current) return;
    const reasonError = validateCancelReason(reason);
    if (reasonError) {
      setCancelError(reasonError);
      return;
    }
    cancelInFlightRef.current = true;
    setCancelLoading(true);
    setCancelError(null);
    const body = reason.trim() ? { reason: reason.trim() } : {};
    try {
      const response = await apiRequest<CancelSaleResponse>(`/sales/${sale.id}/cancel`, {
        method: 'POST',
        body,
      });
      setSale((current) => current ? { ...current, ...response.sale } : current);
      setCancelDialogOpen(false);
      showToast({ type: 'success', message: `${sale.saleNumber} was cancelled and stock was restored.` });
    } catch (err) {
      const message = err instanceof ApiError ? err.message : 'Unable to cancel this sale.';
      setCancelError(message);
      showToast({ type: 'error', message });
    } finally {
      cancelInFlightRef.current = false;
      setCancelLoading(false);
    }
  }

  return (
    <AppShell title="Sale Details">
      <div className="space-y-5">
        <Link href="/sales" className="inline-flex text-xs font-medium underline underline-offset-4 text-text-muted">← Back to Sales</Link>
        {error && (
          <div role="alert" data-testid="sale-detail-error" className="card-surface border-[var(--badge-coral-border)] bg-[var(--badge-coral-bg)] p-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-accent-coral">{error}</p>
            <button type="button" data-testid="sale-detail-retry" onClick={retry} className="btn-primary px-3 py-1.5 text-xs">Retry</button>
          </div>
        )}
        {loading && !sale ? <div className="card-surface"><DiamondLoader testId="sale-detail-loading" /></div> : sale && (
          <>
            <section data-testid="sale-detail-card" className="card-surface p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="font-mono text-xs text-text-muted">{sale.saleNumber}</p>
                  <h2 className="mt-1 text-2xl font-semibold">Sale details</h2>
                  <p className="mt-1 text-xs text-text-muted">Created {formatDateTime(sale.createdAt)} by {sale.createdByName ?? 'Unknown user'}</p>
                </div>
                <div className="flex flex-col items-end gap-2">
                  <span data-testid="sale-status" className={`rounded-full border px-3 py-1 text-xs font-semibold ${sale.status === 'COMPLETED' ? 'bg-[var(--badge-mint-bg)] text-[var(--badge-mint-text)] border-[var(--badge-mint-border)]' : 'bg-[var(--badge-coral-bg)] text-accent-coral border-[var(--badge-coral-border)]'}`}>{sale.status === 'COMPLETED' ? 'Completed' : 'Cancelled'}</span>
                  {isAdmin && sale.status === 'COMPLETED' && <button type="button" data-testid="sale-cancel-open" onClick={() => { setCancelError(null); setCancelDialogOpen(true); }} className="rounded-xl border border-[var(--badge-coral-border)] bg-[var(--badge-coral-bg)] px-3 py-2 text-xs font-semibold text-accent-coral">Cancel Sale</button>}
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 border-t border-border-subtle pt-4">
                <div><p className="text-xs text-text-muted">Total amount</p><p data-testid="sale-total" className="mt-1 font-mono text-lg font-semibold">{formatCurrencyString(sale.totalAmount)}</p></div>
                <div><p className="text-xs text-text-muted">Items</p><p className="mt-1 text-sm font-semibold">{items.length}</p></div>
                {sale.status === 'CANCELLED' && <div><p className="text-xs text-text-muted">Cancelled at</p><p data-testid="sale-cancelled-at" className="mt-1 text-sm">{sale.cancelledAt ? formatDateTime(sale.cancelledAt) : '—'}</p></div>}
              </div>
              {sale.status === 'CANCELLED' && <div className="rounded-xl border border-[var(--badge-coral-border)] bg-[var(--badge-coral-bg)] p-3 text-sm"><p className="font-semibold text-accent-coral">Cancellation details</p><p data-testid="sale-cancel-reason" className="mt-1 text-text-primary">{sale.cancelReason ?? 'Sale cancelled by Admin'}</p></div>}
            </section>
            <DataTable<SaleItemDto>
              testId="sale-items-section"
              title="Items sold"
              subtitle="Prices and line totals recorded when this sale was created."
              dataSource={items}
              columns={ITEM_COLUMNS}
              rowKey="id"
              pageSize={10}
              emptyState={<div data-testid="sale-items-empty" className="py-6 text-center text-sm text-text-muted">This sale has no line items.</div>}
            />
          </>
        )}
        {sale && <CancelSaleDialog open={cancelDialogOpen} saleNumber={sale.saleNumber} loading={cancelLoading} error={cancelError} onConfirm={(reason) => void cancelSale(reason)} onCancel={() => { setCancelDialogOpen(false); setCancelError(null); }} />}
      </div>
    </AppShell>
  );
}

function SaleDetailRoute() {
  const params = useParams<{ id: string }>();
  return <SaleDetailContent key={params?.id ?? 'unknown'} saleId={params?.id} />;
}

export default function SaleDetailPage() {
  return <Suspense fallback={<DiamondLoader testId="sale-detail-loading" fullScreen />}><SaleDetailRoute /></Suspense>;
}
