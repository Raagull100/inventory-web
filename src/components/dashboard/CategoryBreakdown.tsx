import { CategoryStockPie3D } from '@/components/dashboard/CategoryStockPie3D';
import { formatCurrencyString, formatIntegerString } from '@/lib/format';
import type {
  DashboardCategoryBreakdownItem,
  DashboardProductsStats,
  DashboardSalesStats,
} from '@/types/api';

interface CategoryBreakdownProps {
  categories: DashboardCategoryBreakdownItem[];
  products: DashboardProductsStats;
  sales: DashboardSalesStats;
}

export function CategoryBreakdown({ categories, products, sales }: Readonly<CategoryBreakdownProps>) {

  return (
    <aside
      data-testid="inventory-overview-panel"
      className="card-surface p-5 flex flex-col justify-between gap-6"
    >
      <div>
        <div className="flex items-center gap-3 mb-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/overview-catalog.webp"
            alt="Inventory catalog"
            width={40}
            height={40}
            className="h-10 w-10 rounded-xl object-cover border border-border-subtle shrink-0"
          />
          <div>
            <h2 className="text-base font-semibold text-text-primary leading-tight">
              Inventory Overview
            </h2>
            <p className="text-xs text-text-muted leading-tight mt-0.5">
              Live snapshot across catalog
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-1 gap-2.5 border-b border-border-subtle pb-5">
          <div className="flex items-center justify-between gap-3 rounded-xl bg-input-bg border border-border-subtle px-3.5 py-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/overview-value.webp"
                alt="Estimated retail value"
                width={28}
                height={28}
                className="h-7 w-7 rounded-lg object-cover shrink-0"
              />
              <span className="text-xs text-text-muted truncate">Estimated Retail Value</span>
            </div>
            <span
              data-testid="metric-retail-value"
              className="text-sm font-semibold text-[var(--badge-mint-text)] shrink-0"
            >
              {formatCurrencyString(products.estimatedRetailValue)}
            </span>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl bg-input-bg border border-border-subtle px-3.5 py-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/overview-units.webp"
                alt="Total stock units"
                width={28}
                height={28}
                className="h-7 w-7 rounded-lg object-cover shrink-0"
              />
              <span className="text-xs text-text-muted truncate">Total Stock Units</span>
            </div>
            <span
              data-testid="metric-total-units"
              className="text-sm font-semibold text-text-primary shrink-0"
            >
              {formatIntegerString(products.totalStockUnits)}
            </span>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl bg-input-bg border border-border-subtle px-3.5 py-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/overview-completed.webp"
                alt="Completed sales"
                width={28}
                height={28}
                className="h-7 w-7 rounded-lg object-cover shrink-0"
              />
              <span className="text-xs text-text-muted truncate">Completed Sales</span>
            </div>
            <span className="text-sm font-semibold text-text-primary shrink-0">
              {sales.completedCount}
            </span>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl bg-input-bg border border-border-subtle px-3.5 py-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/overview-cancelled.webp"
                alt="Cancelled sales"
                width={28}
                height={28}
                className="h-7 w-7 rounded-lg object-cover shrink-0"
              />
              <span className="text-xs text-text-muted truncate">Cancelled Sales</span>
            </div>
            <span className="text-sm font-semibold text-accent-coral shrink-0">
              {sales.cancelledCount}
            </span>
          </div>
        </div>
      </div>

      <div>
        <h3 className="text-sm font-semibold text-text-primary mb-3">Stock by Category</h3>
        <CategoryStockPie3D categories={categories} />
      </div>
    </aside>
  );
}
