import { useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useWallet, useLedger, formatKES } from "@/hooks/use-wallet";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Package, DollarSign, TrendingUp, Plus, Upload, Store, Loader2, Pencil } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";
import { formatPrice } from "@/hooks/use-products";
import { ProductFormDialog } from "@/components/admin/ProductFormDialog";
import { EmptyState } from "@/components/store/EmptyState";
import SEO from "@/components/SEO";
import { QueryError } from "@/components/QueryError";

export default function CreatorDashboard() {
  const { user, isCreator, isAdmin, loading: authLoading } = useAuth();
  const { data: wallet } = useWallet();
  const { data: ledger } = useLedger(user?.id);
  const [formOpen, setFormOpen] = useState(false);
  const [editProduct, setEditProduct] = useState<any>(null);

  const { data: myProducts, isLoading: productsLoading, isError: productsError, refetch: refetchProducts } = useQuery({
    queryKey: ["my-creator-products", user?.id],
    queryFn: async () => {
      if (!user) return [];
      const { data, error } = await supabase
        .from("products")
        .select("*")
        .eq("creator_id", user.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  const { data: creatorProfile, isLoading: creatorProfileLoading, isError: creatorProfileError, refetch: refetchCreatorProfile } = useQuery({
    queryKey: ["my-creator-profile", user?.id],
    queryFn: async () => {
      if (!user) return null;
      const { data, error } = await supabase.from("creators").select("*").eq("user_id", user.id).maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  if (authLoading) {
    return (
      <div className="container flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-primary" aria-label="Loading creator access" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="container py-8 text-center">
        <p className="text-muted-foreground">Sign in to access creator dashboard</p>
        <Button asChild className="mt-4 bg-primary text-primary-foreground font-display font-bold uppercase tracking-wider hover:bg-gold-dark">
          <Link to="/auth/sign-in">Sign In</Link>
        </Button>
      </div>
    );
  }

  if (!isCreator && !isAdmin && creatorProfileLoading) {
    return (
      <div className="container flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-primary" aria-label="Checking creator access" />
      </div>
    );
  }

  const canManageCreatorStore = isCreator || isAdmin;

  if (!canManageCreatorStore) {
    return (
      <div className="container max-w-xl py-16 text-center">
        <SEO title="Creator Studio | 91 Fitz" description="Apply to sell your work through 91 Fitz." noindex />
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full border border-primary/30 bg-primary/10 text-primary">
          <Store className="h-7 w-7" />
        </div>
        <h1 className="font-heading text-3xl text-gold-gradient">Creator Studio</h1>
        <p className="mx-auto mt-3 max-w-md text-sm text-muted-foreground">
          Creator publishing tools are available to approved creators. Apply to open your storefront and manage your listings.
        </p>
        <Button asChild className="mt-6 bg-primary text-primary-foreground font-display font-bold uppercase tracking-wider">
          <Link to="/onboarding/creator">Apply as a Creator</Link>
        </Button>
      </div>
    );
  }

  const totalEarnings = ledger?.filter((e: any) => e.type === "deposit" && e.status === "completed").reduce((s: number, e: any) => s + e.amount, 0) ?? 0;

  const statusColor = (status: string) => {
    switch (status) {
      case "approved": return "bg-success/10 text-success";
      case "rejected": return "bg-destructive/20 text-destructive";
      default: return "bg-primary/10 text-primary";
    }
  };

  const openUpload = () => {
    setEditProduct(null);
    setFormOpen(true);
  };

  return (
    <div className="container py-8">
      <SEO title="Creator Dashboard | 91 Fitz" description="Manage your products and earnings." noindex />
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="font-heading text-5xl text-gold-gradient">Creator Dashboard</h1>
          {creatorProfile && (
            <p className="text-muted-foreground text-sm mt-1 font-display">
              {creatorProfile.brand_name}
              {creatorProfile.verified && <span className="ml-2 text-primary">✓ Verified</span>}
            </p>
          )}
        </div>
        <Button onClick={openUpload} className="bg-primary text-primary-foreground font-display font-bold uppercase tracking-wider hover:bg-primary/90">
          <Plus className="h-4 w-4 mr-2" /> Upload Product
        </Button>
      </div>

      {creatorProfileError && (
        <div className="mb-6 rounded-lg border border-border bg-card p-3">
          <QueryError message="Your creator profile details could not be loaded. Product management remains available, but your storefront details may be incomplete." onRetry={() => { void refetchCreatorProfile(); }} />
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="bg-card border border-border rounded-lg p-5">
          <DollarSign className="h-5 w-5 text-primary mb-2" />
          <p className="text-primary font-heading text-3xl">{formatKES(wallet?.balance ?? 0)}</p>
          <p className="text-muted-foreground text-sm font-display uppercase tracking-wider mt-1">Wallet Balance</p>
        </motion.div>
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="bg-card border border-border rounded-lg p-5">
          <TrendingUp className="h-5 w-5 text-success mb-2" />
          <p className="text-success font-heading text-3xl">{formatKES(totalEarnings)}</p>
          <p className="text-muted-foreground text-sm font-display uppercase tracking-wider mt-1">Total Earnings</p>
        </motion.div>
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="bg-card border border-border rounded-lg p-5">
          <Package className="h-5 w-5 text-primary mb-2" />
          <p className="text-primary font-heading text-3xl">{productsLoading ? "…" : productsError ? "—" : myProducts?.length ?? 0}</p>
          <p className="text-muted-foreground text-sm font-display uppercase tracking-wider mt-1">Products</p>
        </motion.div>
      </div>

      <div className="bg-card border border-border rounded-lg overflow-hidden">
        <div className="p-5 border-b border-border flex justify-between items-center">
          <h2 className="font-display font-bold uppercase tracking-wider text-foreground">My Products</h2>
        </div>
        {productsError ? (
          <QueryError
            message="Your listings could not be loaded. This is not an empty product catalogue; retry before uploading duplicates."
            onRetry={() => { void refetchProducts(); }}
          />
        ) : productsLoading ? (
          <div className="space-y-3 p-5" role="status" aria-label="Loading creator products">
            {Array.from({ length: 3 }).map((_, index) => <div key={index} className="h-14 animate-pulse rounded bg-surface" />)}
          </div>
        ) : !myProducts?.length ? (
          <EmptyState
            icon={Upload}
            title="No products yet"
            description="Upload your first product and start selling on 91 Fitz"
            actionLabel="Upload Product"
            onAction={openUpload}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border">
                  <th className="p-4 text-left text-xs font-display uppercase tracking-wider text-muted-foreground">Name</th>
                  <th className="p-4 text-left text-xs font-display uppercase tracking-wider text-muted-foreground">Price</th>
                  <th className="p-4 text-left text-xs font-display uppercase tracking-wider text-muted-foreground">Status</th>
                  <th className="p-4 text-right text-xs font-display uppercase tracking-wider text-muted-foreground">Action</th>
                </tr>
              </thead>
              <tbody>
                {myProducts.map((p: any) => (
                  <tr key={p.id} className="border-b border-border/50 transition-colors hover:bg-surface-elevated">
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        <img src={p.image} alt={p.name} loading="lazy" className="h-10 w-10 rounded bg-surface object-cover" />
                        <div className="min-w-0">
                          <span className="block truncate text-sm font-medium text-foreground">{p.name}</span>
                          {p.stock_count !== null && p.stock_count !== undefined && <span className="text-xs text-muted-foreground">{p.stock_count} in stock</span>}
                        </div>
                      </div>
                    </td>
                    <td className="p-4 text-sm font-display font-bold text-primary">{formatPrice(p.price)}</td>
                    <td className="p-4">
                      <span className={`rounded px-2 py-1 text-xs font-display font-bold uppercase tracking-wider ${statusColor(p.status || (p.approved ? "approved" : "pending"))}`}>
                        {p.status || (p.approved ? "Approved" : "Pending")}
                      </span>
                    </td>
                    <td className="p-4 text-right">
                      <Button type="button" size="sm" variant="outline" onClick={() => { setEditProduct(p); setFormOpen(true); }} className="border-primary/50 text-primary">
                        <Pencil className="mr-1.5 h-3.5 w-3.5" /> Edit
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ProductFormDialog open={formOpen} onOpenChange={setFormOpen} product={editProduct} creatorMode />
    </div>
  );
}
