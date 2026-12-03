import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { formatPrice } from "@/hooks/use-products";
import { Button } from "@/components/ui/button";
import { Plus, Edit, Trash2, Check, X } from "lucide-react";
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
  const [actingProduct, setActingProduct] = useState<string | null>(null);

  // Fetch ALL products (admin RLS gives full access)
  const { data: products, isLoading, isError, refetch } = useQuery({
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

  const filtered = products?.filter((p: any) => {
    if (tab === "all") return true;
    const status = p.status || (p.approved ? "approved" : "pending");
    return status === tab;
  });

  const pendingCount = products?.filter((p: any) => (p.status || (p.approved ? "approved" : "pending")) === "pending").length ?? 0;

  const handleModeration = async (id: string, status: "approved" | "rejected") => {
    if (actingProduct) return;
    setActingProduct(id);
    try {
      const { data, error } = await supabase
        .from("products")
        .update({ status: status as any, approved: status === "approved" })
        .eq("id", id)
        .eq("status", "pending" as any)
        .select("id")
        .maybeSingle();
      if (error) throw error;
      if (!data) {
        toast.error("This product is no longer pending. Refresh the list before taking another action.");
        await queryClient.invalidateQueries({ queryKey: ["admin-products"] });
        return;
      }
      logAdminAction(status === "approved" ? "product.approved" : "product.rejected", id);
      toast.success(status === "approved" ? "Product approved and published" : "Product rejected");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin-products"] }),
        queryClient.invalidateQueries({ queryKey: ["products"] }),
        queryClient.invalidateQueries({ queryKey: ["my-creator-products"] }),
      ]);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Product moderation failed. Try again.");
    } finally {
      setActingProduct(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      const { error } = await supabase.from("products").delete().eq("id", deleteTarget.id);
      if (error) throw error;
      logAdminAction("product.deleted", deleteTarget.id);
      toast.success("Product deleted");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin-products"] }),
        queryClient.invalidateQueries({ queryKey: ["products"] }),
        queryClient.invalidateQueries({ queryKey: ["my-creator-products"] }),
        queryClient.invalidateQueries({ queryKey: ["drops"] }),
      ]);
      setDeleteTarget(null);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Product could not be deleted. Try again.");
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
      <div className="flex items-center justify-between mb-6">
        <h1 className="font-heading text-4xl text-gold-gradient">Products</h1>
        <Button onClick={openAdd} className="bg-primary text-primary-foreground font-display font-bold uppercase tracking-wider hover:bg-primary/90">
          <Plus className="h-4 w-4 mr-2" /> Add Product
        </Button>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 mb-4">
        {tabs.map((t) => (
          <button
            key={t.value}
            onClick={() => setTab(t.value)}
            className={`px-4 py-2 text-xs font-display font-bold uppercase tracking-wider rounded-lg transition-colors ${
              tab === t.value ? "bg-primary text-primary-foreground" : "bg-card border border-border text-muted-foreground hover:text-foreground"
            }`}
          >
            {t.label}
            {t.count !== undefined && t.count > 0 && (
              <span className="ml-1.5 bg-destructive text-destructive-foreground text-[10px] rounded-full px-1.5 py-0.5">{t.count}</span>
            )}
          </button>
        ))}
      </div>

      {isError && <div className="mb-4"><QueryError message="Products could not be loaded. The list may be out of date; no empty state has been assumed." onRetry={() => { void refetch(); }} /></div>}

      <div className="bg-card border border-border rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-border">
                <th className="text-left p-4 text-xs font-display uppercase tracking-wider text-muted-foreground">Product</th>
                <th className="text-left p-4 text-xs font-display uppercase tracking-wider text-muted-foreground">Category</th>
                <th className="text-left p-4 text-xs font-display uppercase tracking-wider text-muted-foreground">Price</th>
                <th className="text-left p-4 text-xs font-display uppercase tracking-wider text-muted-foreground">Status</th>
                <th className="text-left p-4 text-xs font-display uppercase tracking-wider text-muted-foreground">Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr><td colSpan={5} className="p-4 text-muted-foreground text-center">Loading...</td></tr>
              ) : isError ? (
                <tr><td colSpan={5} className="p-4 text-muted-foreground text-center">Retry loading products above.</td></tr>
              ) : !filtered?.length ? (
                <tr><td colSpan={5} className="p-4 text-muted-foreground text-center">No products found</td></tr>
              ) : (
                filtered.map((product: any) => {
                  const status = product.status || (product.approved ? "approved" : "pending");
                  return (
                    <tr key={product.id} className="border-b border-border/50 hover:bg-surface-elevated transition-colors">
                      <td className="p-4">
                        <div className="flex items-center gap-3">
                          <img src={product.image} alt={product.name} className="w-10 h-10 rounded object-cover" />
                          <div>
                            <span className="text-sm font-medium text-foreground">{product.name}</span>
                            {product.creator_id && <p className="text-xs text-muted-foreground">Creator product</p>}
                          </div>
                        </div>
                      </td>
                      <td className="p-4 text-sm text-muted-foreground">{product.category}</td>
                      <td className="p-4 text-sm text-primary font-display font-bold">{formatPrice(product.price)}</td>
                      <td className="p-4">
                        <span className={`text-xs font-display font-bold uppercase tracking-wider px-2 py-1 rounded ${statusColor(status)}`}>
                          {status}
                        </span>
                      </td>
                      <td className="p-4">
                        <div className="flex gap-1">
                          {status === "pending" && (
                            <>
                              <button onClick={() => handleModeration(product.id, "approved")} disabled={!!actingProduct}
                                className="p-1.5 rounded text-success hover:bg-success/10 transition-colors disabled:opacity-40" title="Approve" aria-label={`Approve ${product.name}`}>
                                <Check className="h-4 w-4" />
                              </button>
                              <button onClick={() => handleModeration(product.id, "rejected")} disabled={!!actingProduct}
                                className="p-1.5 rounded text-destructive hover:bg-destructive/10 transition-colors disabled:opacity-40" title="Reject" aria-label={`Reject ${product.name}`}>
                                <X className="h-4 w-4" />
                              </button>
                            </>
                          )}
                          <button onClick={() => openEdit(product)} aria-label={`Edit ${product.name}`}
                            className="p-1.5 rounded text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors">
                            <Edit className="h-4 w-4" />
                          </button>
                          <button onClick={() => setDeleteTarget({ id: product.id, name: product.name })} aria-label={`Delete ${product.name}`}
                            className="p-1.5 rounded text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors">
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

      <ProductFormDialog open={formOpen} onOpenChange={setFormOpen} product={editProduct} />
      <DeleteConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Delete Product"
        description={`Are you sure you want to delete "${deleteTarget?.name}"? This action cannot be undone.`}
        onConfirm={handleDelete}
        loading={deleting}
      />
    </div>
  );
}
