'use client';

import type { TableColumnsType } from 'antd';
import { DataTable } from '@/components/ui/DataTable';
import type { DashboardLowStockProduct } from '@/types/api';

interface LowStockTableProps {
  items: DashboardLowStockProduct[];
}

export function LowStockTable({ items }: LowStockTableProps) {
  const columns: TableColumnsType<DashboardLowStockProduct> = [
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
      render: (name: string) => <span className="font-medium text-text-primary">{name}</span>,
    },
    {
      title: 'Category',
      dataIndex: 'categoryName',
      key: 'categoryName',
      render: (cat: string | null) => <span className="text-text-muted">{cat ?? '—'}</span>,
    },
    {
      title: 'Stock / Min',
      dataIndex: 'currentStock',
      key: 'currentStock',
      align: 'right',
      render: (_: number, record) => (
        <span className="font-mono text-xs">
          <span className="text-accent-coral font-semibold">{record.currentStock}</span>
          <span className="text-text-muted"> / {record.minimumStock}</span>
        </span>
      ),
    },
    {
      title: 'Status',
      dataIndex: 'isActive',
      key: 'isActive',
      align: 'right',
      render: (isActive: boolean) => (
        <span
          className={`text-xs font-medium ${isActive ? 'text-accent-yellow' : 'text-text-muted'}`}
        >
          {isActive ? 'Active · Low' : 'Inactive'}
        </span>
      ),
    },
  ];

  return (
    <DataTable<DashboardLowStockProduct>
      testId="low-stock-section"
      title="Low Stock Alerts"
      subtitle="Products at or below minimum threshold"
      dataSource={items}
      columns={columns}
      rowKey="id"
      pageSize={5}
      scrollX={600}
      rowTestId={(record) => `low-stock-row-${record.id}`}
      emptyState={
        <div
          data-testid="low-stock-empty"
          className="rounded-xl border border-border-subtle bg-canvas/50 px-4 py-8 text-center text-sm text-text-muted"
        >
          All products are currently above their minimum stock thresholds.
        </div>
      }
    />
  );
}
