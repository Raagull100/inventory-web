import type { ProductDto } from '@/types/api';

export const MAX_SALE_ITEMS = 100;
export const MAX_SALE_QUANTITY = 2_147_483_647;

export interface SaleCartLine {
  readonly rowId: number;
  readonly productId: string;
  readonly quantity: string;
}

export function validateSaleCart(
  lines: readonly SaleCartLine[],
  products: readonly ProductDto[]
): Record<number, string> {
  const errors: Record<number, string> = {};
  const productIds = new Set<string>();

  if (lines.length === 0) return { 0: 'Add at least one product.' };
  if (lines.length > MAX_SALE_ITEMS) return { 0: `A sale can contain at most ${MAX_SALE_ITEMS} products.` };

  for (const line of lines) {
    const quantity = line.quantity.trim();
    if (!line.productId) {
      errors[line.rowId] = 'Choose a product.';
      continue;
    }
    if (!/^\d+$/.test(quantity) || !Number.isSafeInteger(Number(quantity)) || Number(quantity) < 1 || Number(quantity) > MAX_SALE_QUANTITY) {
      errors[line.rowId] = 'Quantity must be a positive whole number.';
      continue;
    }
    if (productIds.has(line.productId)) {
      errors[line.rowId] = 'Each product can appear only once in the cart.';
      continue;
    }
    productIds.add(line.productId);

    const product = products.find((item) => item.id === line.productId);
    if (!product || !product.isActive) {
      errors[line.rowId] = 'This product is no longer available. Refresh the product list.';
      continue;
    }
  }

  return errors;
}

function priceToCents(price: string): bigint {
  const [whole, fraction = ''] = price.split('.');
  return BigInt(whole || '0') * BigInt(100) + BigInt(fraction.padEnd(2, '0').slice(0, 2));
}

export function estimateSaleTotal(lines: readonly SaleCartLine[], products: readonly ProductDto[]): string {
  const cents = lines.reduce((sum, line) => {
    if (!line.productId || !/^\d+$/.test(line.quantity.trim())) return sum;
    const product = products.find((item) => item.id === line.productId);
    if (!product) return sum;
    return sum + priceToCents(product.sellingPrice) * BigInt(line.quantity.trim());
  }, BigInt(0));

  return `${cents / BigInt(100)}.${(cents % BigInt(100)).toString().padStart(2, '0')}`;
}

export function validateCancelReason(reason: string): string | null {
  const trimmed = reason.trim();
  if (trimmed.length > 500) return 'Cancellation reason must be 500 characters or fewer.';
  return null;
}
