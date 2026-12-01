import { apiRequest } from '@/lib/api';
import type { PaginatedProductsResponse, ProductDto } from '@/types/api';

const PRODUCT_PAGE_SIZE = 100;
const MAX_CONCURRENT_PAGE_REQUESTS = 4;

/** Load a product catalog while limiting concurrent requests for large catalogs. */
export async function fetchProductCatalog(activeOnly = false): Promise<ProductDto[]> {
  const makePageUrl = (page: number) => {
    const params = new URLSearchParams();
    if (activeOnly) params.set('isActive', 'true');
    params.set('page', String(page));
    params.set('limit', String(PRODUCT_PAGE_SIZE));
    return `/products?${params.toString()}`;
  };

  const firstPage = await apiRequest<PaginatedProductsResponse>(makePageUrl(1));
  const pages: ProductDto[][] = [firstPage.items];

  for (let startPage = 2; startPage <= firstPage.pagination.totalPages; startPage += MAX_CONCURRENT_PAGE_REQUESTS) {
    const pageNumbers = Array.from(
      { length: Math.min(MAX_CONCURRENT_PAGE_REQUESTS, firstPage.pagination.totalPages - startPage + 1) },
      (_, index) => startPage + index,
    );
    const responses = await Promise.all(
      pageNumbers.map((page) => apiRequest<PaginatedProductsResponse>(makePageUrl(page))),
    );
    pages.push(...responses.map((response) => response.items));
  }

  return pages.flat();
}
