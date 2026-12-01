'use client';

import { Table } from 'antd';
import type { TableColumnsType, TableProps } from 'antd';
import { Search } from 'lucide-react';
import type { ReactNode } from 'react';

export interface DataTableProps<T extends object> {
  title: string;
  subtitle?: string;
  dataSource: T[];
  columns: TableColumnsType<T>;
  rowKey: keyof T | ((record: T) => string);
  loading?: boolean;
  pageSize?: number;
  scrollX?: number;
  searchValue?: string;
  searchPlaceholder?: string;
  onSearchChange?: (value: string) => void;
  actions?: ReactNode;
  emptyState?: ReactNode;
  testId?: string;
  rowTestId?: (record: T) => string;
  pagination?: TableProps<T>['pagination'];
}

export function DataTable<T extends object>({
  title,
  subtitle,
  dataSource,
  columns,
  rowKey,
  loading = false,
  pageSize = 6,
  scrollX = 620,
  searchValue,
  searchPlaceholder = 'Filter rows...',
  onSearchChange,
  actions,
  emptyState,
  testId,
  rowTestId,
  pagination,
}: DataTableProps<T>) {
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
                className="pill-input pl-8 pr-3 py-1.5 text-xs w-44 sm:w-52 placeholder:text-text-muted/60"
              />
            </div>
          )}
          {actions}
        </div>
      </div>

      {!loading && dataSource.length === 0 && emptyState ? (
        emptyState
      ) : (
        <Table<T>
          rowKey={rowKey as string | ((record: T) => string)}
          columns={columns}
          dataSource={dataSource}
          loading={loading}
          size="middle"
          pagination={
            pagination !== undefined
              ? pagination
              : { pageSize, hideOnSinglePage: true, showSizeChanger: false }
          }
          scroll={{ x: scrollX }}
          onRow={
            rowTestId
              ? (record) =>
                  ({
                    'data-testid': rowTestId(record),
                  }) as React.HTMLAttributes<HTMLTableRowElement>
              : undefined
          }
        />
      )}
    </section>
  );
}
