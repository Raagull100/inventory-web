'use client';

import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { DiamondLoader } from '@/components/ui/DiamondLoader';
import { useToast } from '@/context/ToastContext';
import { ApiError, apiRequest } from '@/lib/api';
import {
  EMPTY_ADJUSTMENT_FORM,
  MAX_ADJUSTMENT_QUANTITY,
  MAX_ADJUSTMENT_REASON_LENGTH,
  toAdjustStockPayload,
  validateAdjustmentForm,
} from '@/lib/inventoryForm';
import type { AdjustmentFormErrors, AdjustmentFormValues } from '@/lib/inventoryForm';
import type { AdjustStockResponse, ProductDto } from '@/types/api';

interface StockAdjustmentFormProps {
  readonly products: readonly ProductDto[];
  readonly productsLoading: boolean;
  readonly productsError: string | null;
  readonly onRetryProducts: () => void;
  readonly onAdjusted: (result: AdjustStockResponse) => void;
  readonly onStockConflict: (productId: string, currentStock: number) => void;
}

function controlClass(hasError = false): string {
  return `w-full rounded-xl border bg-input-bg px-3 py-2.5 text-sm text-text-primary outline-none focus:border-accent-yellow ${hasError ? 'border-accent-coral' : 'border-border-subtle'}`;
}

export function StockAdjustmentForm({
  products,
  productsLoading,
  productsError,
  onRetryProducts,
  onAdjusted,
  onStockConflict,
}: Readonly<StockAdjustmentFormProps>) {
  const { showToast } = useToast();
  const [values, setValues] = useState<AdjustmentFormValues>(EMPTY_ADJUSTMENT_FORM);
  const [errors, setErrors] = useState<AdjustmentFormErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const submitInFlightRef = useRef(false);

  const selectedProduct = products.find((product) => product.id === values.productId);
  const update = <K extends keyof AdjustmentFormValues>(key: K, value: AdjustmentFormValues[K]) => {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
    setServerError(null);
  };

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitInFlightRef.current || productsLoading || productsError || products.length === 0) return;

    const nextErrors = validateAdjustmentForm(values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    submitInFlightRef.current = true;
    setSubmitting(true);
    setServerError(null);
    try {
      const result = await apiRequest<AdjustStockResponse>('/inventory/adjustments', {
        method: 'POST',
        body: toAdjustStockPayload(values),
      });
      onAdjusted(result);
      setValues((current) => ({ ...current, quantity: '', reason: '' }));
      setErrors({});
      showToast({ type: 'success', message: `Stock updated for ${result.product.name}.` });
    } catch (error) {
      const message = error instanceof ApiError ? error.message : 'Unable to update stock.';
      if (
        error instanceof ApiError &&
        error.code === 'INSUFFICIENT_STOCK' &&
        typeof error.details === 'object' &&
        error.details !== null &&
        'currentStock' in error.details &&
        typeof error.details.currentStock === 'number' &&
        Number.isSafeInteger(error.details.currentStock) &&
        error.details.currentStock >= 0
      ) {
        onStockConflict(values.productId, error.details.currentStock);
      }
      setServerError(message);
      showToast({ type: 'error', message });
    } finally {
      submitInFlightRef.current = false;
      setSubmitting(false);
    }
  }

  return (
    <section data-testid="stock-adjustment-card" className="card-surface p-5 sm:p-6 space-y-4">
      <div>
        <h2 className="text-base font-semibold text-text-primary">Adjust stock</h2>
        <p className="mt-1 text-xs text-text-muted">Record every manual stock change in the movement ledger.</p>
      </div>

      {serverError && <p role="alert" data-testid="adjustment-error" className="rounded-xl border border-[var(--badge-coral-border)] bg-[var(--badge-coral-bg)] p-3 text-sm text-accent-coral">{serverError}</p>}

      {productsLoading ? (
        <DiamondLoader testId="inventory-products-loading" />
      ) : productsError ? (
        <div className="space-y-3">
          <p role="alert" data-testid="inventory-products-error" className="text-sm text-accent-coral">{productsError}</p>
          <button type="button" data-testid="inventory-products-retry" onClick={onRetryProducts} className="btn-primary px-4 py-2 text-sm">Retry products</button>
        </div>
      ) : products.length === 0 ? (
        <p data-testid="inventory-no-products" className="text-sm text-text-muted">Create a product before recording a stock adjustment.</p>
      ) : (
        <form noValidate aria-busy={submitting} onSubmit={(event) => void handleSubmit(event)} className="space-y-4">
          <fieldset disabled={submitting} className="min-w-0 space-y-4 border-0 p-0 m-0">
            <label className="block space-y-1.5 text-xs font-medium text-text-muted">
              Product
              <select data-testid="adjustment-product" value={values.productId} onChange={(event) => update('productId', event.target.value)} className={controlClass(Boolean(errors.productId))} aria-invalid={Boolean(errors.productId)}>
                <option value="">Choose a product</option>
                {products.map((product) => (
                  <option key={product.id} value={product.id}>
                    {product.name} · {product.sku} · {product.currentStock} units{product.isActive ? '' : ' · Inactive'}
                  </option>
                ))}
              </select>
              {errors.productId && <span role="alert" className="block text-accent-coral">{errors.productId}</span>}
            </label>

            {selectedProduct && (
              <p data-testid="adjustment-current-stock" className="text-xs text-text-muted">
                Current stock: <span className="font-mono font-semibold text-text-primary">{selectedProduct.currentStock} units</span>
                {!selectedProduct.isActive && <span className="ml-2 rounded-full border border-border-subtle px-2 py-0.5">Inactive product</span>}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block space-y-1.5 text-xs font-medium text-text-muted">
                Direction
                <select data-testid="adjustment-type" value={values.type} onChange={(event) => update('type', event.target.value as AdjustmentFormValues['type'])} className={controlClass()}>
                  <option value="IN">Stock in (+)</option>
                  <option value="OUT">Stock out (−)</option>
                </select>
              </label>
              <label className="block space-y-1.5 text-xs font-medium text-text-muted">
                Quantity
                <input data-testid="adjustment-quantity" type="number" min="1" max={MAX_ADJUSTMENT_QUANTITY} step="1" inputMode="numeric" value={values.quantity} onChange={(event) => update('quantity', event.target.value)} className={controlClass(Boolean(errors.quantity))} aria-invalid={Boolean(errors.quantity)} />
                {errors.quantity && <span role="alert" className="block text-accent-coral">{errors.quantity}</span>}
              </label>
            </div>

            <label className="block space-y-1.5 text-xs font-medium text-text-muted">
              Reason
              <textarea data-testid="adjustment-reason" rows={3} maxLength={MAX_ADJUSTMENT_REASON_LENGTH} value={values.reason} onChange={(event) => update('reason', event.target.value)} className={controlClass(Boolean(errors.reason))} aria-invalid={Boolean(errors.reason)} />
              <span className="flex justify-between text-[11px]">
                {errors.reason ? <span role="alert" className="text-accent-coral">{errors.reason}</span> : <span>Required; max {MAX_ADJUSTMENT_REASON_LENGTH} characters.</span>}
                <span>{values.reason.length}/{MAX_ADJUSTMENT_REASON_LENGTH}</span>
              </span>
            </label>

            <button type="submit" data-testid="adjustment-submit" disabled={submitting} className="btn-primary w-full px-4 py-2.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60">
              {submitting ? 'Saving adjustment…' : 'Record adjustment'}
            </button>
          </fieldset>
        </form>
      )}
    </section>
  );
}
