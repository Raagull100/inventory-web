'use client';

import type { TableColumnsType, TableProps } from 'antd';
import Link from 'next/link';
import { useMemo } from 'react';
import { DataTable } from '@/components/ui/DataTable';
import { formatDateTime } from '@/lib/format';
import type { MovementType, PaginationMeta, ProductDto, InventoryMovementItem } from '@/types/api';

const PAGE_SIZE = 10;

const TYPE_LABELS: Record<MovementType, { label: string; className: string }> = {
  ADJUSTMENT_IN: { label: 'Adjustment in', className: 'bg-[var(--badge-mint-bg)] text-[var(--badge-mint-text)] border-[var(--badge-mint-border)]' },
  ADJUSTMENT_OUT: { label: 'Adjustment out', className: 'bg-[var(--badge-yellow-bg)] text-[var(--badge-yellow-text)] border-[var(--badge-yellow-border)]' },
  SALE: { label: 'Sale', className: 'bg-[var(--badge-lavender-bg)] text-[var(--badge-lavender-text)] border-[var(--badge-lavender-border)]' },
  SALE_CANCEL: { label: 'Sale cancelled', className: 'bg-[var(--badge-coral-bg)] text-accent-coral border-[var(--badge-coral-border)]' },
};

interface MovementLedgerTableProps {
  readonly items: readonly InventoryMovementItem[];
  readonly products: readonly ProductDto[];
  readonly productsLoading: boolean;
  readonly page: number;
  readonly pagination: PaginationMeta;
  readonly productId: string;
  readonly movementType: MovementType | '';
  readonly myMovementsOnly: boolean;
  readonly canFilterByUser: boolean;
  readonly loading: boolean;
  readonly error: string | null;
  readonly onProductChange: (value: string) => void;
  readonly onMovementTypeChange: (value: MovementType | '') => void;
  readonly onMyMovementsChange: (value: boolean) => void;
  readonly onPageChange: (page: number) => void;
  readonly onRetry: () => void;
  readonly onClearFilters: () => void;
}

export function MovementLedgerTable({
  items,
  products,
  productsLoading,
  page,
  pagination,
  productId,
  movementType,
  myMovementsOnly,
  canFilterByUser,
  loading,
  error,
  onProductChange,
  onMovementTypeChange,
  onMyMovementsChange,
  onPageChange,
  onRetry,
  onClearFilters,
}: Readonly<MovementLedgerTableProps>) {
  const columns = useMemo<TableColumnsType<InventoryMovementItem>>(() => [
    {
      title: 'Product',
      dataIndex: 'productName',
      key: 'productName',
      render: (name: string | null, record) => (
        <div className="min-w-36">
          <Link href={`/products/${record.productId}`} className="font-medium underline underline-offset-4 text-text-primary">{name ?? 'Unknown product'}</Link>
          <span className="block font-mono text-[11px] text-text-muted">{record.productSku ?? '—'}</span>
        </div>
      ),
    },
    {
      title: 'Type',
      dataIndex: 'movementType',
      key: 'movementType',
      render: (type: MovementType) => {
        const style = TYPE_LABELS[type];
        return <span className={`inline-flex rounded-full border px-2.5 py-1 text-[11px] font-semibold ${style.className}`}>{style.label}</span>;
      },
    },
    {
      title: 'Change',
      dataIndex: 'quantity',
      key: 'quantity',
      render: (_quantity: number, record) => {
        const increasesStock = record.movementType === 'ADJUSTMENT_IN' || record.movementType === 'SALE_CANCEL';
        return (
          <div className="font-mono text-xs">
            <span className={increasesStock ? 'text-[var(--badge-mint-text)]' : 'text-accent-coral'}>{increasesStock ? '+' : '−'}{record.quantity}</span>
            <span className="block text-[11px] text-text-muted">{record.previousStock} → {record.resultingStock}</span>
          </div>
        );
      },
    },
    { title: 'Reason', dataIndex: 'reason', key: 'reason', render: (reason: string) => <span className="text-xs text-text-muted">{reason}</span> },
    { title: 'By', dataIndex: 'userName', key: 'userName', render: (name: string | null) => <span className="text-xs text-text-muted">{name ?? '—'}</span> },
    { title: 'When', dataIndex: 'createdAt', key: 'createdAt', render: (date: string) => <span className="whitespace-nowrap text-xs text-text-muted">{formatDateTime(date)}</span> },
  ], []);

  const actions = (
    <div className="flex flex-wrap items-center gap-2">
      <label className="sr-only" htmlFor="movement-product-filter">Filter by product</label>
      <select id="movement-product-filter" data-testid="movement-product-filter" value={productId} disabled={productsLoading} onChange={(event) => onProductChange(event.target.value)} className="pill-input px-3 py-2 text-xs">
        <option value="">All products</option>
        {products.map((product) => <option key={product.id} value={product.id}>{product.name} · {product.sku}</option>)}
      </select>
      <label className="sr-only" htmlFor="movement-type-filter">Filter by movement type</label>
      <select id="movement-type-filter" data-testid="movement-type-filter" value={movementType} onChange={(event) => onMovementTypeChange(event.target.value as MovementType | '')} className="pill-input px-3 py-2 text-xs">
        <option value="">All movement types</option>
        <option value="ADJUSTMENT_IN">Adjustment in</option>
        <option value="ADJUSTMENT_OUT">Adjustment out</option>
        <option value="SALE">Sale</option>
        <option value="SALE_CANCEL">Sale cancelled</option>
      </select>
      {canFilterByUser && (
        <label className="inline-flex items-center gap-1.5 text-xs text-text-muted">
          <input data-testid="movement-my-filter" type="checkbox" checked={myMovementsOnly} onChange={(event) => onMyMovementsChange(event.target.checked)} className="accent-accent-yellow" />
          My movements
        </label>
      )}
      {(productId || movementType || myMovementsOnly) && <button type="button" data-testid="movement-clear-filters" onClick={onClearFilters} className="rounded-lg px-2.5 py-2 text-xs text-text-muted underline underline-offset-2">Clear</button>}
    </div>
  );

  const emptyState = error ? (
    <div className="space-y-2 py-4">
      <p role="alert" data-testid="movements-error" className="text-sm text-accent-coral">{error}</p>
      <button type="button" data-testid="movements-retry" onClick={onRetry} className="btn-primary px-3 py-1.5 text-xs">Retry</button>
    </div>
  ) : (
    <div className="space-y-2 py-4">
      <p data-testid="movements-empty" className="text-sm text-text-muted">No inventory movements match these filters.</p>
      {(productId || movementType || myMovementsOnly) && <button type="button" onClick={onClearFilters} className="text-xs underline underline-offset-2 text-text-muted">Clear filters</button>}
    </div>
  );

  const paginationConfig: NonNullable<TableProps<InventoryMovementItem>['pagination']> = {
    current: page,
    pageSize: PAGE_SIZE,
    total: pagination.total,
    showSizeChanger: false,
    hideOnSinglePage: true,
    showTotal: (total, range) => `${range[0]}–${range[1]} of ${total}`,
  };

  return (
    <DataTable
      title="Movement ledger"
      subtitle="Stock changes in sequence order, newest first."
      dataSource={[...items]}
      columns={columns}
      rowKey="id"
      loading={loading}
      scrollX={900}
      actions={actions}
      emptyState={emptyState}
      testId="movement-ledger"
      pagination={paginationConfig}
      onTableChange={(nextPagination) => onPageChange(nextPagination.current ?? 1)}
    />
  );
}
