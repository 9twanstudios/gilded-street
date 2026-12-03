import { describe, expect, it } from "vitest";
import type { CartItem } from "@/lib/cart-types";
import { mergeCartItems } from "@/lib/cart-persistence";

function item(id: string, size: string, quantity: number): CartItem {
  return {
    product: {
      id,
      slug: id,
      name: id,
      price: 2500,
      image: `/${id}.webp`,
      category: "T-Shirts",
      description: "",
      sizes: ["M", "L"],
      inStock: true,
    },
    size,
    quantity,
  };
}

describe("mergeCartItems", () => {
  it("keeps the higher quantity for the same product and size", () => {
    const account = [item("tee-1", "M", 1)];
    const device = [item("tee-1", "M", 2)];

    const merged = mergeCartItems(account, device);

    expect(merged).toHaveLength(1);
    expect(merged[0].quantity).toBe(2);
    expect(account[0].quantity).toBe(1);
    expect(device[0].quantity).toBe(2);
  });

  it("keeps separate sizes and adds device-only lines", () => {
    const merged = mergeCartItems(
      [item("tee-1", "M", 1)],
      [item("tee-1", "L", 1), item("tee-2", "M", 3)],
    );

    expect(merged).toHaveLength(3);
    expect(merged.map((line) => [line.product.id, line.size, line.quantity])).toEqual([
      ["tee-1", "M", 1],
      ["tee-1", "L", 1],
      ["tee-2", "M", 3],
    ]);
  });
});
