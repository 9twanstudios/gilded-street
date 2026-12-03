import { describe, expect, it } from "vitest";
import { productFormSchema } from "@/lib/product-form-validation";

const validProduct = {
  name: "Banabana Defender Tee",
  slug: "banabana-defender-tee",
  description: "",
  price: "2500",
  original_price: "",
  image: "https://images.example.com/banabana.webp",
  category: "T-Shirts",
  category_id: "category-1",
  sizes: ["M", "L"],
  badge: "",
  in_stock: true,
  stock_count: "",
  creator_id: "",
  drop_id: "none",
  sku: "",
};

describe("productFormSchema", () => {
  it("keeps a blank stock count unspecified instead of converting it to zero", () => {
    const parsed = productFormSchema.parse(validProduct);
    expect(parsed.stock_count).toBe("");
    expect(parsed.in_stock).toBe(true);
  });

  it("accepts an explicit zero stock count", () => {
    const parsed = productFormSchema.parse({ ...validProduct, stock_count: "0" });
    expect(parsed.stock_count).toBe(0);
  });

  it("coerces a whole-number stock count", () => {
    const parsed = productFormSchema.parse({ ...validProduct, stock_count: "24" });
    expect(parsed.stock_count).toBe(24);
  });

  it("rejects negative stock and fractional stock", () => {
    expect(productFormSchema.safeParse({ ...validProduct, stock_count: "-1" }).success).toBe(false);
    expect(productFormSchema.safeParse({ ...validProduct, stock_count: "1.5" }).success).toBe(false);
  });

  it("rejects an original price that is not higher than the sale price", () => {
    expect(productFormSchema.safeParse({ ...validProduct, original_price: "2500" }).success).toBe(false);
    expect(productFormSchema.safeParse({ ...validProduct, original_price: "2000" }).success).toBe(false);
  });

  it("accepts an HTTP image URL and a safe site-relative image path", () => {
    expect(productFormSchema.safeParse(validProduct).success).toBe(true);
    expect(productFormSchema.safeParse({ ...validProduct, image: "/products/item.webp" }).success).toBe(true);
  });

  it("rejects javascript and protocol-relative image URLs", () => {
    expect(productFormSchema.safeParse({ ...validProduct, image: "javascript:alert(1)" }).success).toBe(false);
    expect(productFormSchema.safeParse({ ...validProduct, image: "//evil.example/image.png" }).success).toBe(false);
  });

  it("rejects duplicate size values", () => {
    expect(productFormSchema.safeParse({ ...validProduct, sizes: ["M", "M"] }).success).toBe(false);
  });
});
