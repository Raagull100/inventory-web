'use client';

import { useId, useState } from 'react';
import { formatIntegerString } from '@/lib/format';
import type { DashboardCategoryBreakdownItem } from '@/types/api';

interface CategoryStockPie3DProps {
  categories: DashboardCategoryBreakdownItem[];
}

interface PaletteEntry {
  top: string;
  side: string;
}

const PASTEL_PALETTE: PaletteEntry[] = [
  { top: '#1DF2B0', side: '#12B884' }, // Mint
  { top: '#EE9BFF', side: '#B66BC7' }, // Lavender
  { top: '#FFE055', side: '#CCA81E' }, // Warm Yellow
  { top: '#FF9B85', side: '#CC6B56' }, // Soft Peach
  { top: '#60C5FF', side: '#3893CC' }, // Sky
  { top: '#9BA8FF', side: '#6B78CC' }, // Periwinkle
];

function getSliceColors(index: number): PaletteEntry {
  if (index < PASTEL_PALETTE.length) {
    return PASTEL_PALETTE[index];
  }
  const hue = (index * 53) % 360;
  return {
    top: `hsl(${hue} 78% 72%)`,
    side: `hsl(${hue} 60% 52%)`,
  };
}

interface Point {
  x: number;
  y: number;
}

function ellipsePoint(angle: number, cx: number, cy: number, rx: number, ry: number): Point {
  return {
    x: Number((cx + rx * Math.cos(angle)).toFixed(2)),
    y: Number((cy + ry * Math.sin(angle)).toFixed(2)),
  };
}

function buildFrontSkirtSegments(
  startAngle: number,
  endAngle: number,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  depth: number
): string[] {
  const paths: string[] = [];
  for (let k = -1; k <= 2; k += 1) {
    const winStart = k * 2 * Math.PI;
    const winEnd = winStart + Math.PI;
    const a = Math.max(startAngle, winStart);
    const b = Math.min(endAngle, winEnd);
    if (b - a > 1e-4) {
      const pa = ellipsePoint(a, cx, cy, rx, ry);
      const pb = ellipsePoint(b, cx, cy, rx, ry);
      const large = b - a > Math.PI ? 1 : 0;
      paths.push(
        `M ${pa.x} ${pa.y} A ${rx} ${ry} 0 ${large} 1 ${pb.x} ${pb.y} L ${pb.x} ${pb.y + depth} A ${rx} ${ry} 0 ${large} 0 ${pa.x} ${pa.y + depth} Z`
      );
    }
  }
  return paths;
}

