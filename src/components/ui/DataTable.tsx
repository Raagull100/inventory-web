'use client';

import { Table } from 'antd';
import type { TableColumnsType, TableProps } from 'antd';
import { Search } from 'lucide-react';
import type { ReactNode } from 'react';

export interface DataTableProps<T extends object> {
  readonly title: string;
  readonly subtitle?: string;
  readonly dataSource: T[];
  readonly columns: TableColumnsType<T>;
  readonly rowKey: keyof T | ((record: T) => string);
  readonly loading?: boolean;
  readonly pageSize?: number;
  readonly scrollX?: number;
  readonly searchValue?: string;
  readonly searchPlaceholder?: string;
  readonly onSearchChange?: (value: string) => void;
  readonly actions?: ReactNode;
  readonly emptyState?: ReactNode;
  readonly testId?: string;
  readonly rowTestId?: (record: T) => string;
  readonly pagination?: TableProps<T>['pagination'];
  readonly onTableChange?: TableProps<T>['onChange'];
}

export function DataTable<T extends object>({
  title,
  subtitle,
  dataSource,
  columns,
  rowKey,
  loading = false,
  pageSize = 6,
  scrollX,
  searchValue,
  searchPlaceholder = 'Filter rows...',
  onSearchChange,
  actions,
  emptyState,
  testId,
  rowTestId,
  pagination,
  onTableChange,
}: Readonly<DataTableProps<T>>) {
  return (
    <section data-testid={testId} className="card-surface p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="text-base font-semibold text-text-primary">{title}</h2>
          {subtitle && <p className="text-xs text-text-muted mt-0.5">{subtitle}</p>}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {onSearchChange && (
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchValue ?? ''}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={searchPlaceholder}
                className="pill-input pl-8 pr-3 py-1.5 text-xs w-44 sm:w-52 placeholder:text-text-muted"
              />
            </div>
          )}
          {actions}
        </div>
      </div>

      <Table<T>
        rowKey={rowKey as string | ((record: T) => string)}
        columns={columns}
        dataSource={dataSource}
        loading={loading}
        size="middle"
        locale={emptyState ? { emptyText: emptyState } : undefined}
        onChange={onTableChange}
        pagination={pagination ?? { pageSize, hideOnSinglePage: true, showSizeChanger: false }}
        scroll={scrollX ? { x: scrollX } : undefined}
        onRow={
          rowTestId
            ? (record) =>
                ({
                  'data-testid': rowTestId(record),
                }) as React.HTMLAttributes<HTMLTableRowElement>
            : undefined
        }
      />
    </section>
  );
}
