import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCategories, generateSlug } from "@/hooks/use-products";
import { useAuth } from "@/hooks/use-auth";
import { uploadImage } from "@/components/shared/MediaUploader";
import { toast } from "sonner";
import { Upload, X, Image as ImageIcon } from "lucide-react";
import { QueryError } from "@/components/QueryError";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from "@/components/ui/dialog";
import {
  Form, FormField, FormItem, FormLabel, FormControl, FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";

const SIZES = ["XS", "S", "M", "L", "XL", "XXL"];
const BADGES = ["New", "Sale", "Hot", "Limited"];

const productSchema = z.object({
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
  stock_count: z.preprocess(
    (value) => value === "" || value === null || value === undefined ? undefined : Number(value),
    z.number().int().min(0, "Stock count cannot be negative").optional(),
  ),
  creator_id: z.string().optional(),
  drop_id: z.string().optional(),
  sku: z.string().trim().max(60).regex(/^[A-Z0-9-]*$/, "Use letters, numbers and dashes").optional().or(z.literal("")),
}).superRefine((values, ctx) => {
  if (typeof values.original_price === "number" && values.original_price <= values.price) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["original_price"], message: "Original price must be higher than the selling price" });
  }
  if (new Set(values.sizes).size !== values.sizes.length) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["sizes"], message: "Remove duplicate sizes" });
  }
});

type ProductFormValues = z.infer<typeof productSchema>;

interface Product {
  id: string;
  name: string;
  slug?: string;
  description: string | null;
  price: number;
  original_price: number | null;
  image: string;
  category: string;
  category_id?: string | null;
  sizes: string[];
  badge: string | null;
  in_stock: boolean;
  stock_count?: number | null;
  creator_id?: string | null;
  sku?: string | null;
}

interface ProductFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  product?: Product | null;
  creatorMode?: boolean;
}