export function CategoryStockPie3D({ categories }: Readonly<CategoryStockPie3DProps>) {
  const titleId = useId();
  const descId = useId();
  const [activeId, setActiveId] = useState<string | null>(null);

  if (categories.length === 0) {
    return (
      <div
        data-testid="category-empty"
        className="rounded-xl border border-border-subtle bg-canvas px-4 py-6 text-center text-xs text-text-muted"
      >
        No categories found.
      </div>
    );
  }

  const parsed = categories.map((cat, idx) => {
    const raw = Number(cat.totalStock);
    const stock = Number.isFinite(raw) && raw > 0 ? raw : 0;
    return {
      ...cat,
      stock,
      colors: getSliceColors(idx),
    };
  });

  const totalStock = parsed.reduce((sum, item) => sum + item.stock, 0);

  if (totalStock <= 0) {
    return (
      <div
        data-testid="category-zero-stock"
        className="rounded-xl border border-border-subtle bg-canvas px-4 py-6 text-center text-xs text-text-muted space-y-1"
      >
        <p className="font-medium text-text-primary">No stock to chart</p>
        <p>All {categories.length} categories currently have 0 units in stock.</p>
      </div>
    );
  }

  const cx = 120;
  const cy = 78;
  const rx = 86;
  const ry = 50;
  const depth = 18;

  const positiveItems = parsed.filter((item) => item.stock > 0);
  const slices = positiveItems.reduce<
    Array<
      (typeof parsed)[number] & {
        pct: number;
        startAngle: number;
        endAngle: number;
        topPath: string;
        skirtPaths: string[];
      }
    >
  >((acc, item) => {
    const prevEnd = acc.at(-1)?.endAngle ?? -Math.PI / 2;
    const angle = (item.stock / totalStock) * 2 * Math.PI;
    const startAngle = prevEnd;
    const endAngle = startAngle + angle;
    const p1 = ellipsePoint(startAngle, cx, cy, rx, ry);
    const p2 = ellipsePoint(endAngle, cx, cy, rx, ry);
    const largeArc = angle > Math.PI ? 1 : 0;

    acc.push({
      ...item,
      pct: (item.stock / totalStock) * 100,
      startAngle,
      endAngle,
      topPath: `M ${cx} ${cy} L ${p1.x} ${p1.y} A ${rx} ${ry} 0 ${largeArc} 1 ${p2.x} ${p2.y} Z`,
      skirtPaths: buildFrontSkirtSegments(startAngle, endAngle, cx, cy, rx, ry, depth),
    });
    return acc;
  }, []);

  const activeItem = parsed.find((item) => item.categoryId === activeId) ?? null;
  const activePct = activeItem ? ((activeItem.stock / totalStock) * 100).toFixed(1) : null;

  return (
    <div data-testid="category-pie-chart" className="space-y-4">
      <div className="flex flex-col items-center">
        <svg
          role="img"
          aria-labelledby={`${titleId} ${descId}`}
          viewBox="0 0 240 160"
          className="w-full max-w-[240px] h-auto overflow-visible"
        >
          <title id={titleId}>Stock by Category 3D Pie Chart</title>
          <desc id={descId}>
            {parsed
              .map(
                (item) =>
                  `${item.categoryName}: ${formatIntegerString(item.totalStock)} units (${((item.stock / totalStock) * 100).toFixed(1)}%)`
              )
              .join(', ')}
          </desc>

          {slices.length === 1 ? (
            <g
              data-testid={`category-slice-${slices[0].categoryId}`}
              tabIndex={0}
              aria-label={`${slices[0].categoryName}: ${formatIntegerString(slices[0].totalStock)} units (100.0%)`}
              onMouseEnter={() => setActiveId(slices[0].categoryId)}
              onMouseLeave={() => setActiveId(null)}
              onFocus={() => setActiveId(slices[0].categoryId)}
              onBlur={() => setActiveId(null)}
              className="outline-none cursor-pointer"
            >
              {buildFrontSkirtSegments(0, Math.PI, cx, cy, rx, ry, depth).map((d) => (
                <path
                  key={`${slices[0].categoryId}-single-skirt-${d}`}
                  d={d}
                  fill={slices[0].colors.side}
                />
              ))}
              <ellipse
                cx={cx}
                cy={cy}
                rx={rx}
                ry={ry}
                fill={slices[0].colors.top}
                stroke="var(--bg-surface)"
                strokeWidth="1.5"
              />
            </g>
          ) : (
            <>
              <g aria-hidden="true">
                {slices.map((slice) =>
                  slice.skirtPaths.map((d) => (
                    <path
                      key={`${slice.categoryId}-skirt-${d}`}
                      d={d}
                      fill={slice.colors.side}
                      transform={activeId === slice.categoryId ? 'translate(0, -3)' : undefined}
                    />
                  ))
                )}
              </g>
              <g>
                {slices.map((slice) => (
                  <path
                    key={slice.categoryId}
                    data-testid={`category-slice-${slice.categoryId}`}
                    d={slice.topPath}
                    fill={slice.colors.top}
                    stroke="var(--bg-surface)"
                    strokeWidth="1.5"
                    transform={activeId === slice.categoryId ? 'translate(0, -3)' : undefined}
                    tabIndex={0}
                    aria-label={`${slice.categoryName}: ${formatIntegerString(slice.totalStock)} units (${slice.pct.toFixed(1)}%)`}
                    onMouseEnter={() => setActiveId(slice.categoryId)}
                    onMouseLeave={() => setActiveId(null)}
                    onFocus={() => setActiveId(slice.categoryId)}
                    onBlur={() => setActiveId(null)}
                    className="outline-none cursor-pointer transition-transform duration-150"
                  />
                ))}
              </g>
            </>
          )}
        </svg>

        <div
          data-testid="category-pie-active-summary"
          className="min-h-[24px] text-center text-[11px] text-text-muted mt-1"
        >
          {activeItem ? (
            <span className="font-medium text-text-primary">
              {activeItem.categoryName}: {formatIntegerString(activeItem.totalStock)} units (
              {activePct}%)
            </span>
          ) : (
            <span>Total charted: {formatIntegerString(String(totalStock))} units</span>
          )}
        </div>
      </div>

      <ul data-testid="category-pie-legend" className="space-y-2">
        {parsed.map((item) => {
          const pct = ((item.stock / totalStock) * 100).toFixed(1);
          const isActive = activeId === item.categoryId;

          return (
            <li key={item.categoryId}>
              <button
                type="button"
                data-testid={`category-row-${item.categoryId}`}
                onMouseEnter={() => setActiveId(item.categoryId)}
                onMouseLeave={() => setActiveId(null)}
                onFocus={() => setActiveId(item.categoryId)}
                onBlur={() => setActiveId(null)}
                className={`w-full rounded-xl border px-3 py-2 text-left transition flex items-center justify-between gap-2 cursor-pointer ${
                  isActive
                    ? 'bg-input-bg border-accent-yellow'
                    : 'bg-canvas border-border-subtle hover:bg-input-bg'
                }`}
              >
                <span className="inline-flex items-center gap-2 min-w-0">
                  <span
                    className="h-2.5 w-2.5 rounded-sm shrink-0"
                    style={{ backgroundColor: item.colors.top }}
                    aria-hidden="true"
                  />
                  <span className="text-xs font-medium text-text-primary truncate">
                    {item.categoryName}
                  </span>
                </span>
                <span className="text-[11px] text-text-muted shrink-0 font-mono">
                  {formatIntegerString(item.totalStock)} units · {pct}% · {item.productCount} SKUs
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
