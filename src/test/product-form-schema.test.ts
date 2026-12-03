import { describe, expect, it } from "vitest";
import { productFormSchema } from "@/lib/product-form-schema";

const validProduct = {
  name: "Gilded Tee",
  slug: "gilded-tee",
  description: "Premium streetwear tee",
  price: "2500",
  original_price: "",
  image: "https://images.example.com/gilded-tee.webp",
  category: "T-Shirts",
  category_id: "category-1",
  sizes: ["M", "L"],
  badge: "",
  in_stock: true,
  stock_count: "",
  creator_id: "",
  drop_id: "",
  sku: "",
};

describe("productFormSchema", () => {
  it("keeps blank stock count separate from an explicit zero", () => {
    const blank = productFormSchema.parse(validProduct);
    expect(blank.stock_count).toBe("");

    const zero = productFormSchema.parse({ ...validProduct, stock_count: "0" });
    expect(zero.stock_count).toBe(0);
  });

  it("allows no original price and rejects an original price below the selling price", () => {
    expect(productFormSchema.parse(validProduct).original_price).toBe("");
    const invalid = productFormSchema.safeParse({ ...validProduct, original_price: "2000" });
    expect(invalid.success).toBe(false);
    if (!invalid.success) {
      expect(invalid.error.issues.some((issue) => issue.path[0] === "original_price")).toBe(true);
    }
  });

  it("rejects malformed slugs and duplicate sizes", () => {
    expect(productFormSchema.safeParse({ ...validProduct, slug: "Gilded Tee" }).success).toBe(false);
    expect(productFormSchema.safeParse({ ...validProduct, sizes: ["M", "M"] }).success).toBe(false);
  });
});
