import { formatCurrencyString, formatIntegerString } from '@/lib/format';
import type { DashboardProductsStats, DashboardSalesStats } from '@/types/api';

interface KpiCardsProps {
  products: DashboardProductsStats;
  sales: DashboardSalesStats;
}

export function KpiCards({ products, sales }: Readonly<KpiCardsProps>) {
  return (
    <section aria-label="Key metrics" className="grid grid-cols-1 md:grid-cols-3 gap-4">
      <div
        data-testid="kpi-low-stock"
        className="rounded-2xl bg-accent-yellow text-[#141416] p-5 flex flex-col justify-between min-h-[152px] relative overflow-hidden"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="z-10">
            <p className="text-sm font-medium text-[#2A2A2E]">Low Stock Alerts</p>
            <p className="text-3xl font-bold tracking-tight mt-1">
              {products.lowStockCount}
            </p>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/kpi-low-stock.webp"
            alt="Low stock alert illustration"
            width={68}
            height={68}
            className="h-16 w-16 object-contain mix-blend-multiply shrink-0 -mt-1 -mr-1"
          />
        </div>
        <div className="flex items-center justify-between gap-2 mt-4 pt-2 border-t border-[#E0C346] z-10">
          <span className="text-xs font-medium text-[#2A2A2E]">
            {formatIntegerString(products.totalStockUnits)} total units
          </span>
        </div>
      </div>

      <div
        data-testid="kpi-total-products"
        className="rounded-2xl bg-accent-mint text-[#141416] p-5 flex flex-col justify-between min-h-[152px] relative overflow-hidden"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="z-10">
            <p className="text-sm font-medium text-[#1A2E27]">Total Products</p>
            <p className="text-3xl font-bold tracking-tight mt-1">
              {products.totalProducts}
            </p>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/kpi-products.webp"
            alt="Products catalog illustration"
            width={68}
            height={68}
            className="h-16 w-16 object-contain mix-blend-multiply shrink-0 -mt-1 -mr-1"
          />
        </div>
        <div className="flex items-center justify-between gap-2 mt-4 pt-2 border-t border-[#16CC93] z-10">
          <span className="text-xs font-medium text-[#1A2E27]">
            {products.activeProducts} active · {products.inactiveProducts} inactive
          </span>
        </div>
      </div>

      <div
        data-testid="kpi-sales-revenue"
        className="rounded-2xl bg-accent-lavender text-[#141416] p-5 flex flex-col justify-between min-h-[152px] relative overflow-hidden"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="z-10">
            <p className="text-sm font-medium text-[#2D1F33]">Sales Revenue</p>
            <p className="text-3xl font-bold tracking-tight mt-1">
              {formatCurrencyString(sales.totalRevenue)}
            </p>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/kpi-revenue.webp"
            alt="Sales revenue illustration"
            width={68}
            height={68}
            className="h-16 w-16 object-contain mix-blend-multiply shrink-0 -mt-1 -mr-1"
          />
        </div>
        <div className="flex items-center justify-between gap-2 mt-4 pt-2 border-t border-[#CE7FE0] z-10">
          <span className="text-xs font-medium text-[#2D1F33]">
            {sales.completedCount} completed · {sales.cancelledCount} cancelled
          </span>
        </div>
      </div>
    </section>
  );
}
