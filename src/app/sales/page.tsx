'use client';

import type { TableColumnsType } from 'antd';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { DataTable } from '@/components/ui/DataTable';
import { DiamondLoader } from '@/components/ui/DiamondLoader';
import { useAuth } from '@/context/AuthContext';
import { ApiError, apiRequest } from '@/lib/api';
import { formatCurrencyString, formatDateTime } from '@/lib/format';
import type { PaginatedSalesResponse, SaleListItem, SaleStatus } from '@/types/api';

const PAGE_SIZE = 10;

export default function SalesPage() {
  const { user, isLoading: authLoading } = useAuth();
  const userId = user?.id;
  const [items, setItems] = useState<SaleListItem[]>([]);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<'' | SaleStatus>('');
  const [pagination, setPagination] = useState({ page: 1, limit: PAGE_SIZE, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);
  const requestEpochRef = useRef(0);

  useEffect(() => {
    if (authLoading || !userId) return;
    let cancelled = false;
    const epoch = ++requestEpochRef.current;
    const params = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) });
    if (status) params.set('status', status);

    apiRequest<PaginatedSalesResponse>(`/sales?${params.toString()}`)
      .then((response) => {
        if (cancelled || epoch !== requestEpochRef.current) return;
        setItems(response.items);
        setPagination(response.pagination);
        setError(null);
      })
      .catch((err: unknown) => {
        if (cancelled || epoch !== requestEpochRef.current) return;
        setItems([]);
        setPagination({ page, limit: PAGE_SIZE, total: 0, totalPages: 1 });
        setError(err instanceof ApiError ? err.message : 'Unable to load sales. Please try again.');
      })
      .finally(() => {
        if (!cancelled && epoch === requestEpochRef.current) setLoading(false);
      });

    return () => { cancelled = true; };
  }, [authLoading, userId, page, status, reloadNonce]);

  const columns: TableColumnsType<SaleListItem> = [
    {
      title: 'Sale',
      dataIndex: 'saleNumber',
      key: 'saleNumber',
      render: (saleNumber: string, record) => (
        <Link href={`/sales/${record.id}`} className="font-mono text-xs font-semibold underline underline-offset-4 text-text-primary" data-testid={`sale-link-${record.id}`}>
          {saleNumber}
        </Link>
      ),
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (value: SaleStatus) => (
        <span className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${value === 'COMPLETED' ? 'bg-[var(--badge-mint-bg)] text-[var(--badge-mint-text)] border-[var(--badge-mint-border)]' : 'bg-[var(--badge-coral-bg)] text-accent-coral border-[var(--badge-coral-border)]'}`}>
          {value === 'COMPLETED' ? 'Completed' : 'Cancelled'}
        </span>
      ),
    },
    { title: 'Items', dataIndex: 'itemCount', key: 'itemCount', align: 'right' },
    {
      title: 'Total', dataIndex: 'totalAmount', key: 'totalAmount', align: 'right',
      render: (value: string) => <span className="font-mono text-xs font-semibold">{formatCurrencyString(value)}</span>,
    },
    { title: 'Created by', dataIndex: 'createdByName', key: 'createdByName', render: (value: string | null) => value ?? '—' },
    { title: 'Date', dataIndex: 'createdAt', key: 'createdAt', render: (value: string) => <span className="whitespace-nowrap text-xs text-text-muted">{formatDateTime(value)}</span> },
  ];

  function retry() {
    setLoading(true);
    setError(null);
    setReloadNonce((value) => value + 1);
  }

  return (
    <AppShell title="Sales">
      <div className="space-y-5">
        {loading && items.length === 0 && !error ? (
          <div className="card-surface"><DiamondLoader testId="sales-loading" /></div>
        ) : (
          <DataTable<SaleListItem>
            testId="sales-table-section"
            title="Sales history"
            subtitle="Completed and cancelled sales, newest first."
            dataSource={items}
            columns={columns}
            rowKey="id"
            loading={loading}
            actions={(
              <div className="flex items-center gap-2">
                <label htmlFor="sales-status-filter" className="sr-only">Filter sales by status</label>
                <select id="sales-status-filter" data-testid="sales-status-filter" value={status} onChange={(event) => { setStatus(event.target.value as '' | SaleStatus); setPage(1); setLoading(true); }} className="pill-input px-3 py-2 text-xs">
                  <option value="">All statuses</option>
                  <option value="COMPLETED">Completed</option>
                  <option value="CANCELLED">Cancelled</option>
                </select>
                <Link href="/sales/new" data-testid="new-sale-link" className="btn-primary px-3 py-2 text-xs font-semibold">New Sale</Link>
              </div>
            )}
            pagination={{ current: pagination.page, pageSize: PAGE_SIZE, total: pagination.total, showSizeChanger: false, hideOnSinglePage: true, showTotal: (total, range) => `${range[0]}–${range[1]} of ${total}` }}
            onTableChange={(next) => { const nextPage = next.current ?? 1; setPage(nextPage); setLoading(true); }}
            emptyState={error ? (
              <div role="alert" data-testid="sales-error" className="space-y-3 rounded-xl border border-[var(--badge-coral-border)] bg-[var(--badge-coral-bg)] px-4 py-6 text-center">
                <p className="text-sm text-accent-coral">{error}</p>
                <button type="button" data-testid="sales-retry" onClick={retry} className="btn-primary px-3 py-1.5 text-xs">Retry</button>
              </div>
            ) : (
              <div data-testid="sales-empty" className="rounded-xl border border-border-subtle bg-canvas px-4 py-10 text-center text-sm text-text-muted">No sales match this filter.</div>
            )}
          />
        )}
      </div>
    </AppShell>
  );
}
