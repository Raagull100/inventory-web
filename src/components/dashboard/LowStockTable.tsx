'use client';

import type { TableColumnsType } from 'antd';
import Link from 'next/link';
import { DataTable } from '@/components/ui/DataTable';
import type { DashboardLowStockProduct } from '@/types/api';

interface LowStockTableProps {
  readonly items: DashboardLowStockProduct[];
  readonly totalLowStockCount?: number;
}

export function LowStockTable({ items, totalLowStockCount }: Readonly<LowStockTableProps>) {
  const subtitle =
    totalLowStockCount !== undefined && totalLowStockCount > items.length
      ? `Showing ${items.length} of ${totalLowStockCount} low-stock products (preview capped at 10)`
      : 'Preview of up to 10 products at or below minimum threshold';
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
      render: (name: string, record) => (
        <Link
          href={`/products/${record.id}`}
          data-testid={`low-stock-product-link-${record.id}`}
          className="font-medium text-text-primary underline underline-offset-4"
        >
          {name}
        </Link>
      ),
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
          className={`text-xs font-medium ${isActive ? 'text-[var(--badge-yellow-text)]' : 'text-text-muted'}`}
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
      subtitle={subtitle}
      dataSource={items}
      columns={columns}
      rowKey="id"
      pageSize={5}
      scrollX={600}
      rowTestId={(record) => `low-stock-row-${record.id}`}
      emptyState={
        <div
          data-testid="low-stock-empty"
          className="rounded-xl border border-border-subtle bg-canvas px-4 py-8 text-center text-sm text-text-muted"
        >
          All products are currently above their minimum stock thresholds.
        </div>
      }
    />
  );
}
