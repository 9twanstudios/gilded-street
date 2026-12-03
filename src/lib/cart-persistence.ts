import type { CartItem } from "@/lib/cart-types";

/**
 * Merge an account cart with the local device cart.
 * Matching product/size lines keep the larger quantity rather than adding the same
 * locally persisted line a second time after an auth refresh.
 */
export function mergeCartItems(accountItems: CartItem[], deviceItems: CartItem[]): CartItem[] {
  const merged = accountItems.map((item) => ({
    ...item,
    product: { ...item.product },
  }));

  for (const deviceItem of deviceItems) {
    const existing = merged.find(
      (item) => item.product.id === deviceItem.product.id && item.size === deviceItem.size,
    );

    if (existing) {
      existing.quantity = Math.max(existing.quantity, deviceItem.quantity);
    } else {
      merged.push({
        ...deviceItem,
        product: { ...deviceItem.product },
      });
    }
  }

  return merged;
}
