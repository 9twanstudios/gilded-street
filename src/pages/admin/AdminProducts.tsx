import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { formatPrice } from "@/hooks/use-products";
import { useCreatorMap } from "@/hooks/use-creators";
import { Button } from "@/components/ui/button";
import { Plus, Edit, Trash2, Check, X, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { ProductFormDialog } from "@/components/admin/ProductFormDialog";
import { DeleteConfirmDialog } from "@/components/admin/DeleteConfirmDialog";
import { logAdminAction } from "@/lib/admin-audit";
import { QueryError } from "@/components/QueryError";

type TabFilter = "all" | "pending" | "approved" | "rejected";

export default function AdminProducts() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<TabFilter>("all");
  const [formOpen, setFormOpen] = useState(false);
  const [editProduct, setEditProduct] = useState<any>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [actingId, setActingId] = useState<string | null>(null);
  const { data: creatorMap } = useCreatorMap();

  const {
    data: products,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["admin-products"],
    refetchInterval: 15000,
    refetchOnWindowFocus: true,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("products")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const filtered = products?.filter((product: any) => {
    if (tab === "all") return true;
    const status = product.status || (product.approved ? "approved" : "pending");
    return status === tab;
  });

  const pendingCount = products?.filter(
    (product: any) => (product.status || (product.approved ? "approved" : "pending")) === "pending"
  ).length ?? 0;

  const reviewProduct = async (id: string, decision: "approved" | "rejected") => {
    if (actingId) return;
    setActingId(id);
    try {
      const { data, error } = await supabase
        .from("products")
        .update({ status: decision as any, approved: decision === "approved" })
        .eq("id", id)
        .eq("status", "pending" as any)
        .select("id")
        .maybeSingle();
      if (error) throw error;
      if (!data) throw new Error("This listing is no longer pending. Refresh the queue and check its current status.");

      await logAdminAction(decision === "approved" ? "product.approved" : "product.rejected", id);
      toast.success(decision === "approved" ? "Product approved" : "Product rejected");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin-products"] }),
        queryClient.invalidateQueries({ queryKey: ["products"] }),
        queryClient.invalidateQueries({ queryKey: ["creator-products"] }),
        queryClient.invalidateQueries({ queryKey: ["my-creator-products"] }),
      ]);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The product decision could not be saved. Retry.");
    } finally {
      setActingId(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      // The database function removes drop-array references and deletes the row in one transaction.
      const { error } = await supabase.rpc("admin_delete_product" as any, {
        _product_id: deleteTarget.id,
      } as any);
      if (error) throw error;

      toast.success("Product deleted");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin-products"] }),
        queryClient.invalidateQueries({ queryKey: ["products"] }),
        queryClient.invalidateQueries({ queryKey: ["drops"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-drop-options"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-drop-products"] }),
      ]);
      setDeleteTarget(null);
    } catch (error) {
      toast.error(error instanceof Error
        ? `Product was not deleted: ${error.message}`
        : "Product was not deleted. Check its order history and retry.");
    } finally {
      setDeleting(false);
    }
  };

  const openEdit = (product: any) => { setEditProduct(product); setFormOpen(true); };
  const openAdd = () => { setEditProduct(null); setFormOpen(true); };

  const statusColor = (status: string) => {
    switch (status) {
      case "approved": return "bg-success/10 text-success";
      case "rejected": return "bg-destructive/20 text-destructive";
      default: return "bg-primary/10 text-primary";
    }
  };

  const tabs: { label: string; value: TabFilter; count?: number }[] = [
    { label: "All", value: "all" },
    { label: "Pending", value: "pending", count: pendingCount },
    { label: "Approved", value: "approved" },
    { label: "Rejected", value: "rejected" },
  ];

  return (
    <div>
      <div className="mb-6 flex items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-4xl text-gold-gradient">Products</h1>
          <p className="mt-1 text-xs text-muted-foreground">Catalog, creator submissions, availability and drop placement.</p>
        </div>
        <Button onClick={openAdd} className="bg-primary text-primary-foreground font-display font-bold uppercase tracking-wider hover:bg-primary/90">
          <Plus className="mr-2 h-4 w-4" /> Add Product
        </Button>
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        {tabs.map((item) => (
          <button
            key={item.value}
            type="button"
            aria-pressed={tab === item.value}
            onClick={() => setTab(item.value)}
            className={`rounded-lg px-4 py-2 text-xs font-display font-bold uppercase tracking-wider transition-colors ${
              tab === item.value ? "bg-primary text-primary-foreground" : "border border-border bg-card text-muted-foreground hover:text-foreground"
            }`}
          >
            {item.label}
            {item.count !== undefined && item.count > 0 && (
              <span className="ml-1.5 rounded-full bg-destructive px-1.5 py-0.5 text-[10px] text-destructive-foreground">{item.count}</span>
            )}
          </button>
        ))}
      </div>

      {isError ? (
        <div className="rounded-lg border border-border bg-card">
          <QueryError message="The product catalog could not be loaded. The empty state is hidden so you do not mistake a failed query for an empty catalog." onRetry={() => { void refetch(); }} />
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-border bg-card">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border">
                  <th className="p-4 text-left text-xs font-display uppercase tracking-wider text-muted-foreground">Product</th>
                  <th className="p-4 text-left text-xs font-display uppercase tracking-wider text-muted-foreground">Category</th>
                  <th className="p-4 text-left text-xs font-display uppercase tracking-wider text-muted-foreground">Price</th>
                  <th className="p-4 text-left text-xs font-display uppercase tracking-wider text-muted-foreground">Status</th>
                  <th className="p-4 text-left text-xs font-display uppercase tracking-wider text-muted-foreground">Actions</th>
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  <tr><td colSpan={5} className="p-8 text-center text-sm text-muted-foreground">Loading products…</td></tr>
                ) : !filtered?.length ? (
                  <tr><td colSpan={5} className="p-8 text-center text-sm text-muted-foreground">No products in this view.</td></tr>
                ) : (
                  filtered.map((product: any) => {
                    const status = product.status || (product.approved ? "approved" : "pending");
                    const creatorName = product.creator_id ? creatorMap?.[product.creator_id]?.brand_name : null;
                    const isActing = actingId === product.id;
                    return (
                      <tr key={product.id} className="border-b border-border/50 transition-colors hover:bg-surface-elevated">
                        <td className="p-4">
                          <div className="flex items-center gap-3">
                            {product.image ? (
                              <img src={product.image} alt={product.name} loading="lazy" className="h-10 w-10 rounded bg-surface object-cover" />
                            ) : (
                              <div className="h-10 w-10 rounded bg-surface" aria-label="No product image" />
                            )}
                            <div className="min-w-0">
                              <span className="block truncate text-sm font-medium text-foreground">{product.name}</span>
                              {product.creator_id && <p className="text-xs text-muted-foreground">{creatorName || "Creator listing"}</p>}
                              {!product.image && <p className="text-xs text-destructive">Image missing</p>}
                            </div>
                          </div>
                        </td>
                        <td className="p-4 text-sm text-muted-foreground">{product.category}</td>
                        <td className="p-4 text-sm font-display font-bold text-primary">{formatPrice(product.price)}</td>
                        <td className="p-4">
                          <span className={`rounded px-2 py-1 text-xs font-display font-bold uppercase tracking-wider ${statusColor(status)}`}>{status}</span>
                        </td>
                        <td className="p-4">
                          <div className="flex gap-1">
                            {status === "pending" && (
                              <>
                                <button type="button" disabled={!!actingId} onClick={() => { void reviewProduct(product.id, "approved"); }}
                                  className="rounded p-1.5 text-success transition-colors hover:bg-success/10 disabled:opacity-40" title="Approve product" aria-label={`Approve ${product.name}`}>
                                  {isActing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                                </button>
                                <button type="button" disabled={!!actingId} onClick={() => { void reviewProduct(product.id, "rejected"); }}
                                  className="rounded p-1.5 text-destructive transition-colors hover:bg-destructive/10 disabled:opacity-40" title="Reject product" aria-label={`Reject ${product.name}`}>
                                  <X className="h-4 w-4" />
                                </button>
                              </>
                            )}
                            <button type="button" disabled={!!actingId || deleting} onClick={() => openEdit(product)}
                              className="rounded p-1.5 text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary disabled:opacity-40" title="Edit product" aria-label={`Edit ${product.name}`}>
                              <Edit className="h-4 w-4" />
                            </button>
                            <button type="button" disabled={!!actingId || deleting} onClick={() => setDeleteTarget({ id: product.id, name: product.name })}
                              className="rounded p-1.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive disabled:opacity-40" title="Delete product" aria-label={`Delete ${product.name}`}>
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ProductFormDialog open={formOpen} onOpenChange={setFormOpen} product={editProduct} />
      <DeleteConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && !deleting && setDeleteTarget(null)}
        title="Delete Product"
        description={`Delete "${deleteTarget?.name}"? Drop references will be removed in the same database transaction. Products referenced by protected order history may be blocked from deletion.`}
        onConfirm={handleDelete}
        loading={deleting}
      />
    </div>
  );
}
