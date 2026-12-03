import { z } from "zod";

export const productFormSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100),
  slug: z.string().trim().min(1, "Slug is required").regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and single dashes"),
  description: z.string().trim().max(1000).optional().or(z.literal("")),
  price: z.coerce.number().int().positive("Price must be positive"),
  original_price: z.coerce.number().int().positive().optional().or(z.literal("")),
  image: z.string().trim().min(1, "Image is required").refine(
    (value) => (value.startsWith("/") && !value.startsWith("//")) || /^https?:\/\/\S+$/i.test(value),
    "Use a valid public image URL or a site-relative image path",
  ),
  category: z.string().min(1, "Category is required"),
  category_id: z.string().optional(),
  sizes: z.array(z.string()).min(1, "Select at least one size"),
  badge: z.string().optional().or(z.literal("")),
  in_stock: z.boolean(),
  // Put the blank literal before coerce.number: empty inputs must remain "unspecified", not become zero.
  stock_count: z.union([
    z.literal(""),
    z.coerce.number().int().min(0, "Stock count cannot be negative"),
  ]).optional(),
  creator_id: z.string().optional(),
  drop_id: z.string().optional(),
  sku: z.string().trim().max(60).regex(/^[A-Z0-9-]*$/, "Use letters, numbers and dashes").optional().or(z.literal("")),
}).superRefine((values, ctx) => {
  if (typeof values.original_price === "number" && values.original_price <= values.price) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["original_price"],
      message: "Original price must be higher than the selling price",
    });
  }
  if (new Set(values.sizes).size !== values.sizes.length) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["sizes"],
      message: "Remove duplicate sizes",
    });
  }
});

export type ProductFormValues = z.infer<typeof productFormSchema>;
