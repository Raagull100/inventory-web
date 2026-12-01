'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { ProductForm } from '@/components/products/ProductForm';
import { DiamondLoader } from '@/components/ui/DiamondLoader';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { ApiError, apiRequest } from '@/lib/api';
import { toUpdateProductPayload } from '@/lib/productForm';
import type { ProductFormValues } from '@/lib/productForm';
import type {
  CategoriesListResponse,
  CategoryItem,
  ProductDetailResponse,
  ProductMutationResponse,
  ProductDto,
} from '@/types/api';

function EditProductContent({ productId }: Readonly<{ productId?: string }>) {
  const router = useRouter();
  const { user, isLoading: authLoading } = useAuth();
  const { showToast } = useToast();
  const userId = user?.id;
  const isAdmin = user?.role === 'ADMIN';

  const [product, setProduct] = useState<ProductDto | null>(null);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [categoriesError, setCategoriesError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [categoriesReloadNonce, setCategoriesReloadNonce] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [duplicateSkuError, setDuplicateSkuError] = useState<string | null>(null);
  const submitInFlightRef = useRef(false);
  const productRequestEpochRef = useRef(0);
  const categoriesRequestEpochRef = useRef(0);

  useEffect(() => {
    if (authLoading || !userId || !isAdmin || !productId) return;
    let cancelled = false;
    const epoch = ++productRequestEpochRef.current;

    apiRequest<ProductDetailResponse>(`/products/${productId}`)
      .then((response) => {
        if (cancelled || epoch !== productRequestEpochRef.current) return;
        setProduct(response.product);
        setLoadError(null);
      })
      .catch((error: unknown) => {
        if (cancelled || epoch !== productRequestEpochRef.current) return;
        setLoadError(error instanceof ApiError ? error.message : 'Unable to load product for editing.');
      })
      .finally(() => {
        if (!cancelled && epoch === productRequestEpochRef.current) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [authLoading, userId, isAdmin, productId, reloadNonce]);

  useEffect(() => {
    if (authLoading || !userId || !isAdmin) return;
    let cancelled = false;
    const epoch = ++categoriesRequestEpochRef.current;

    apiRequest<CategoriesListResponse>('/categories')
      .then((response) => {
        if (cancelled || epoch !== categoriesRequestEpochRef.current) return;
        setCategories(response.categories ?? []);
        setCategoriesError(null);
      })
      .catch((error: unknown) => {
        if (cancelled || epoch !== categoriesRequestEpochRef.current) return;
        setCategoriesError(error instanceof ApiError ? error.message : 'Unable to load categories.');
      })
      .finally(() => {
        if (!cancelled && epoch === categoriesRequestEpochRef.current) setCategoriesLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [authLoading, userId, isAdmin, categoriesReloadNonce]);

  const handleSubmit = useCallback(async (values: ProductFormValues) => {
    if (!product || submitInFlightRef.current) return;
    submitInFlightRef.current = true;
    setSubmitting(true);
    setServerError(null);
    setDuplicateSkuError(null);
    try {
      const response = await apiRequest<ProductMutationResponse>(`/products/${product.id}`, {
        method: 'PUT',
        body: toUpdateProductPayload(values),
      });
      showToast({ type: 'success', message: `${response.product.name} was updated.` });
      router.push(`/products/${response.product.id}`);
    } catch (error) {
      const message = error instanceof ApiError ? error.message : 'Unable to update product.';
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
  }, [product, router, showToast]);

  function retryLoad() {
    setLoadError(null);
    setLoading(true);
    setReloadNonce((n) => n + 1);
  }

  function retryCategories() {
    setCategoriesError(null);
    setCategoriesLoading(true);
    setCategoriesReloadNonce((n) => n + 1);
  }

  const initialValues: ProductFormValues | null = product
    ? {
        name: product.name,
        sku: product.sku,
        description: product.description ?? '',
        categoryId: product.categoryId,
        sellingPrice: product.sellingPrice,
        minimumStock: String(product.minimumStock),
        isActive: product.isActive,
      }
    : null;

  function renderContent() {
    if (!authLoading && user && !isAdmin) {
      return (
        <div data-testid="product-admin-guard" className="card-surface max-w-xl p-6 space-y-3">
          <h2 className="text-lg font-semibold text-text-primary">Admin access required</h2>
          <p className="text-sm text-text-muted">Only Admin users can edit products.</p>
          <Link href="/products" className="inline-flex text-sm font-medium underline underline-offset-4">Back to Products</Link>
        </div>
      );
    }
    if (!isAdmin) return null;
    if (loading) return <div className="card-surface max-w-3xl"><DiamondLoader testId="product-edit-loading" /></div>;
    if (loadError) {
      return (
        <div className="card-surface max-w-3xl p-5 space-y-3">
          <p role="alert" data-testid="product-edit-load-error" className="text-sm text-accent-coral">{loadError}</p>
          <button type="button" data-testid="product-edit-retry" onClick={retryLoad} className="btn-primary px-4 py-2 text-sm">Retry</button>
        </div>
      );
    }
    if (!product || !initialValues) return null;
    const formCategories = categories.some((category) => category.id === product.categoryId)
      ? categories
      : [
          ...categories,
          {
            id: product.categoryId,
            name: product.categoryName ?? 'Current category',
            description: null,
          },
        ];
    if (categoriesLoading || categoriesError || categories.length === 0) {
      return (
        <div className="space-y-4">
          <div className="card-surface max-w-3xl p-4 flex flex-wrap items-center justify-between gap-3">
            <p role={categoriesError ? 'alert' : undefined} data-testid="product-edit-categories-notice" className="text-sm text-text-muted">
              {categoriesError ?? (categoriesLoading ? 'Loading category options. Your current category is preserved.' : 'No categories are available. Your current category is preserved.')}
            </p>
            <button type="button" data-testid="product-edit-categories-retry" onClick={retryCategories} className="btn-primary px-4 py-2 text-sm">Retry Categories</button>
          </div>
          <ProductForm
            key={`edit-product-${product.id}-${product.updatedAt}`}
            mode="edit"
            cancelHref={`/products/${product.id}`}
            categories={formCategories}
            categoryDisabled={categories.length === 0}
            initialValues={initialValues}
            currentStock={product.currentStock}
            submitting={submitting}
            serverError={serverError}
            duplicateSkuError={duplicateSkuError}
            onSkuChange={() => setDuplicateSkuError(null)}
            onSubmit={handleSubmit}
          />
        </div>
      );
    }
    return (
      <ProductForm
        key={`edit-product-${product.id}-${product.updatedAt}`}
        mode="edit"
        cancelHref={`/products/${product.id}`}
        categories={categories}
        initialValues={initialValues}
        currentStock={product.currentStock}
        submitting={submitting}
        serverError={serverError}
        duplicateSkuError={duplicateSkuError}
        onSubmit={handleSubmit}
      />
    );
  }

  return <AppShell title="Edit Product"><div className="space-y-5">{renderContent()}</div></AppShell>;
}

function EditProductInner() {
  const params = useParams<{ id: string }>();
  return <EditProductContent key={params?.id ?? 'unknown'} productId={params?.id} />;
}

export default function EditProductPage() {
  return <Suspense fallback={<DiamondLoader testId="product-edit-loading" fullScreen />}><EditProductInner /></Suspense>;
}