export function ProductFormDialog({ open, onOpenChange, product, creatorMode }: ProductFormDialogProps) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { data: categories, isLoading: categoriesLoading, isError: categoriesError, refetch: refetchCategories } = useCategories();
  const isEdit = !!product;
  const [pendingSavedProductId, setPendingSavedProductId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [imagePreview, setImagePreview] = useState<string>("");

  const { data: creators, isLoading: creatorsLoading, isError: creatorsError, refetch: refetchCreators } = useQuery({
    queryKey: ["admin-creator-options"],
    enabled: open && !creatorMode,
    queryFn: async () => {
      const { data, error } = await supabase.from("creators").select("user_id, brand_name, verified").order("brand_name");
      if (error) throw error;
      return data ?? [];
    },
  });
  const { data: drops, isLoading: dropsLoading, isError: dropsError, refetch: refetchDrops } = useQuery({
    queryKey: ["admin-drop-options"],
    enabled: open && !creatorMode,
    queryFn: async () => {
      const { data, error } = await supabase.from("drops").select("id, title, product_ids").order("drop_date", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const form = useForm<ProductFormValues>({
    resolver: zodResolver(productSchema),
    defaultValues: {
      name: "", slug: "", description: "", price: 0, original_price: "",
      image: "", category: "", category_id: "", sizes: [], badge: "", in_stock: true,
      stock_count: "", creator_id: "", drop_id: "", sku: "",
    },
  });

  useEffect(() => {
    if (open && product) {
      form.reset({
        name: product.name, slug: product.slug || "", description: product.description || "",
        price: product.price, original_price: product.original_price || "",
        image: product.image, category: product.category,
        category_id: product.category_id
          || categories?.find((c) => c.name.toLowerCase() === (product.category || "").toLowerCase())?.id
          || "",
        sizes: product.sizes, badge: product.badge || "", in_stock: product.in_stock,
        stock_count: product.stock_count ?? "",
        creator_id: product.creator_id || "",
        drop_id: drops?.find((d) => (d.product_ids || []).includes(product.id))?.id || "",
        sku: product.sku || "",
      });
      setImagePreview(product.image);
    } else if (open && !pendingSavedProductId) {
      form.reset({
        name: "", slug: "", description: "", price: 0, original_price: "",
        image: "", category: "", category_id: "", sizes: [], badge: "", in_stock: true,
        stock_count: "", creator_id: "", drop_id: "", sku: "",
      });
      setImagePreview("");
    }
  }, [open, product, form, categories, drops, pendingSavedProductId]);

  const watchName = form.watch("name");
  useEffect(() => {
    if (!isEdit && watchName) {
      form.setValue("slug", generateSlug(watchName));
    }
  }, [watchName, isEdit, form]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || uploading) return;
    setUploading(true);
    try {
      const publicUrl = await uploadImage(file, "products");
      form.setValue("image", publicUrl, { shouldValidate: true, shouldDirty: true });
      setImagePreview(publicUrl);
      toast.success("Image uploaded");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed. Check your connection and retry.");
    } finally {
      setUploading(false);
    }
  };

  const clearImage = () => {
    form.setValue("image", "", { shouldValidate: true });
    setImagePreview("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleCategoryChange = (categoryId: string) => {
    const cat = categories?.find((c) => c.id === categoryId);
    if (cat) {
      form.setValue("category", cat.name);
      form.setValue("category_id", cat.id);
    }
  };

  const onSubmit = async (values: ProductFormValues) => {
    if (uploading) {
      toast.error("Wait for the image upload to finish before saving.");
      return;
    }
    if (categoriesLoading || categoriesError || !categories?.length) {
      toast.error("Product categories are not ready. Retry the category list before saving.");
      return;
    }
    if (!creatorMode && (creatorsLoading || creatorsError || dropsLoading || dropsError || !drops)) {
      toast.error("Creator or drop options have not loaded. Retry the options before saving.");
      return;
    }

    const existingId = product?.id ?? pendingSavedProductId;
    const isNewRecord = !existingId;
    const payload: any = {
      name: values.name.trim(),
      slug: values.slug.trim(),
      description: values.description?.trim() || null,
      price: values.price,
      original_price: values.original_price === "" || values.original_price === undefined ? null : Number(values.original_price),
      image: values.image.trim(),
      category: values.category,
      category_id: values.category_id || null,
      sizes: values.sizes,
      badge: values.badge || null,
      in_stock: values.stock_count === 0 ? false : values.in_stock,
    };

    if (values.stock_count !== "" && values.stock_count !== undefined) {
      payload.stock_count = Number(values.stock_count);
    }

    if (!creatorMode) {
      const sku = (values.sku || "").trim().toUpperCase();
      payload.sku = sku || null;
      payload.sku_variants = sku ? Object.fromEntries(values.sizes.map((size) => [size, `${sku}-${size.toUpperCase()}`])) : {};
      payload.creator_id = values.creator_id && values.creator_id !== "house" ? values.creator_id : null;
      if (isNewRecord) {
        payload.status = "approved";
        payload.approved = true;
      }
    }

    if (creatorMode && isNewRecord) {
      if (!user) {
        toast.error("Your creator session expired. Sign in again before submitting.");
        return;
      }
      payload.creator_id = user.id;
      payload.status = "pending";
      payload.approved = false;
    }

    try {
      const { data: saved, error } = existingId
        ? await supabase.from("products").update(payload).eq("id", existingId).select("id").single()
        : await supabase.from("products").insert(payload).select("id").single();

      if (error) {
        if (error.code === "23505") {
          toast.error("That product slug or SKU is already in use. Change it and retry.");
        } else {
          toast.error(`Product could not be saved: ${error.message}`);
        }
        return;
      }

      const savedId = saved?.id ?? existingId;
      if (!savedId) {
        toast.error("The save response did not include a product ID. Refresh the product list before retrying.");
        return;
      }

      if (!creatorMode) {
        // RPC updates the drop's UUID array atomically and keeps a product in at most one drop.
        const targetDropId = values.drop_id && values.drop_id !== "none" ? values.drop_id : null;
        const { error: dropError } = await supabase.rpc("admin_assign_product_to_drop" as any, {
          _product_id: savedId,
          _drop_id: targetDropId,
        } as any);
        if (dropError) {
          setPendingSavedProductId(savedId);
          await Promise.all([
            queryClient.invalidateQueries({ queryKey: ["admin-products"] }),
            queryClient.invalidateQueries({ queryKey: ["products"] }),
          ]);
          toast.error(`Product saved, but drop assignment failed: ${dropError.message}. Retry Save to complete setup.`);
          return;
        }
      }

      setPendingSavedProductId(null);
      toast.success(
        creatorMode
          ? isNewRecord ? "Product submitted for approval!" : "Product updated and resubmitted for review."
          : isNewRecord ? "Product added" : "Product updated"
      );
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["products"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-products"] }),
        queryClient.invalidateQueries({ queryKey: ["my-creator-products"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-drop-products"] }),
        queryClient.invalidateQueries({ queryKey: ["drops"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-drop-options"] }),
        queryClient.invalidateQueries({ queryKey: ["creator-products"] }),
        queryClient.invalidateQueries({ queryKey: ["products", savedId] }),
      ]);
      onOpenChange(false);
    } catch (error) {
      toast.error(error instanceof Error ? `Save failed: ${error.message}` : "Save failed. Check your connection and retry.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) setPendingSavedProductId(null); onOpenChange(next); }}>
      <DialogContent className="bg-card border-border max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-heading text-2xl text-primary">
            {pendingSavedProductId ? "Complete Product Setup" : creatorMode ? (isEdit ? "Edit Product" : "Upload Product") : (isEdit ? "Edit Product" : "Add Product")}
          </DialogTitle>
          <DialogDescription className="text-muted-foreground">
            {pendingSavedProductId
              ? "The product record was saved, but it still needs its drop assignment. Retry below to finish."
              : creatorMode && !isEdit
                ? "Your product will be reviewed by admin before going live."
                : creatorMode && isEdit
                  ? "Changes to a published product return it to admin review."
                  : isEdit ? "Update the product details below." : "Fill in the product details below."}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            {categoriesError && <QueryError message="Categories could not be loaded. Retry before adding a product." onRetry={() => { void refetchCategories(); }} />}
            {!creatorMode && creatorsError && <QueryError message="Creator brand options could not be loaded." onRetry={() => { void refetchCreators(); }} />}
            {!creatorMode && dropsError && <QueryError message="Drop options could not be loaded. Product-to-drop linking is paused until this recovers." onRetry={() => { void refetchDrops(); }} />}
            <FormField control={form.control} name="name" render={({ field }) => (
              <FormItem>
                <FormLabel className="text-foreground">Name</FormLabel>
                <FormControl><Input {...field} className="bg-background border-border" /></FormControl>
                <FormMessage />
              </FormItem>
            )} />

            <FormField control={form.control} name="slug" render={({ field }) => (
              <FormItem>
                <FormLabel className="text-foreground">Slug</FormLabel>
                <FormControl><Input {...field} className="bg-background border-border font-mono text-sm" /></FormControl>
                <FormMessage />
              </FormItem>
            )} />

            <FormField control={form.control} name="description" render={({ field }) => (
              <FormItem>
                <FormLabel className="text-foreground">Description</FormLabel>
                <FormControl><Textarea {...field} rows={3} className="bg-background border-border" /></FormControl>
                <FormMessage />
              </FormItem>
            )} />

            <div className="grid grid-cols-2 gap-4">
              <FormField control={form.control} name="price" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-foreground">Price (KES)</FormLabel>
                  <FormControl><Input type="number" {...field} className="bg-background border-border" /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="original_price" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-foreground">Original Price</FormLabel>
                  <FormControl><Input type="number" placeholder="Optional" {...field} className="bg-background border-border" /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
            </div>

            {/* Image Upload */}
            <FormField control={form.control} name="image" render={({ field }) => (
              <FormItem>
                <FormLabel className="text-foreground">Product Image</FormLabel>
                <div className="space-y-3">
                  {imagePreview ? (
                    <div className="relative group w-full aspect-square max-w-[200px] rounded-lg overflow-hidden border border-border bg-background">
                      <img src={imagePreview} alt="Preview" className="w-full h-full object-cover" />
                      <button type="button" onClick={clearImage}
                        className="absolute top-2 right-2 p-1 rounded-full bg-background/80 text-destructive hover:bg-destructive hover:text-destructive-foreground transition-colors opacity-0 group-hover:opacity-100">
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <button type="button" onClick={() => fileInputRef.current?.click()} disabled={uploading}
                      className="w-full aspect-video max-w-[200px] rounded-lg border-2 border-dashed border-border bg-background hover:border-primary/50 hover:bg-primary/5 transition-colors flex flex-col items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed">
                      {uploading ? (
                        <div className="animate-spin h-6 w-6 border-2 border-primary border-t-transparent rounded-full" />
                      ) : (
                        <>
                          <Upload className="h-6 w-6 text-muted-foreground" />
                          <span className="text-xs text-muted-foreground">Click to upload</span>
                        </>
                      )}
                    </button>
                  )}
                  <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={handleFileUpload} className="hidden" />
                  <div className="flex items-center gap-2">
                    <Button type="button" variant="outline" size="sm" onClick={() => fileInputRef.current?.click()}
                      disabled={uploading} className="border-border text-muted-foreground text-xs">
                      <ImageIcon className="h-3 w-3 mr-1" />
                      {uploading ? "Uploading..." : "Upload Image"}
                    </Button>
                    <span className="text-xs text-muted-foreground">or</span>
                    <Input placeholder="Paste image URL" value={field.value}
                      onChange={(e) => { field.onChange(e.target.value); setImagePreview(e.target.value); }}
                      className="bg-background border-border text-xs h-8 flex-1" />
                  </div>
                </div>
                <FormMessage />
              </FormItem>
            )} />

            <FormField control={form.control} name="category_id" render={({ field }) => (
              <FormItem>
                <FormLabel className="text-foreground">Category</FormLabel>
                <Select onValueChange={(val) => { field.onChange(val); handleCategoryChange(val); }} value={field.value || ""}>
                  <FormControl>
                    <SelectTrigger className="bg-background border-border">
                      <SelectValue placeholder="Select category" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent className="bg-card border-border">
                    {categories?.map((c) => (
                      <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )} />

            <FormField control={form.control} name="sizes" render={() => (
              <FormItem>
                <FormLabel className="text-foreground">Sizes</FormLabel>
                <div className="flex flex-wrap gap-3">
                  {SIZES.map((size) => (
                    <FormField key={size} control={form.control} name="sizes" render={({ field }) => (
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <Checkbox
                          checked={field.value?.includes(size)}
                          onCheckedChange={(checked) => {
                            const current = field.value || [];
                            field.onChange(checked ? [...current, size] : current.filter((s: string) => s !== size));
                          }}
                        />
                        <span className="text-sm text-foreground">{size}</span>
                      </label>
                    )} />
                  ))}
                </div>
                <FormMessage />
              </FormItem>
            )} />

            {!creatorMode && (
              <FormField control={form.control} name="badge" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-foreground">Badge (optional)</FormLabel>
                  <Select onValueChange={(val) => field.onChange(val === "none" ? "" : val)} value={field.value || "none"}>
                    <FormControl>
                      <SelectTrigger className="bg-background border-border">
                        <SelectValue placeholder="None" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent className="bg-card border-border">
                      <SelectItem value="none">None</SelectItem>
                      {BADGES.map((b) => (
                        <SelectItem key={b} value={b}>{b}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )} />
            )}

            <FormField control={form.control} name="stock_count" render={({ field }) => (
              <FormItem>
                <FormLabel className="text-foreground">Stock count</FormLabel>
                <FormControl>
                  <Input type="number" min={0} step={1} placeholder="e.g. 50" className="bg-background border-border" {...field} value={field.value ?? ""} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )} />

            {!creatorMode && (
              <FormField control={form.control} name="sku" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-foreground">Stock code (SKU)</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g. HOODIE-BLK" className="bg-background border-border uppercase" {...field} value={field.value ?? ""} onChange={(e) => field.onChange(e.target.value.toUpperCase())} />
                  </FormControl>
                  <p className="text-xs text-muted-foreground">Optional internal code. Sizes become HOODIE-BLK-S, HOODIE-BLK-M…</p>
                  <FormMessage />
                </FormItem>
              )} />
            )}

            {!creatorMode && (
              <FormField control={form.control} name="creator_id" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-foreground">Brand</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value || "house"}>
                    <FormControl>
                      <SelectTrigger className="bg-background border-border"><SelectValue /></SelectTrigger>
                    </FormControl>
                    <SelectContent className="bg-card border-border">
                      <SelectItem value="house">91 Fitz Original</SelectItem>
                      {creators?.map((c) => (
                        <SelectItem key={c.user_id} value={c.user_id}>{c.brand_name}{c.verified ? " ✓" : ""}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormItem>
              )} />
            )}

            {!creatorMode && (
              <FormField control={form.control} name="drop_id" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-foreground">Drop</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value || "none"}>
                    <FormControl>
                      <SelectTrigger className="bg-background border-border"><SelectValue /></SelectTrigger>
                    </FormControl>
                    <SelectContent className="bg-card border-border">
                      <SelectItem value="none">No drop</SelectItem>
                      {drops?.map((d) => (
                        <SelectItem key={d.id} value={d.id}>{d.title}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormItem>
              )} />
            )}

            <FormField control={form.control} name="in_stock" render={({ field }) => (
              <FormItem className="flex items-center gap-3">
                <FormLabel className="text-foreground mt-0">In Stock</FormLabel>
                <FormControl>
                  <Switch checked={field.value} onCheckedChange={field.onChange} />
                </FormControl>
              </FormItem>
            )} />

            <div className="flex justify-end gap-3 pt-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}
                className="border-border text-muted-foreground">Cancel</Button>
              <Button type="submit" disabled={form.formState.isSubmitting}
                className="bg-primary text-primary-foreground font-display font-bold uppercase tracking-wider hover:bg-primary/90">
                {form.formState.isSubmitting ? "Saving..." : pendingSavedProductId ? "Retry Drop Assignment" : creatorMode && !isEdit ? "Submit for Review" : isEdit ? "Update" : "Add Product"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
