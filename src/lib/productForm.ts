import type { CreateProductPayload, UpdateProductPayload } from '@/types/api';

export interface ProductFormValues {
  name: string;
  sku: string;
  description: string;
  categoryId: string;
  sellingPrice: string;
  minimumStock: string;
  isActive: boolean;
}

export type ProductFormErrors = Partial<Record<keyof ProductFormValues, string>>;

export const MAX_NAME_LENGTH = 160;
export const MAX_SKU_LENGTH = 64;
export const MAX_DESCRIPTION_LENGTH = 2000;
const MAX_SELLING_PRICE = 9_999_999_999.99;
const MAX_PG_INT = 2_147_483_647;

export const EMPTY_PRODUCT_FORM: ProductFormValues = {
  name: '',
  sku: '',
  description: '',
  categoryId: '',
  sellingPrice: '',
  minimumStock: '0',
  isActive: true,
};

export function validateProductForm(values: ProductFormValues): ProductFormErrors {
  const errors: ProductFormErrors = {};
  const name = values.name.trim();
  const sku = values.sku.trim();
  const description = values.description.trim();
  const price = values.sellingPrice.trim();
  const minimumStock = values.minimumStock.trim();

  if (!name) errors.name = 'Name is required.';
  else if (name.length > MAX_NAME_LENGTH) errors.name = `Name must be ${MAX_NAME_LENGTH} characters or fewer.`;

  if (!sku) errors.sku = 'SKU is required.';
  else if (sku.length > MAX_SKU_LENGTH) errors.sku = `SKU must be ${MAX_SKU_LENGTH} characters or fewer.`;

  if (!values.categoryId) errors.categoryId = 'Choose a category.';

  if (!/^\d+(?:\.\d{1,2})?$/.test(price)) {
    errors.sellingPrice = 'Enter a non-negative price with at most 2 decimal places.';
  } else if (!Number.isFinite(Number(price)) || Number(price) > MAX_SELLING_PRICE) {
    errors.sellingPrice = 'Price exceeds the maximum supported value.';
  }

  if (!/^\d+$/.test(minimumStock)) {
    errors.minimumStock = 'Minimum stock must be a non-negative whole number.';
  } else if (!Number.isSafeInteger(Number(minimumStock)) || Number(minimumStock) > MAX_PG_INT) {
    errors.minimumStock = `Minimum stock cannot exceed ${MAX_PG_INT}.`;
  }

  if (description.length > MAX_DESCRIPTION_LENGTH) {
    errors.description = `Description must be ${MAX_DESCRIPTION_LENGTH} characters or fewer.`;
  }

  return errors;
}

function commonPayload(values: ProductFormValues) {
  return {
    name: values.name.trim(),
    sku: values.sku.trim(),
    description: values.description.trim() || null,
    categoryId: values.categoryId,
    // Backend accepts a decimal string and applies the database's two-place formatting.
    sellingPrice: values.sellingPrice.trim(),
    minimumStock: Number(values.minimumStock),
  };
}

export function toCreateProductPayload(values: ProductFormValues): CreateProductPayload {
  return { ...commonPayload(values), isActive: values.isActive };
}

export function toUpdateProductPayload(values: ProductFormValues): UpdateProductPayload {
  return commonPayload(values);
}
