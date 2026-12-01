'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { MovementLedgerTable } from '@/components/inventory/MovementLedgerTable';
import { StockAdjustmentForm } from '@/components/inventory/StockAdjustmentForm';
import { ApiError, apiRequest } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import type {
  AdjustStockResponse,
  MovementType,
  PaginatedMovementsResponse,
  PaginatedProductsResponse,
  PaginationMeta,
  ProductDto,
} from '@/types/api';

const PRODUCT_PAGE_SIZE = 100;
const MOVEMENT_PAGE_SIZE = 10;

const EMPTY_PAGINATION: PaginationMeta = {
  page: 1,
  limit: MOVEMENT_PAGE_SIZE,
  total: 0,
  totalPages: 1,
};

async function fetchProductCatalog(): Promise<ProductDto[]> {
  const firstPage = await apiRequest<PaginatedProductsResponse>(
    `/products?page=1&limit=${PRODUCT_PAGE_SIZE}`
  );
  if (firstPage.pagination.totalPages <= 1) return firstPage.items;

  const remainingPages = await Promise.all(
    Array.from({ length: firstPage.pagination.totalPages - 1 }, (_, index) => index + 2).map(
      (page) =>
        apiRequest<PaginatedProductsResponse>(`/products?page=${page}&limit=${PRODUCT_PAGE_SIZE}`)
    )
  );
  return [firstPage, ...remainingPages].flatMap((response) => response.items);
}

