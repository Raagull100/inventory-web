'use client';

import { RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { CategoryBreakdown } from '@/components/dashboard/CategoryBreakdown';
import { KpiCards } from '@/components/dashboard/KpiCards';
import { LowStockTable } from '@/components/dashboard/LowStockTable';
import { RecentMovementsFeed } from '@/components/dashboard/RecentMovementsFeed';
import { useAuth } from '@/context/AuthContext';
import { ApiError, apiRequest } from '@/lib/api';
import { formatRelativeTime } from '@/lib/format';
import type { DashboardSummaryResponse } from '@/types/api';

export default function HomePage() {
  const { user, isLoading: authLoading } = useAuth();
  const [summary, setSummary] = useState<DashboardSummaryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastRefreshedAt, setLastRefreshedAt] = useState<number | null>(null);
  const [nowMs, setNowMs] = useState<number>(0);

  const fetchSummary = useCallback(async () => {
    try {
      const data = await apiRequest<DashboardSummaryResponse>(
        '/dashboard/summary?lowStockLimit=10&recentMovementsLimit=10'
      );
      const ts = Date.now();
      setSummary(data);
      setLastRefreshedAt(ts);
      setNowMs(ts);
      setError(null);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Unable to load dashboard summary. Please try again.');
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const userId = user?.id;

  useEffect(() => {
    if (authLoading || !userId) {
      return;
    }

    let cancelled = false;
    apiRequest<DashboardSummaryResponse>(
      '/dashboard/summary?lowStockLimit=10&recentMovementsLimit=10'
    )
      .then((data) => {
        if (!cancelled) {
          const ts = Date.now();
          setSummary(data);
          setLastRefreshedAt(ts);
          setNowMs(ts);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(
            err instanceof ApiError
              ? err.message
              : 'Unable to load dashboard summary. Please try again.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [authLoading, userId]);

  useEffect(() => {
    if (lastRefreshedAt === null) {
      return;
    }
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 5000);
    return () => window.clearInterval(timer);
  }, [lastRefreshedAt]);

  function handleRefresh() {
    setRefreshing(true);
    setError(null);
    void fetchSummary();
  }

  function handleRetry() {
    setLoading(true);
    setError(null);
    void fetchSummary();
  }

  return (
    <AppShell title="Dashboard">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-2xl font-semibold text-text-primary tracking-tight">
              Hello, {user?.name ?? 'User'}
            </h2>
            <p className="text-xs text-text-muted mt-0.5">
              Real-time inventory, low-stock alerts, and sales overview
            </p>
          </div>

          <div className="flex items-center gap-3">
            {lastRefreshedAt !== null && (
              <span data-testid="last-refreshed" className="text-xs text-text-muted">
                Updated {formatRelativeTime(lastRefreshedAt, nowMs)}
              </span>
            )}
            <button
              type="button"
              data-testid="dashboard-refresh"
              disabled={loading || refreshing}
              onClick={handleRefresh}
              className="btn-primary px-4 py-2 text-xs inline-flex items-center gap-2 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              {refreshing ? 'Refreshing...' : 'Refresh'}
            </button>
          </div>
        </div>

        {error && (
          <div
            data-testid="dashboard-error"
            role="alert"
            className="card-surface border-accent-coral/40 bg-accent-coral/10 p-4 flex flex-wrap items-center justify-between gap-3"
          >
            <p className="text-sm text-accent-coral">{error}</p>
            <button
              type="button"
              data-testid="dashboard-retry"
              onClick={handleRetry}
              className="rounded-xl border border-accent-coral/40 px-3 py-1.5 text-xs font-medium text-text-primary hover:bg-surface transition cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {loading && !summary ? (
          <div data-testid="dashboard-loading" className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            <div className="xl:col-span-2 space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {[0, 1, 2].map((idx) => (
                  <div
                    key={idx}
                    className="h-36 rounded-2xl bg-surface border border-border-subtle animate-pulse"
                  />
                ))}
              </div>
              <div className="h-56 card-surface animate-pulse" />
            </div>
            <div className="h-96 card-surface animate-pulse" />
          </div>
        ) : summary ? (
          <div
            data-testid="dashboard-ready"
            className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start"
          >
            <div className="xl:col-span-2 space-y-6">
              <KpiCards products={summary.products} sales={summary.sales} />
              <LowStockTable items={summary.lowStockProducts} />
              <RecentMovementsFeed items={summary.recentMovements} />
            </div>

            <CategoryBreakdown
              categories={summary.categoryBreakdown}
              products={summary.products}
              sales={summary.sales}
            />
          </div>
        ) : null}
      </div>
    </AppShell>
  );
}
