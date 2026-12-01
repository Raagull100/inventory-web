'use client';

import { useState } from 'react';
import type { FormEvent } from 'react';
import Link from 'next/link';
import type { CategoryItem } from '@/types/api';
import {
  MAX_DESCRIPTION_LENGTH,
  MAX_NAME_LENGTH,
  MAX_SKU_LENGTH,
  validateProductForm,
} from '@/lib/productForm';
import type { ProductFormErrors, ProductFormValues } from '@/lib/productForm';

interface ProductFormProps {
  readonly mode: 'create' | 'edit';
  readonly cancelHref: string;
  readonly categories: readonly CategoryItem[];
  readonly categoryDisabled?: boolean;
  readonly initialValues: ProductFormValues;
  readonly currentStock?: number;
  readonly submitting: boolean;
  readonly serverError: string | null;
  readonly duplicateSkuError?: string | null;
  readonly onSkuChange?: () => void;
  readonly onSubmit: (values: ProductFormValues) => Promise<void>;
}

function fieldClass(hasError: boolean): string {
  return `w-full rounded-xl border bg-input-bg px-3 py-2.5 text-sm text-text-primary outline-none focus:border-accent-yellow ${hasError ? 'border-accent-coral' : 'border-border-subtle'}`;
}

export function ProductForm({
  mode,
  cancelHref,
  categories,
  categoryDisabled = false,
  initialValues,
  currentStock,
  submitting,
  serverError,
  duplicateSkuError,
  onSkuChange,
  onSubmit,
}: Readonly<ProductFormProps>) {
  const [values, setValues] = useState<ProductFormValues>(initialValues);
  const [errors, setErrors] = useState<ProductFormErrors>({});
  const [submitGuard, setSubmitGuard] = useState(false);

  function update<K extends keyof ProductFormValues>(key: K, value: ProductFormValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitGuard || submitting) return;
    const nextErrors = validateProductForm(values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitGuard(true);
    try {
      await onSubmit(values);
    } finally {
      setSubmitGuard(false);
    }
  }

  const disabled = submitting || submitGuard || categories.length === 0;
  const isBusy = submitting || submitGuard;

  return (
    <form autoComplete="off" onSubmit={(event) => void handleSubmit(event)} noValidate className="card-surface max-w-3xl p-5 sm:p-7 space-y-5">
      <fieldset disabled={isBusy} className="min-w-0 space-y-5 border-0 p-0 m-0">
      {serverError && (
        <div data-testid="product-form-error" role="alert" className="rounded-xl border border-[var(--badge-coral-border)] bg-[var(--badge-coral-bg)] p-3 text-sm text-accent-coral">
          {serverError}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <label className="space-y-1.5 text-xs font-medium text-text-muted">
          Product name <span className="text-accent-coral">*</span>
          <input data-testid="product-name" autoComplete="off" maxLength={MAX_NAME_LENGTH} value={values.name} onChange={(event) => update('name', event.target.value)} className={fieldClass(Boolean(errors.name))} aria-invalid={Boolean(errors.name)} />
          {errors.name && <span role="alert" className="block text-accent-coral">{errors.name}</span>}
        </label>
        <label className="space-y-1.5 text-xs font-medium text-text-muted">
          SKU <span className="text-accent-coral">*</span>
          <input data-testid="product-sku" autoComplete="off" maxLength={MAX_SKU_LENGTH} value={values.sku} onChange={(event) => { update('sku', event.target.value); onSkuChange?.(); }} className={fieldClass(Boolean(errors.sku || duplicateSkuError))} aria-invalid={Boolean(errors.sku || duplicateSkuError)} />
          {errors.sku && <span role="alert" className="block text-accent-coral">{errors.sku}</span>}
          {duplicateSkuError && <span data-testid="product-sku-error" role="alert" className="block text-accent-coral">{duplicateSkuError}</span>}
        </label>
        <label className="space-y-1.5 text-xs font-medium text-text-muted sm:col-span-2">
          Category <span className="text-accent-coral">*</span>
          <select autoComplete="off" data-testid="product-category" disabled={categoryDisabled} value={values.categoryId} onChange={(event) => update('categoryId', event.target.value)} className={fieldClass(Boolean(errors.categoryId))} aria-invalid={Boolean(errors.categoryId)}>
            <option value="">Choose a category</option>
            {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
          </select>
          {errors.categoryId && <span role="alert" className="block text-accent-coral">{errors.categoryId}</span>}
        </label>
        <label className="space-y-1.5 text-xs font-medium text-text-muted">
          Selling price <span className="text-accent-coral">*</span>
          <input data-testid="product-selling-price" type="text" inputMode="decimal" autoComplete="off" value={values.sellingPrice} onChange={(event) => update('sellingPrice', event.target.value)} className={fieldClass(Boolean(errors.sellingPrice))} aria-invalid={Boolean(errors.sellingPrice)} />
          {errors.sellingPrice && <span role="alert" className="block text-accent-coral">{errors.sellingPrice}</span>}
        </label>
        <label className="space-y-1.5 text-xs font-medium text-text-muted">
          Minimum stock
          <input data-testid="product-minimum-stock" type="text" inputMode="numeric" autoComplete="off" value={values.minimumStock} onChange={(event) => update('minimumStock', event.target.value)} className={fieldClass(Boolean(errors.minimumStock))} aria-invalid={Boolean(errors.minimumStock)} />
          {errors.minimumStock && <span role="alert" className="block text-accent-coral">{errors.minimumStock}</span>}
        </label>
        <label className="space-y-1.5 text-xs font-medium text-text-muted sm:col-span-2">
          Description
          <textarea autoComplete="off" data-testid="product-description" rows={4} maxLength={MAX_DESCRIPTION_LENGTH} value={values.description} onChange={(event) => update('description', event.target.value)} className={fieldClass(Boolean(errors.description))} aria-invalid={Boolean(errors.description)} />
          {errors.description && <span role="alert" className="block text-accent-coral">{errors.description}</span>}
        </label>
      </div>

      {mode === 'create' && (
        <label className="flex items-center gap-2 text-sm text-text-primary">
          <input data-testid="product-active" type="checkbox" checked={values.isActive} onChange={(event) => update('isActive', event.target.checked)} className="accent-accent-yellow" />
          Create as active
        </label>
      )}

      {mode === 'edit' && currentStock !== undefined && (
        <div data-testid="product-current-stock" className="rounded-xl border border-border-subtle bg-input-bg px-4 py-3 text-sm text-text-muted">
          Current stock <span className="ml-2 font-mono font-semibold text-text-primary">{currentStock} units</span> · change stock from{' '}
          <Link href="/inventory" data-testid="product-inventory-link" aria-disabled={isBusy} tabIndex={isBusy ? -1 : undefined} onClick={(event) => { if (isBusy) event.preventDefault(); }} className={`font-medium underline underline-offset-4 text-text-primary ${isBusy ? 'pointer-events-none opacity-50' : ''}`}>Inventory</Link>.
        </div>
      )}

      <div className="flex flex-wrap justify-end gap-3 border-t border-border-subtle pt-4">
        <Link href={cancelHref} aria-disabled={isBusy} tabIndex={isBusy ? -1 : undefined} onClick={(event) => { if (isBusy) event.preventDefault(); }} className={`rounded-xl border border-border-subtle bg-input-bg px-4 py-2.5 text-sm font-medium text-text-primary hover:bg-surface-hover ${isBusy ? 'pointer-events-none opacity-50' : ''}`}>
          Cancel
        </Link>
        <button type="submit" data-testid="product-submit" disabled={disabled} className="btn-primary px-4 py-2.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60">
          {submitting || submitGuard ? 'Saving…' : mode === 'create' ? 'Create Product' : 'Save Changes'}
        </button>
      </div>
      </fieldset>
    </form>
  );
}
