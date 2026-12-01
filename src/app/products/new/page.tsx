'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { ProductForm } from '@/components/products/ProductForm';
import { DiamondLoader } from '@/components/ui/DiamondLoader';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { useProductCreateReset } from '@/context/ProductCreateResetContext';
import { ApiError, apiRequest } from '@/lib/api';
import { EMPTY_PRODUCT_FORM, toCreateProductPayload } from '@/lib/productForm';
import type { CategoryItem, CategoriesListResponse, ProductMutationResponse } from '@/types/api';

function NewProductPageContent() {
  const router = useRouter();
  const { user, isLoading: authLoading } = useAuth();
  const { showToast } = useToast();
  const userId = user?.id;
  const isAdmin = user?.role === 'ADMIN';

  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [categoriesError, setCategoriesError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [duplicateSkuError, setDuplicateSkuError] = useState<string | null>(null);
  const submitInFlightRef = useRef(false);

  useEffect(() => {
    if (authLoading || !userId || !isAdmin) return;
    let cancelled = false;
    apiRequest<CategoriesListResponse>('/categories')
      .then((response) => {
        if (!cancelled) {
          setCategories(response.categories ?? []);
          setCategoriesError(null);
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setCategoriesError(error instanceof ApiError ? error.message : 'Unable to load categories.');
        }
      })
      .finally(() => {
        if (!cancelled) setCategoriesLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [authLoading, userId, isAdmin, reloadNonce]);

  const handleSubmit = useCallback(async (values: typeof EMPTY_PRODUCT_FORM) => {
    if (submitInFlightRef.current) return;
    submitInFlightRef.current = true;
    setSubmitting(true);
    setServerError(null);
    setDuplicateSkuError(null);
    try {
      const response = await apiRequest<ProductMutationResponse>('/products', {
        method: 'POST',
        body: toCreateProductPayload(values),
      });
      showToast({ type: 'success', message: `${response.product.name} was created.` });
      router.push(`/products/${response.product.id}`);
    } catch (error) {
      const message = error instanceof ApiError ? error.message : 'Unable to create product.';
      if (error instanceof ApiError && error.code === 'DUPLICATE_SKU') {
        setServerError(null);
        setDuplicateSkuError(message);
      } else {
        setServerError(message);
        showToast({ type: 'error', message });
      }
    } finally {
      submitInFlightRef.current = false;
      setSubmitting(false);
    }
  }, [router, showToast]);

  function retryCategories() {
    setCategoriesError(null);
    setCategoriesLoading(true);
    setReloadNonce((n) => n + 1);
  }

  function renderContent() {
    if (!authLoading && user && !isAdmin) {
      return (
        <div data-testid="product-admin-guard" className="card-surface max-w-xl p-6 space-y-3">
          <h2 className="text-lg font-semibold text-text-primary">Admin access required</h2>
          <p className="text-sm text-text-muted">Only Admin users can create products.</p>
          <Link href="/products" className="inline-flex text-sm font-medium underline underline-offset-4">Back to Products</Link>
        </div>
      );
    }
    if (!isAdmin) return null;
    if (categoriesLoading) return <div className="card-surface max-w-3xl"><DiamondLoader testId="product-form-loading" /></div>;
    if (categoriesError) {
      return (
        <div className="card-surface max-w-3xl p-5 space-y-3">
          <p role="alert" data-testid="product-categories-error" className="text-sm text-accent-coral">{categoriesError}</p>
          <button type="button" data-testid="product-categories-retry" onClick={retryCategories} className="btn-primary px-4 py-2 text-sm">Retry</button>
        </div>
      );
    }
    if (categories.length === 0) {
      return (
        <div className="card-surface max-w-3xl p-5 space-y-3">
          <p data-testid="product-no-categories" className="text-sm text-text-muted">There are no categories yet, so a product cannot be created.</p>
          <button type="button" data-testid="product-categories-retry" onClick={retryCategories} className="btn-primary px-4 py-2 text-sm">Check again</button>
        </div>
      );
    }
    return (
      <ProductForm
        key="new-product-form"
        mode="create"
        cancelHref="/products"
        categories={categories}
        initialValues={EMPTY_PRODUCT_FORM}
        submitting={submitting}
        serverError={serverError}
        duplicateSkuError={duplicateSkuError}
        onSkuChange={() => setDuplicateSkuError(null)}
        onSubmit={handleSubmit}
      />
    );
  }

  return (
    <AppShell title="New Product">
      <div className="space-y-5">{renderContent()}</div>
    </AppShell>
  );
}

export default function NewProductPage() {
  const { entryId } = useProductCreateReset();
  return <NewProductPageContent key={entryId} />;
}
