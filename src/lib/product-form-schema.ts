import { z } from "zod";

export const productFormSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100),
  slug: z.string().trim().min(1, "Slug is required").max(120)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase words separated by dashes"),
  description: z.string().trim().max(1000).optional().or(z.literal("")),
  price: z.coerce.number().int().positive("Price must be positive"),
  // Empty-string literal must be first: a coerce.number() branch first would
  // parse "" as 0 and accidentally make an unset original price look numeric.
  original_price: z.literal("").or(z.coerce.number().int().positive()).optional(),
  image: z.string().trim().min(1, "Image is required")
    .refine((value) => value.startsWith("/") || /^https?:\/\//i.test(value), "Use a valid image URL or upload an image"),
  category: z.string().min(1, "Category is required"),
  category_id: z.string().optional(),
  sizes: z.array(z.string()).min(1, "Select at least one size"),
  badge: z.string().optional().or(z.literal("")),
  in_stock: z.boolean(),
  // Keep "" distinct from 0: blank means inventory is not quantity-managed.
  stock_count: z.literal("").or(z.coerce.number().int().min(0)).optional(),
  creator_id: z.string().optional(),
  drop_id: z.string().optional(),
  sku: z.string().trim().max(60).regex(/^[A-Z0-9-]*$/, "Use letters, numbers and dashes").optional().or(z.literal("")),
}).superRefine((values, context) => {
  if (typeof values.original_price === "number" && values.original_price <= values.price) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["original_price"],
      message: "Original price must be higher than the selling price",
    });
  }
  if (new Set(values.sizes).size !== values.sizes.length) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["sizes"],
      message: "Remove duplicate sizes",
    });
  }
});

export type ProductFormValues = z.infer<typeof productFormSchema>;
