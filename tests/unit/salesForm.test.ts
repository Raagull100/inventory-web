import { describe, expect, it } from 'vitest';
import { estimateSaleTotal, validateCancelReason, validateSaleCart, type SaleCartLine } from '@/lib/salesForm';
import type { ProductDto } from '@/types/api';

const PRODUCT: ProductDto = {
  id: 'p1', name: 'Lamp', sku: 'L-1', description: null, categoryId: 'c1', categoryName: 'Light',
  sellingPrice: '0.10', currentStock: 1, minimumStock: 0, isActive: true, isLowStock: false,
  createdAt: '', updatedAt: '',
};

describe('sales form helpers', () => {
  it('rejects blank, fractional, zero, and duplicate product quantities', () => {
    const lines: SaleCartLine[] = [
      { rowId: 1, productId: 'p1', quantity: '' },
      { rowId: 2, productId: 'p1', quantity: '1.5' },
      { rowId: 3, productId: 'p1', quantity: '0' },
      { rowId: 4, productId: 'p1', quantity: '1' },
      { rowId: 5, productId: 'p1', quantity: '1' },
    ];
    const errors = validateSaleCart(lines, [PRODUCT]);
    expect(errors[1]).toMatch(/positive whole number/);
    expect(errors[2]).toMatch(/positive whole number/);
    expect(errors[3]).toMatch(/positive whole number/);
    expect(errors[5]).toMatch(/only once/);
  });

  it('allows a quantity above the possibly stale stock snapshot so the server remains authoritative', () => {
    expect(validateSaleCart([{ rowId: 1, productId: 'p1', quantity: '2' }], [PRODUCT])).toEqual({});
  });

  it('calculates preview totals in integer cents and validates optional cancellation reasons', () => {
    expect(estimateSaleTotal([{ rowId: 1, productId: 'p1', quantity: '3' }], [PRODUCT])).toBe('0.30');
    expect(validateCancelReason('   ')).toBeNull();
    expect(validateCancelReason('x'.repeat(501))).toContain('500 characters');
  });
});
