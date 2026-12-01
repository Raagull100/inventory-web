import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ProductForm } from '@/components/products/ProductForm';
import {
  EMPTY_PRODUCT_FORM,
  toCreateProductPayload,
  toUpdateProductPayload,
  validateProductForm,
} from '@/lib/productForm';

describe('product form validation and payloads', () => {
  it('accepts valid values matching the product API limits', () => {
    expect(validateProductForm({
      ...EMPTY_PRODUCT_FORM,
      name: ' Keyboard ',
      sku: ' KEY-1 ',
      categoryId: '11111111-1111-4111-8111-111111111111',
      sellingPrice: '19.95',
    })).toEqual({});
  });

  it.each(['', '-1', '1.999', '1e3', '10000000000.00'])('rejects invalid selling price %s', (sellingPrice) => {
    expect(validateProductForm({
      ...EMPTY_PRODUCT_FORM,
      name: 'Keyboard',
      sku: 'KEY-1',
      categoryId: '11111111-1111-4111-8111-111111111111',
      sellingPrice,
    })).toHaveProperty('sellingPrice');
  });

  it('rejects fractional and out-of-range minimum stock', () => {
    for (const minimumStock of ['-1', '1.5', '2147483648']) {
      expect(validateProductForm({
        ...EMPTY_PRODUCT_FORM,
        name: 'Keyboard',
        sku: 'KEY-1',
        categoryId: '11111111-1111-4111-8111-111111111111',
        sellingPrice: '19.95',
        minimumStock,
      })).toHaveProperty('minimumStock');
    }
  });

  it('includes isActive on create and never sends stock or status on update', () => {
    const values = {
      ...EMPTY_PRODUCT_FORM,
      name: 'Keyboard',
      sku: 'KEY-1',
      categoryId: '11111111-1111-4111-8111-111111111111',
      sellingPrice: '19.95',
    };
    expect(toCreateProductPayload(values)).toMatchObject({
      name: 'Keyboard', sku: 'KEY-1', sellingPrice: '19.95', minimumStock: 0, isActive: true,
    });
    const updatePayload = toUpdateProductPayload(values);
    expect(updatePayload).not.toHaveProperty('currentStock');
    expect(updatePayload).not.toHaveProperty('isActive');
  });

  it('clears edit values when the shared form switches to create mode', () => {
    const categories = [{ id: 'category-1', name: 'Office', description: null }];
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const { rerender } = render(
      <ProductForm
        key="edit-product-1"
        mode="edit"
        cancelHref="/products/1"
        categories={categories}
        initialValues={{
          ...EMPTY_PRODUCT_FORM,
          name: 'Old product',
          sku: 'OLD-001',
          categoryId: 'category-1',
          sellingPrice: '42.50',
          minimumStock: '8',
          description: 'Old description',
        }}
        currentStock={12}
        submitting={false}
        serverError={null}
        onSubmit={onSubmit}
      />
    );

    expect(screen.getByTestId('product-name')).toHaveValue('Old product');

    rerender(
      <ProductForm
        key="new-product-form"
        mode="create"
        cancelHref="/products"
        categories={categories}
        initialValues={EMPTY_PRODUCT_FORM}
        submitting={false}
        serverError={null}
        onSubmit={onSubmit}
      />
    );

    expect(screen.getByTestId('product-name')).toHaveValue('');
    expect(screen.getByTestId('product-sku')).toHaveValue('');
    expect(screen.getByTestId('product-category')).toHaveValue('');
    expect(screen.getByTestId('product-selling-price')).toHaveValue('');
    expect(screen.getByTestId('product-minimum-stock')).toHaveValue('0');
    expect(screen.getByTestId('product-description')).toHaveValue('');
    expect(screen.queryByTestId('product-current-stock')).not.toBeInTheDocument();
  });
});
