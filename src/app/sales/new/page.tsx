'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { DiamondLoader } from '@/components/ui/DiamondLoader';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { ApiError, apiRequest } from '@/lib/api';
import { fetchProductCatalog } from '@/lib/productCatalog';
import { estimateSaleTotal, MAX_SALE_ITEMS, MAX_SALE_QUANTITY, validateSaleCart, type SaleCartLine } from '@/lib/salesForm';
import { formatCurrencyString } from '@/lib/format';
import type { CreateSalePayload, ProductDto } from '@/types/api';

export default function NewSalePage() {
  const router = useRouter();
  const { user, isLoading: authLoading } = useAuth();
  const { showToast } = useToast();
  const [products, setProducts] = useState<ProductDto[]>([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [productsError, setProductsError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [lines, setLines] = useState<SaleCartLine[]>([{ rowId: 1, productId: '', quantity: '1' }]);
  const [errors, setErrors] = useState<Record<number, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const submitInFlightRef = useRef(false);
  const catalogRequestEpochRef = useRef(0);
  const mountedRef = useRef(false);
  const nextRowIdRef = useRef(2);
  const userId = user?.id;

  useEffect(() => {
    mountedRef.current = true;
    if (authLoading || !userId) return () => { mountedRef.current = false; };
    let cancelled = false;
    const epoch = ++catalogRequestEpochRef.current;
    fetchProductCatalog(true)
      .then((result) => {
        if (cancelled || epoch !== catalogRequestEpochRef.current) return;
        setProducts(result);
        setProductsError(null);
      })
      .catch((error: unknown) => {
        if (cancelled || epoch !== catalogRequestEpochRef.current) return;
        setProducts([]);
        setProductsError(error instanceof ApiError ? error.message : 'Unable to load products for this sale.');
      })
      .finally(() => { if (!cancelled && epoch === catalogRequestEpochRef.current) setProductsLoading(false); });
    return () => {
      cancelled = true;
      mountedRef.current = false;
      if (epoch === catalogRequestEpochRef.current) catalogRequestEpochRef.current += 1;
    };
  }, [authLoading, userId, reloadNonce]);

  const refreshCatalog = useCallback(async (preserveUnavailable = false) => {
    if (!mountedRef.current) return;
    const epoch = ++catalogRequestEpochRef.current;
    setProductsLoading(true);
    try {
      const freshProducts = await fetchProductCatalog(true);
      if (!mountedRef.current || epoch !== catalogRequestEpochRef.current) return;
      if (preserveUnavailable) {
        const freshIds = new Set(freshProducts.map((product) => product.id));
        const unavailable = products
          .filter((product) => lines.some((line) => line.productId === product.id) && !freshIds.has(product.id))
          .map((product) => ({ ...product, isActive: false }));
        setProducts([...freshProducts, ...unavailable]);
      } else {
        setProducts(freshProducts);
      }
      setProductsError(null);
    } catch (error) {
      if (!mountedRef.current || epoch !== catalogRequestEpochRef.current) return;
      setProductsError(error instanceof ApiError ? error.message : 'Unable to refresh products.');
    } finally {
      if (mountedRef.current && epoch === catalogRequestEpochRef.current) setProductsLoading(false);
    }
  }, [lines, products]);

  function updateLine(rowId: number, key: 'productId' | 'quantity', value: string) {
    setLines((current) => current.map((line) => line.rowId === rowId ? { ...line, [key]: value } : line));
    setErrors((current) => {
      const next = { ...current };
      delete next[rowId];
      return next;
    });
    setSubmitError(null);
  }

  function addLine() {
    if (lines.length >= MAX_SALE_ITEMS) return;
    setLines((current) => [...current, { rowId: nextRowIdRef.current++, productId: '', quantity: '1' }]);
  }

  function removeLine(rowId: number) {
    setLines((current) => current.filter((line) => line.rowId !== rowId));
    setErrors((current) => { const next = { ...current }; delete next[rowId]; return next; });
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitInFlightRef.current || productsLoading) return;
    const nextErrors = validateSaleCart(lines, products);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    submitInFlightRef.current = true;
    setSubmitting(true);
    setSubmitError(null);
    const payload: CreateSalePayload = {
      items: lines.map((line) => ({ productId: line.productId, quantity: Number(line.quantity) })),
    };
    try {
      const response = await apiRequest<{ sale: { id: string; saleNumber: string } }>('/sales', {
        method: 'POST',
        body: payload,
      });
      showToast({ type: 'success', message: `${response.sale.saleNumber} was created.` });
      router.push(`/sales/${response.sale.id}`);
    } catch (error) {
      const message = error instanceof ApiError ? error.message : 'Unable to create sale.';
      setSubmitError(message);
      showToast({ type: 'error', message });

      if (error instanceof ApiError && error.code === 'INSUFFICIENT_STOCK' && typeof error.details === 'object' && error.details !== null) {
        const details = error.details as { productId?: unknown; available?: unknown };
        if (typeof details.productId === 'string' && typeof details.available === 'number' && Number.isSafeInteger(details.available)) {
          setProducts((current) => current.map((product) => product.id === details.productId
            ? { ...product, currentStock: details.available as number, isLowStock: (details.available as number) <= product.minimumStock }
            : product));
        }
      } else if (error instanceof ApiError && error.code === 'PRODUCT_INACTIVE') {
        await refreshCatalog(true);
      }
    } finally {
      submitInFlightRef.current = false;
      setSubmitting(false);
    }
  }

  const estimatedTotal = estimateSaleTotal(lines, products);

  return (
    <AppShell title="New Sale">
      <div className="max-w-4xl space-y-5">
        <Link href="/sales" className="inline-flex text-xs font-medium underline underline-offset-4 text-text-muted">← Back to Sales</Link>
        {productsLoading ? (
          <div className="card-surface"><DiamondLoader testId="sale-products-loading" /></div>
        ) : productsError ? (
          <div className="card-surface max-w-2xl p-5 space-y-3">
            <p role="alert" data-testid="sale-products-error" className="text-sm text-accent-coral">{productsError}</p>
            <button type="button" data-testid="sale-products-retry" onClick={() => { setProductsLoading(true); setReloadNonce((value) => value + 1); }} className="btn-primary px-4 py-2 text-sm">Retry</button>
          </div>
        ) : products.length === 0 ? (
          <div className="card-surface p-6 space-y-3" data-testid="sale-no-products">
            <p className="text-sm text-text-muted">There are no active products available to sell.</p>
            <Link href="/products" className="text-sm underline underline-offset-4">View products</Link>
          </div>
        ) : (
          <form noValidate aria-busy={submitting} onSubmit={(event) => void handleSubmit(event)} className="card-surface p-5 sm:p-7 space-y-5" data-testid="new-sale-form">
            {submitError && <p role="alert" data-testid="sale-submit-error" className="rounded-xl border border-[var(--badge-coral-border)] bg-[var(--badge-coral-bg)] p-3 text-sm text-accent-coral">{submitError}</p>}
            <fieldset disabled={submitting} className="min-w-0 space-y-5 border-0 p-0 m-0">
            <div>
              <h2 className="text-base font-semibold">Items</h2>
              <p className="mt-1 text-xs text-text-muted">Prices are shown for reference. The server calculates the final sale total.</p>
            </div>
            <div className="space-y-3">
              {lines.map((line) => {
                const selected = products.find((product) => product.id === line.productId);
                return (
                  <div key={line.rowId} data-testid={`sale-cart-row-${line.rowId}`} className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_8rem_auto] gap-3 rounded-xl border border-border-subtle bg-input-bg p-4 items-end">
                    <label className="block space-y-1.5 text-xs text-text-muted">
                      Product
                      <select data-testid={`sale-product-${line.rowId}`} value={line.productId} onChange={(event) => updateLine(line.rowId, 'productId', event.target.value)} className="pill-input w-full px-3 py-2 text-sm">
                        <option value="">Choose a product</option>
                        {products.map((product) => {
                          const usedElsewhere = lines.some((other) => other.rowId !== line.rowId && other.productId === product.id);
                          return <option key={product.id} value={product.id} disabled={usedElsewhere || !product.isActive}>{product.name} · {product.sku}{product.isActive ? '' : ' · Unavailable'}</option>;
                        })}
                      </select>
                      {selected && <span className="block mt-1">{formatCurrencyString(selected.sellingPrice)} each · {selected.currentStock} available</span>}
                      {selected && Number(line.quantity) > selected.currentStock && <span data-testid={`sale-stock-warning-${line.rowId}`} className="block mt-1 text-[var(--badge-yellow-text)]">This exceeds the last loaded stock count. The server will verify current availability.</span>}
                      {errors[line.rowId] && <span role="alert" className="block mt-1 text-accent-coral">{errors[line.rowId]}</span>}
                    </label>
                    <label className="block space-y-1.5 text-xs text-text-muted">
                      Quantity
                      <input data-testid={`sale-quantity-${line.rowId}`} type="number" min="1" max={MAX_SALE_QUANTITY} step="1" value={line.quantity} onChange={(event) => updateLine(line.rowId, 'quantity', event.target.value)} className="pill-input w-full px-3 py-2 text-sm" />
                    </label>
                    <button type="button" data-testid={`sale-remove-${line.rowId}`} disabled={lines.length === 1} onClick={() => removeLine(line.rowId)} className="rounded-xl border border-border-subtle px-3 py-2 text-xs disabled:opacity-40">Remove</button>
                  </div>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-4">
              <button type="button" data-testid="sale-add-item" disabled={lines.length >= MAX_SALE_ITEMS} onClick={addLine} className="rounded-xl border border-border-subtle bg-input-bg px-4 py-2 text-sm disabled:opacity-50">Add product</button>
              <p data-testid="sale-estimated-total" className="text-sm font-semibold">Estimated total: <span className="font-mono">{formatCurrencyString(estimatedTotal)}</span></p>
            </div>
            <div className="flex justify-end gap-3">
              <Link href="/sales" aria-disabled={submitting} tabIndex={submitting ? -1 : undefined} onClick={(event) => { if (submitting) event.preventDefault(); }} className={`rounded-xl border border-border-subtle bg-input-bg px-4 py-2.5 text-sm ${submitting ? 'pointer-events-none opacity-50' : ''}`}>Cancel</Link>
              <button type="submit" data-testid="sale-submit" disabled={submitting} className="btn-primary px-4 py-2.5 text-sm font-semibold disabled:opacity-50">{submitting ? 'Creating sale…' : 'Create Sale'}</button>
            </div>
            </fieldset>
          </form>
        )}
      </div>
    </AppShell>
  );
}
