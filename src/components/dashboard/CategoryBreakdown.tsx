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

const CATEGORY_ACCENTS = [
  {
    dot: 'bg-accent-lavender',
    bar: 'bg-accent-lavender',
    chip: 'bg-accent-lavender/15 text-accent-lavender border-accent-lavender/30',
  },
  {
    dot: 'bg-accent-mint',
    bar: 'bg-accent-mint',
    chip: 'bg-accent-mint/15 text-accent-mint border-accent-mint/30',
  },
  {
    dot: 'bg-accent-yellow',
    bar: 'bg-accent-yellow',
    chip: 'bg-accent-yellow/15 text-accent-yellow border-accent-yellow/30',
  },
  {
    dot: 'bg-sky-400',
    bar: 'bg-sky-400',
    chip: 'bg-sky-400/15 text-sky-400 border-sky-400/30',
  },
];

export function CategoryBreakdown({ categories, products, sales }: CategoryBreakdownProps) {
  const maxStock = categories.reduce((max, item) => {
    const val = Number(item.totalStock);
    return Number.isFinite(val) && val > max ? val : max;
  }, 0);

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
          <div className="flex items-center justify-between gap-3 rounded-xl bg-input-bg/70 border border-border-subtle px-3.5 py-2.5">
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
              className="text-sm font-semibold text-accent-mint shrink-0"
            >
              {formatCurrencyString(products.estimatedRetailValue)}
            </span>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl bg-input-bg/70 border border-border-subtle px-3.5 py-2.5">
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

          <div className="flex items-center justify-between gap-3 rounded-xl bg-input-bg/70 border border-border-subtle px-3.5 py-2.5">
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

          <div className="flex items-center justify-between gap-3 rounded-xl bg-input-bg/70 border border-border-subtle px-3.5 py-2.5">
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
        {categories.length === 0 ? (
          <p data-testid="category-empty" className="text-xs text-text-muted">
            No categories found.
          </p>
        ) : (
          <div className="space-y-3">
            {categories.map((cat, idx) => {
              const numericStock = Number(cat.totalStock);
              const pct =
                maxStock > 0 && Number.isFinite(numericStock)
                  ? Math.max(6, Math.round((numericStock / maxStock) * 100))
                  : 0;
              const style = CATEGORY_ACCENTS[idx % CATEGORY_ACCENTS.length];

              return (
                <div
                  key={cat.categoryId}
                  data-testid={`category-row-${cat.categoryId}`}
                  className="rounded-xl bg-canvas/50 border border-border-subtle/80 p-3"
                >
                  <div className="flex items-center justify-between gap-2 text-xs mb-2">
                    <span className="inline-flex items-center gap-2 font-medium text-text-primary truncate">
                      <span className={`h-2 w-2 rounded-full ${style.dot} shrink-0`} />
                      {cat.categoryName}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-medium border shrink-0 ${style.chip}`}
                    >
                      {formatIntegerString(cat.totalStock)} units · {cat.productCount} SKUs
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-input-bg overflow-hidden">
                    <div
                      className={`h-full rounded-full ${style.bar}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </aside>
  );
}
