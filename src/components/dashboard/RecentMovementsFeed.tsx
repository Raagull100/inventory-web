'use client';

import type { TableColumnsType } from 'antd';
import { DataTable } from '@/components/ui/DataTable';
import { formatDateTime } from '@/lib/format';
import type { DashboardMovementItem, MovementType } from '@/types/api';

interface RecentMovementsFeedProps {
  readonly items: DashboardMovementItem[];
}

const TYPE_STYLE: Record<MovementType, { label: string; className: string }> = {
  ADJUSTMENT_IN: {
    label: 'Adjustment In',
    className: 'text-[var(--badge-mint-text)]',
  },
  ADJUSTMENT_OUT: {
    label: 'Adjustment Out',
    className: 'text-[var(--badge-yellow-text)]',
  },
  SALE: {
    label: 'Sale',
    className: 'text-[var(--badge-lavender-text)]',
  },
  SALE_CANCEL: {
    label: 'Sale Cancel',
    className: 'text-accent-coral',
  },
};

export function RecentMovementsFeed({ items }: Readonly<RecentMovementsFeedProps>) {
  const columns: TableColumnsType<DashboardMovementItem> = [
    {
      title: 'Product',
      dataIndex: 'productName',
      key: 'productName',
      render: (name: string | null, record) => (
        <div>
          <p className="font-medium text-text-primary leading-tight">
            {name ?? 'Unknown product'}
          </p>
          <p className="font-mono text-[11px] text-text-muted leading-tight mt-0.5">
            {record.productSku ?? '—'}
          </p>
        </div>
      ),
    },
    {
      title: 'Type',
      dataIndex: 'movementType',
      key: 'movementType',
      render: (type: MovementType) => {
        const style = TYPE_STYLE[type];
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
      ellipsis: true,
      render: (reason: string) => <span className="text-xs text-text-muted">{reason}</span>,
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

  return (
    <DataTable<DashboardMovementItem>
      testId="recent-movements-section"
      title="Recent Movements"
      subtitle="Latest stock ledger events"
      dataSource={items}
      columns={columns}
      rowKey="id"
      pageSize={6}
      scrollX={640}
      rowTestId={(record) => `movement-row-${record.id}`}
      emptyState={
        <div
          data-testid="recent-movements-empty"
          className="rounded-xl border border-border-subtle bg-canvas px-4 py-8 text-center text-sm text-text-muted"
        >
          No inventory movements recorded yet.
        </div>
      }
    />
  );
}
