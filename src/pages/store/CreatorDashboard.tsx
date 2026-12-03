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
  const { data: wallet, isLoading: walletLoading, isError: walletError, refetch: refetchWallet } = useWallet();
  const { data: ledger, isLoading: ledgerLoading, isError: ledgerError, refetch: refetchLedger } = useLedger(user?.id);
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

  const totalEarnings = ledger?.filter((e: any) => e.type === "deposit" && e.status === "completed").reduce((sum: number, e: any) => sum + e.amount, 0) ?? 0;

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

  const openEdit = (product: any) => {
    setEditProduct(product);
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

      {creatorProfileError && <div className="mb-4"><QueryError message="Your creator profile could not be loaded." onRetry={() => { void refetchCreatorProfile(); }} /></div>}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="bg-card border border-border rounded-lg p-5">
          <DollarSign className="h-5 w-5 text-primary mb-2" />
          <p className="text-primary font-heading text-3xl">{walletError ? "Unavailable" : walletLoading ? "…" : formatKES(wallet?.balance ?? 0)}</p>
          <p className="text-muted-foreground text-sm font-display uppercase tracking-wider mt-1">Wallet Balance</p>
        </motion.div>
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="bg-card border border-border rounded-lg p-5">
          <TrendingUp className="h-5 w-5 text-success mb-2" />
          <p className="text-success font-heading text-3xl">{ledgerError ? "Unavailable" : ledgerLoading ? "…" : formatKES(totalEarnings)}</p>
          <p className="text-muted-foreground text-sm font-display uppercase tracking-wider mt-1">Total Earnings</p>
        </motion.div>
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="bg-card border border-border rounded-lg p-5">
          <Package className="h-5 w-5 text-primary mb-2" />
          <p className="text-primary font-heading text-3xl">{productsError ? "—" : productsLoading ? "…" : myProducts?.length ?? 0}</p>
          <p className="text-muted-foreground text-sm font-display uppercase tracking-wider mt-1">Products</p>
        </motion.div>
      </div>

      <div className="bg-card border border-border rounded-lg overflow-hidden">
        <div className="p-5 border-b border-border flex justify-between items-center">
          <h2 className="font-display font-bold uppercase tracking-wider text-foreground">My Products</h2>
        </div>
        {productsLoading ? (
          <div className="p-8 text-center text-sm text-muted-foreground" role="status">Loading your products…</div>
        ) : productsError ? (
          <div className="p-4"><QueryError message="Your products could not be loaded. This is not an empty inventory." onRetry={() => { void refetchProducts(); }} /></div>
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
                  <th className="text-left p-4 text-xs font-display uppercase tracking-wider text-muted-foreground">Name</th>
                  <th className="text-left p-4 text-xs font-display uppercase tracking-wider text-muted-foreground">Price</th>
                  <th className="text-left p-4 text-xs font-display uppercase tracking-wider text-muted-foreground">Status</th>
                  <th className="text-left p-4 text-xs font-display uppercase tracking-wider text-muted-foreground">Action</th>
                </tr>
              </thead>
              <tbody>
                {myProducts.map((p: any) => {
                  const status = p.status || (p.approved ? "approved" : "pending");
                  return (
                    <tr key={p.id} className="border-b border-border/50 hover:bg-surface-elevated transition-colors">
                      <td className="p-4">
                        <div className="flex items-center gap-3">
                          <img src={p.image} alt={p.name} className="w-10 h-10 rounded object-cover" />
                          <div>
                            <span className="text-sm font-medium text-foreground">{p.name}</span>
                            {status === "rejected" && <p className="text-xs text-destructive">Review the listing before resubmitting.</p>}
                          </div>
                        </div>
                      </td>
                      <td className="p-4 text-sm text-primary font-display font-bold">{formatPrice(p.price)}</td>
                      <td className="p-4">
                        <span className={`text-xs font-display font-bold uppercase tracking-wider px-2 py-1 rounded ${statusColor(status)}`}>
                          {status === "pending" ? "Pending Review" : status}
                        </span>
                      </td>
                      <td className="p-4">
                        <Button type="button" size="sm" variant="outline" onClick={() => openEdit(p)} className="border-primary/50 text-primary">
                          <Pencil className="mr-1.5 h-3.5 w-3.5" /> Edit & Resubmit
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ProductFormDialog open={formOpen} onOpenChange={setFormOpen} product={editProduct} creatorMode />
      {(walletError || ledgerError) && <div className="mt-4 space-y-2">
        {walletError && <QueryError message="Your wallet balance could not be loaded." onRetry={() => { void refetchWallet(); }} />}
        {ledgerError && <QueryError message="Your earnings history could not be loaded." onRetry={() => { void refetchLedger(); }} />}
      </div>}
    </div>
  );
}
