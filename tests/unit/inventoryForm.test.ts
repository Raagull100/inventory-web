import { describe, expect, it } from 'vitest';
import {
  EMPTY_ADJUSTMENT_FORM,
  MAX_ADJUSTMENT_QUANTITY,
  MAX_ADJUSTMENT_REASON_LENGTH,
  toAdjustStockPayload,
  validateAdjustmentForm,
} from '@/lib/inventoryForm';

describe('inventory adjustment form helpers', () => {
  it('requires product, positive integer quantity, and a non-empty reason', () => {
    expect(validateAdjustmentForm(EMPTY_ADJUSTMENT_FORM)).toEqual({
      productId: 'Choose a product.',
      quantity: 'Quantity must be a positive whole number.',
      reason: 'Reason is required.',
    });
  });

  it.each(['0', '-1', '1.2', '1e2', '2147483648'])('rejects invalid or out-of-range quantity %s', (quantity) => {
    expect(
      validateAdjustmentForm({ ...EMPTY_ADJUSTMENT_FORM, productId: 'p1', quantity, reason: 'Count correction' })
    ).toHaveProperty('quantity');
  });

  it('matches backend reason length constraints and trims payload reason', () => {
    const values = {
      ...EMPTY_ADJUSTMENT_FORM,
      productId: 'p1',
      quantity: '3',
      reason: 'x'.repeat(MAX_ADJUSTMENT_REASON_LENGTH + 1),
    };
    expect(validateAdjustmentForm(values)).toHaveProperty('reason');
    expect(
      toAdjustStockPayload({ ...values, reason: '  Count correction  ' })
    ).toEqual({ productId: 'p1', type: 'IN', quantity: 3, reason: 'Count correction' });
    expect(MAX_ADJUSTMENT_QUANTITY).toBe(2_147_483_647);
  });
});
