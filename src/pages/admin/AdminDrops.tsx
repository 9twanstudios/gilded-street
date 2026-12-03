import { useState } from "react";
import { useDrops, useCreateDrop, useUpdateDrop, useDeleteDrop, Drop } from "@/hooks/use-drops";
import { generateSlug } from "@/hooks/use-products";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { DeleteConfirmDialog } from "@/components/admin/DeleteConfirmDialog";
import { Plus, Pencil, Trash2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Checkbox } from "@/components/ui/checkbox";
import { MediaUploader } from "@/components/shared/MediaUploader";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { QueryError } from "@/components/QueryError";

export default function AdminDrops() {
  const { data: drops, isLoading: dropsLoading, isError: dropsError, refetch: refetchDrops } = useDrops();
  const createDrop = useCreateDrop();
  const updateDrop = useUpdateDrop();
  const deleteDrop = useDeleteDrop();
  const {
    data: products,
    isLoading: productsLoading,
    isError: productsError,
    refetch: refetchProducts,
  } = useQuery({
    queryKey: ["admin-drop-products"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("products")
        .select("id,name,image,status,approved")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const [editDrop, setEditDrop] = useState<Drop | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [coverUploading, setCoverUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pendingSavedDropId, setPendingSavedDropId] = useState<string | null>(null);

  const [form, setForm] = useState({
    title: "", slug: "", description: "", cover_image: "", drop_date: "", active: true, product_ids: [] as string[],
  });

  const optionsReady = !dropsLoading && !dropsError && !productsLoading && !productsError && !!drops && !!products;
  const optionsFailed = dropsError || productsError;

  const resetForm = () => {
    setEditDrop(null);
    setPendingSavedDropId(null);
    setForm({ title: "", slug: "", description: "", cover_image: "", drop_date: "", active: true, product_ids: [] });
  };

  const openNew = () => {
    resetForm();
    setIsOpen(true);
  };

  const openEdit = (drop: Drop) => {
    setPendingSavedDropId(null);
    setEditDrop(drop);
    setForm({
      title: drop.title,
      slug: drop.slug,
      description: drop.description || "",
      cover_image: drop.cover_image || "",
      drop_date: drop.drop_date ? (() => {
        const date = new Date(drop.drop_date);
        return Number.isNaN(date.getTime())
          ? ""
          : new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
      })() : "",
      active: drop.active,
      product_ids: [...(drop.product_ids || [])],
    });
    setIsOpen(true);
  };

  const handleDialogChange = (nextOpen: boolean) => {
    if (!nextOpen && (coverUploading || saving)) {
      toast.error(coverUploading ? "Wait for the drop cover upload to finish before closing." : "Wait for the drop save to finish.");
      return;
    }
    setIsOpen(nextOpen);
    // When assignment failed after the drop row saved, keep the draft ID until
    // the operator reopens that record from the list, avoiding duplicate creates.
    if (!nextOpen && !pendingSavedDropId) resetForm();
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving || coverUploading) return;
    if (!optionsReady) {
      toast.error("Drop or product options have not loaded. Retry them before saving to avoid losing product assignments.");
      return;
    }

    const title = form.title.trim();
    if (!title) {
      toast.error("Title is required");
      return;
    }
    const slug = (form.slug.trim() || generateSlug(title)).toLowerCase();
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
      toast.error("Use a valid slug with lowercase letters, numbers and single dashes.");
      return;
    }
    const parsed = form.drop_date ? new Date(form.drop_date) : null;
    if (!parsed || Number.isNaN(parsed.getTime())) {
      toast.error("Please pick a valid drop date and time");
      return;
    }

    // Avoid silently placing one product in multiple drops.
    const assignedElsewhere = new Set(
      (drops ?? [])
        .filter((drop) => drop.id !== editDrop?.id)
        .flatMap((drop) => drop.product_ids || [])
    );
    const conflicts = form.product_ids.filter((productId) => assignedElsewhere.has(productId));
    if (conflicts.length) {
      const names = (products ?? []).filter((product) => conflicts.includes(product.id)).map((product) => product.name);
      toast.error(`Remove ${names.join(", ") || "the selected product"} from its current drop before assigning it here.`);
      return;
    }

    const validProductIds = new Set((products ?? []).map((product) => product.id));
    if (form.product_ids.some((productId) => !validProductIds.has(productId))) {
      toast.error("One or more selected products are no longer available. Refresh the product list and retry.");
      return;
    }

    const payload = {
      title,
      slug,
      description: form.description.trim(),
      cover_image: form.cover_image || null,
      drop_date: parsed.toISOString(),
      active: form.active,
      product_ids: form.product_ids,
    };

    setSaving(true);
    try {
      const { product_ids: selectedProductIds, ...dropMetadata } = payload;
      const existingId = editDrop?.id ?? pendingSavedDropId;
      let savedDropId = existingId;

      if (existingId) {
        await updateDrop.mutateAsync({ id: existingId, ...dropMetadata });
      } else {
        // Create the drop with an empty product array first; the admin RPC assigns
        // the selected products atomically and is safe to retry without duplicate drops.
        savedDropId = await createDrop.mutateAsync({ ...payload, product_ids: [] });
      }

      if (!savedDropId) throw new Error("The save did not return a drop ID.");
      const { error: assignmentError } = await supabase.rpc("admin_replace_drop_products" as any, {
        _drop_id: savedDropId,
        _product_ids: selectedProductIds,
      } as any);

      if (assignmentError) {
        setPendingSavedDropId(savedDropId);
        await refetchDrops();
        toast.error(`Drop saved, but product assignment failed: ${assignmentError.message}. Retry to finish setup.`);
        return;
      }

      setPendingSavedDropId(null);
      toast.success(existingId ? "Drop updated" : "Drop created");
      await queryClientInvalidate();
      setIsOpen(false);
      resetForm();
    } catch (error) {
      toast.error(error instanceof Error ? `Failed to save drop: ${error.message}` : "Failed to save drop. Retry.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteId || deleteDrop.isPending) return;
    try {
      await deleteDrop.mutateAsync(deleteId);
      toast.success("Drop deleted");
      setDeleteId(null);
    } catch (error) {
      toast.error(error instanceof Error ? `Drop was not deleted: ${error.message}` : "Drop was not deleted. Retry.");
    }
  };

  const queryClientInvalidate = async () => {
    // Mutations in use-drops already invalidate the public drop query; refresh product options too.
    await refetchProducts();
  };

  return (
    <div>
      <div className="mb-6 flex items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-4xl text-gold-gradient">Drops</h1>
          <p className="mt-1 text-xs text-muted-foreground">Manage capsule dates, visibility and product assignments.</p>
        </div>
        <Dialog open={isOpen} onOpenChange={handleDialogChange}>
          <DialogTrigger asChild>
            <Button onClick={openNew} className="bg-primary text-primary-foreground font-display font-bold uppercase tracking-wider hover:bg-gold-dark">
              <Plus className="mr-2 h-4 w-4" /> New Drop
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg border-border bg-card">
            <DialogHeader>
              <DialogTitle className="font-heading text-2xl text-foreground">{pendingSavedDropId ? "Complete" : editDrop ? "Edit" : "New"} Drop</DialogTitle>
            </DialogHeader>
            {optionsFailed && (
              <div className="space-y-2 rounded-lg border border-border p-3">
                {dropsError && <QueryError message="Drop records could not be loaded." onRetry={() => { void refetchDrops(); }} />}
                {productsError && <QueryError message="Products could not be loaded. Existing assignments are protected until the product list recovers." onRetry={() => { void refetchProducts(); }} />}
              </div>
            )}
            <form onSubmit={handleSubmit} className="space-y-4">
              <Input placeholder="Title" value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value, slug: generateSlug(event.target.value) })} required className="border-border bg-surface" />
              <Input placeholder="Slug" value={form.slug} onChange={(event) => setForm({ ...form, slug: event.target.value })} className="border-border bg-surface" />
              <Textarea placeholder="Description" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} className="border-border bg-surface" rows={3} />
              <MediaUploader
                value={form.cover_image}
                onChange={(url) => setForm((current) => ({ ...current, cover_image: url }))}
                onUploadingChange={setCoverUploading}
                folder="drops"
                label="Drop cover"
              />
              <div>
                <p className="mb-2 text-xs font-display uppercase tracking-wider text-muted-foreground">
                  Merch in this drop ({form.product_ids.length})
                </p>
                {productsLoading ? (
                  <p className="text-xs text-muted-foreground" role="status">Loading products…</p>
                ) : productsError ? (
                  <p className="text-xs text-destructive">Product selection is unavailable until the list is reloaded.</p>
                ) : (
                  <div className="max-h-44 space-y-1 overflow-y-auto rounded border border-border p-2">
                    {(products ?? []).map((product) => {
                      const assignedElsewhere = (drops ?? []).some((drop) => drop.id !== editDrop?.id && (drop.product_ids || []).includes(product.id));
                      const selected = form.product_ids.includes(product.id);
                      return (
                        <label key={product.id} className={`flex items-center gap-2 text-sm ${assignedElsewhere && !selected ? "cursor-not-allowed opacity-50" : "cursor-pointer"}`}>
                          <Checkbox
                            checked={selected}
                            disabled={assignedElsewhere && !selected}
                            onCheckedChange={(checked) => setForm((current) => ({
                              ...current,
                              product_ids: checked
                                ? Array.from(new Set([...current.product_ids, product.id]))
                                : current.product_ids.filter((id) => id !== product.id),
                            }))}
                          />
                          <img src={product.image} alt="" className="h-7 w-7 rounded object-cover" />
                          <span className="min-w-0 flex-1 truncate">{product.name}</span>
                          {assignedElsewhere && <span className="text-[10px] text-muted-foreground">In another drop</span>}
                          {(product.status !== "approved" || !product.approved) && <span className="text-[10px] text-muted-foreground">Not approved</span>}
                        </label>
                      );
                    })}
                    {!products?.length && <p className="p-2 text-xs text-muted-foreground">No products found.</p>}
                  </div>
                )}
              </div>
              <Input type="datetime-local" value={form.drop_date} onChange={(event) => setForm({ ...form, drop_date: event.target.value })} required className="border-border bg-surface" />
              <div className="flex items-center gap-2">
                <Switch checked={form.active} onCheckedChange={(checked) => setForm({ ...form, active: checked })} />
                <span className="text-sm text-foreground">Active</span>
              </div>
              <Button type="submit" disabled={!optionsReady || saving || coverUploading} className="w-full bg-primary text-primary-foreground font-display font-bold uppercase tracking-wider hover:bg-gold-dark">
                {coverUploading ? "Uploading cover…" : saving ? "Saving…" : pendingSavedDropId ? "Retry Product Assignment" : editDrop ? "Update Drop" : "Create Drop"}
              </Button>
              {pendingSavedDropId && <p className="text-xs text-destructive">The drop record exists, but its product links still need to be saved. Keep this dialog open and retry.</p>}
              <p className="text-[10px] text-muted-foreground">Products assigned to another drop must first be removed from that drop. Pending/rejected creator listings are shown but cannot appear in the public catalogue.</p>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {dropsError ? (
        <div className="rounded-lg border border-border bg-card">
          <QueryError message="Drops could not be loaded. The empty list is hidden until the query succeeds." onRetry={() => { void refetchDrops(); }} />
        </div>
      ) : dropsLoading ? (
        <p className="text-muted-foreground" role="status">Loading drops…</p>
      ) : (
        <div className="overflow-hidden rounded-lg border border-border bg-card">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border">
                  <th className="p-4 text-left text-xs font-display uppercase tracking-wider text-muted-foreground">Title</th>
                  <th className="p-4 text-left text-xs font-display uppercase tracking-wider text-muted-foreground">Date</th>
                  <th className="p-4 text-left text-xs font-display uppercase tracking-wider text-muted-foreground">Status</th>
                  <th className="p-4 text-right text-xs font-display uppercase tracking-wider text-muted-foreground">Actions</th>
                </tr>
              </thead>
              <tbody>
                {drops?.length ? drops.map((drop) => (
                  <tr key={drop.id} className="border-b border-border/50 transition-colors hover:bg-surface-elevated">
                    <td className="p-4 text-sm font-medium text-foreground">{drop.title}</td>
                    <td className="p-4 text-sm text-muted-foreground">{new Date(drop.drop_date).toLocaleDateString()}</td>
                    <td className="p-4">
                      <span className={`rounded px-2 py-1 text-xs font-display font-bold uppercase tracking-wider ${drop.active ? "bg-success/10 text-success" : "bg-muted text-muted-foreground"}`}>
                        {drop.active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="p-4 text-right">
                      <div className="flex justify-end gap-2">
                        <Button type="button" size="sm" variant="ghost" onClick={() => openEdit(drop)} disabled={!optionsReady}><Pencil className="h-4 w-4" /></Button>
                        <Button type="button" size="sm" variant="ghost" onClick={() => setDeleteId(drop.id)} className="text-destructive" disabled={deleteDrop.isPending}><Trash2 className="h-4 w-4" /></Button>
                      </div>
                    </td>
                  </tr>
                )) : (
                  <tr><td colSpan={4} className="p-8 text-center text-sm text-muted-foreground">No drops yet.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <DeleteConfirmDialog
        open={!!deleteId}
        onOpenChange={(open) => !open && !deleteDrop.isPending && setDeleteId(null)}
        onConfirm={handleDelete}
        loading={deleteDrop.isPending}
        title="Delete Drop"
        description="This permanently deletes the drop, but does not delete the products themselves."
      />
    </div>
  );
}
