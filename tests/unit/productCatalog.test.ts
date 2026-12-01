import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchProductCatalog } from '@/lib/productCatalog';

const { apiRequestMock } = vi.hoisted(() => ({ apiRequestMock: vi.fn() }));
vi.mock('@/lib/api', () => ({ apiRequest: apiRequestMock }));

describe('fetchProductCatalog', () => {
  beforeEach(() => { apiRequestMock.mockReset(); });

  it('loads all pages with at most four concurrent requests', async () => {
    let activeRequests = 0;
    let maxConcurrentRequests = 0;
    apiRequestMock.mockImplementation(async (url: string) => {
      activeRequests += 1;
      maxConcurrentRequests = Math.max(maxConcurrentRequests, activeRequests);
      await Promise.resolve();
      activeRequests -= 1;
      const page = Number(new URLSearchParams(url.split('?')[1]).get('page'));
      return {
        items: [{ id: `product-${page}` }],
        pagination: { page, limit: 100, total: 6, totalPages: 6 },
      };
    });

    const products = await fetchProductCatalog();

    expect(products.map((product) => product.id)).toEqual(
      Array.from({ length: 6 }, (_, index) => `product-${index + 1}`),
    );
    expect(maxConcurrentRequests).toBe(4);
    expect(apiRequestMock).toHaveBeenCalledWith('/products?page=1&limit=100');
    expect(apiRequestMock).toHaveBeenCalledWith('/products?page=6&limit=100');
  });

  it('filters to active products when requested', async () => {
    apiRequestMock.mockResolvedValue({
      items: [],
      pagination: { page: 1, limit: 100, total: 0, totalPages: 1 },
    });

    await fetchProductCatalog(true);

    expect(apiRequestMock).toHaveBeenCalledWith('/products?isActive=true&page=1&limit=100');
  });
});