export default function InventoryPage() {
  const { user, isLoading: authLoading } = useAuth();
  const userId = user?.id;

  const [products, setProducts] = useState<ProductDto[]>([]);
  const [productsError, setProductsError] = useState<string | null>(null);
  const [productsReloadNonce, setProductsReloadNonce] = useState(0);
  const [productsSettledKey, setProductsSettledKey] = useState<string | null>(null);

  const [movements, setMovements] = useState<PaginatedMovementsResponse['items']>([]);
  const [pagination, setPagination] = useState<PaginationMeta>(EMPTY_PAGINATION);
  const [movementPage, setMovementPage] = useState(1);
  const [productIdFilter, setProductIdFilter] = useState('');
  const [movementTypeFilter, setMovementTypeFilter] = useState<MovementType | ''>('');
  const [myMovementsOnly, setMyMovementsOnly] = useState(false);
  const [movementsError, setMovementsError] = useState<string | null>(null);
  const [movementsReloadNonce, setMovementsReloadNonce] = useState(0);
  const [movementsSettledKey, setMovementsSettledKey] = useState<string | null>(null);

  const productsRequestEpochRef = useRef(0);
  const movementsRequestEpochRef = useRef(0);
  const productsRequestKey = `${userId ?? ''}:${productsReloadNonce}`;
  const movementsRequestKey = `${userId ?? ''}:${movementPage}:${productIdFilter}:${movementTypeFilter}:${myMovementsOnly}:${movementsReloadNonce}`;
  const productsLoading = Boolean(userId) && productsSettledKey !== productsRequestKey;
  const movementsLoading = Boolean(userId) && movementsSettledKey !== movementsRequestKey;

  useEffect(() => {
    if (authLoading || !userId) return;
    let cancelled = false;
    const epoch = ++productsRequestEpochRef.current;

    fetchProductCatalog()
      .then((result) => {
        if (cancelled || epoch !== productsRequestEpochRef.current) return;
        setProducts(result);
        setProductsError(null);
      })
      .catch((error: unknown) => {
        if (cancelled || epoch !== productsRequestEpochRef.current) return;
        setProducts([]);
        setProductsError(
          error instanceof ApiError ? error.message : 'Unable to load products. Please retry.'
        );
      })
      .finally(() => {
        if (!cancelled && epoch === productsRequestEpochRef.current) setProductsSettledKey(productsRequestKey);
      });

    return () => {
      cancelled = true;
    };
  }, [authLoading, userId, productsReloadNonce, productsRequestKey]);

  useEffect(() => {
    if (authLoading || !userId) return;
    let cancelled = false;
    const epoch = ++movementsRequestEpochRef.current;
    const params = new URLSearchParams({ page: String(movementPage), limit: String(MOVEMENT_PAGE_SIZE) });
    if (productIdFilter) params.set('productId', productIdFilter);
    if (movementTypeFilter) params.set('movementType', movementTypeFilter);
    if (myMovementsOnly && userId) params.set('userId', userId);

    apiRequest<PaginatedMovementsResponse>(`/inventory/movements?${params.toString()}`)
      .then((response) => {
        if (cancelled || epoch !== movementsRequestEpochRef.current) return;
        setMovements(response.items);
        setPagination(response.pagination);
        setMovementsError(null);
      })
      .catch((error: unknown) => {
        if (cancelled || epoch !== movementsRequestEpochRef.current) return;
        setMovements([]);
        setPagination({ page: movementPage, limit: MOVEMENT_PAGE_SIZE, total: 0, totalPages: 1 });
        setMovementsError(
          error instanceof ApiError ? error.message : 'Unable to load inventory movements.'
        );
      })
      .finally(() => {
        if (!cancelled && epoch === movementsRequestEpochRef.current) setMovementsSettledKey(movementsRequestKey);
      });

    return () => {
      cancelled = true;
    };
  }, [authLoading, userId, movementPage, productIdFilter, movementTypeFilter, myMovementsOnly, movementsReloadNonce, movementsRequestKey]);

  const handleAdjusted = useCallback((result: AdjustStockResponse) => {
    setProducts((current) =>
      current.map((product) =>
        product.id === result.product.id
          ? {
              ...product,
              currentStock: result.product.currentStock,
              minimumStock: result.product.minimumStock,
              isLowStock: result.product.isLowStock,
            }
          : product
      )
    );
    setMovementPage(1);
    setMovementsError(null);
    setMovementsReloadNonce((nonce) => nonce + 1);
  }, []);

  const handleStockConflict = useCallback((productId: string, currentStock: number) => {
    setProducts((current) =>
      current.map((product) =>
        product.id === productId
          ? { ...product, currentStock, isLowStock: currentStock <= product.minimumStock }
          : product
      )
    );
  }, []);

  function retryProducts() {
    setProductsReloadNonce((nonce) => nonce + 1);
  }

  function retryMovements() {
    setMovementsReloadNonce((nonce) => nonce + 1);
  }

  function changeProductFilter(value: string) {
    setProductIdFilter(value);
    setMovementPage(1);
  }

  function changeMovementTypeFilter(value: MovementType | '') {
    setMovementTypeFilter(value);
    setMovementPage(1);
  }

  function changeMyMovementsFilter(value: boolean) {
    setMyMovementsOnly(value);
    setMovementPage(1);
  }

  function clearMovementFilters() {
    setProductIdFilter('');
    setMovementTypeFilter('');
    setMyMovementsOnly(false);
    setMovementPage(1);
  }

  return (
    <AppShell title="Inventory">
      <div className="space-y-6">
        <p className="max-w-3xl text-sm text-text-muted">
          Record stock adjustments and review the inventory movement history. Sales movements are listed here too.
        </p>
        <div className="grid grid-cols-1 xl:grid-cols-[minmax(18rem,0.8fr)_minmax(0,1.5fr)] gap-5 items-start">
          <StockAdjustmentForm
            products={products}
            productsLoading={productsLoading}
            productsError={productsError}
            onRetryProducts={retryProducts}
            onAdjusted={handleAdjusted}
            onStockConflict={handleStockConflict}
          />
          <MovementLedgerTable
            items={movements}
            products={products}
            productsLoading={productsLoading}
            page={movementPage}
            pagination={pagination}
            productId={productIdFilter}
            movementType={movementTypeFilter}
            myMovementsOnly={myMovementsOnly}
            canFilterByUser={Boolean(userId)}
            loading={movementsLoading}
            error={movementsError}
            onProductChange={changeProductFilter}
            onMovementTypeChange={changeMovementTypeFilter}
            onMyMovementsChange={changeMyMovementsFilter}
            onPageChange={(page) => {
              setMovementPage(page);
            }}
            onRetry={retryMovements}
            onClearFilters={clearMovementFilters}
          />
        </div>
      </div>
    </AppShell>
  );
}
