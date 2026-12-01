import type { AdjustStockPayload } from '@/types/api';

export const MAX_ADJUSTMENT_QUANTITY = 2_147_483_647;
export const MAX_ADJUSTMENT_REASON_LENGTH = 500;

export interface AdjustmentFormValues {
  productId: string;
  type: 'IN' | 'OUT';
  quantity: string;
  reason: string;
}

export type AdjustmentFormErrors = Partial<Record<keyof AdjustmentFormValues, string>>;

export const EMPTY_ADJUSTMENT_FORM: AdjustmentFormValues = {
  productId: '',
  type: 'IN',
  quantity: '',
  reason: '',
};

export function validateAdjustmentForm(values: AdjustmentFormValues): AdjustmentFormErrors {
  const errors: AdjustmentFormErrors = {};
  if (!values.productId) errors.productId = 'Choose a product.';

  if (!/^\d+$/.test(values.quantity)) {
    errors.quantity = 'Quantity must be a positive whole number.';
  } else {
    const quantity = Number(values.quantity);
    if (!Number.isSafeInteger(quantity) || quantity < 1) {
      errors.quantity = 'Quantity must be at least 1.';
    } else if (quantity > MAX_ADJUSTMENT_QUANTITY) {
      errors.quantity = `Quantity cannot exceed ${MAX_ADJUSTMENT_QUANTITY}.`;
    }
  }

  const reason = values.reason.trim();
  if (!reason) errors.reason = 'Reason is required.';
  else if (reason.length > MAX_ADJUSTMENT_REASON_LENGTH) {
    errors.reason = `Reason cannot exceed ${MAX_ADJUSTMENT_REASON_LENGTH} characters.`;
  }
  return errors;
}

export function toAdjustStockPayload(values: AdjustmentFormValues): AdjustStockPayload {
  return {
    productId: values.productId,
    type: values.type,
    quantity: Number(values.quantity),
    reason: values.reason.trim(),
  };
}
