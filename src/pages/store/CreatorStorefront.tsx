import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { ProductCard } from "@/components/store/ProductCard";
import { SkeletonProductGrid } from "@/components/store/SkeletonProductGrid";
import { EmptyState } from "@/components/store/EmptyState";
import { QueryError } from "@/components/QueryError";
import SEO from "@/components/SEO";
import { User, ShoppingBag, MessageCircle, Heart } from "lucide-react";
import { useLooks } from "@/hooks/use-fitcheck";

export default function CreatorStorefront() {
  const { id } = useParams<{ id: string }>();

  const { data: profile, isLoading: profileLoading } = useQuery({
    queryKey: ["creator-profile", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("id, full_name, social").eq("id", id!).single();
      if (error) throw error;
      return data;
    },
    enabled: !!id,
  });

  const { data: creatorData, isLoading: creatorLoading } = useQuery({
    queryKey: ["creator-data", id],
    queryFn: async () => {
      const { data } = await supabase.from("creators").select("id, user_id, brand_name, bio, logo_url, verified, creator_tier").eq("user_id", id!).maybeSingle();
      return data;
    },
    enabled: !!id,
  });

  const { data: products, isLoading, isError, refetch } = useQuery({
    queryKey: ["creator-products", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("products")
        .select("*")
        .eq("creator_id", id!)
        .eq("status", "approved")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !!id,
  });

  const { data: looks, isLoading: looksLoading, isError: looksError, refetch: refetchLooks } = useLooks(id);
  const headerLoading = profileLoading || creatorLoading;
  const displayName = creatorData?.brand_name || profile?.full_name || "Creator";
  const social = (profile?.social ?? {}) as { whatsapp?: string };
  const whatsapp = (social.whatsapp || "").replace(/[^0-9]/g, "");
  const publishedLooks = looks ?? [];
  const bigUps = publishedLooks.reduce((sum, look) => sum + (look.likes_count ?? 0), 0);

  return (
    <div className="container py-8">
      <SEO
        title={`${displayName} — Creator Storefront | 91Fitz`}
        description={creatorData?.bio || `Shop drops by ${displayName} on 91Fitz.`}
      />
      {headerLoading ? (
        <div className="flex items-center gap-4 mb-8" role="status" aria-label="Loading creator profile">
          <div className="w-16 h-16 rounded-full bg-surface animate-pulse" />
          <div className="space-y-2">
            <div className="h-8 w-48 rounded bg-surface animate-pulse" />
            <div className="h-4 w-64 rounded bg-surface animate-pulse" />
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-4 mb-8">
          <div className="w-16 h-16 rounded-full bg-primary/20 flex items-center justify-center overflow-hidden">
            {creatorData?.logo_url ? (
              <img src={creatorData.logo_url} alt={displayName} className="w-full h-full object-cover" />
            ) : (
              <User className="h-8 w-8 text-primary" />
            )}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-heading text-4xl text-gold-gradient">{displayName}</h1>
              {creatorData?.verified && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/40 bg-rose-500/10 px-2.5 py-1 text-[10px] font-display font-bold uppercase tracking-[.16em] text-rose-200 shadow-[0_0_18px_rgba(225,29,72,.16)]">
                  <img src="/badges/91fitz-verified-creator.svg" alt="" className="h-4 w-4" />
                  Verified Creator
                </span>
              )}
            </div>
            {creatorData?.bio && <p className="text-muted-foreground text-sm mt-1">{creatorData.bio}</p>}
            {!creatorData?.bio && <p className="text-muted-foreground text-sm">Creator Storefront</p>}
          </div>
        </div>
      )}

      {!headerLoading && (
        <section className="mb-10 rounded-xl border border-border bg-card p-4 md:p-5">
          <div className="grid grid-cols-3 gap-3">
            <div><p className="font-heading text-2xl text-primary">{products?.length ?? 0}</p><p className="text-[10px] uppercase tracking-wider text-muted-foreground">Approved pieces</p></div>
            <div><p className="font-heading text-2xl text-primary">{publishedLooks.length}</p><p className="text-[10px] uppercase tracking-wider text-muted-foreground">FitCheck looks</p></div>
            <div><p className="font-heading text-2xl text-primary">{bigUps}</p><p className="text-[10px] uppercase tracking-wider text-muted-foreground">Big Ups</p></div>
          </div>
          {whatsapp && (
            <a
              href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(`Hi ${displayName}, I found your 91FITZ creator storefront and would like to enquire.`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex items-center gap-2 rounded-full border border-primary px-4 py-2 text-xs font-display font-bold uppercase tracking-wider text-primary transition-colors hover:bg-primary hover:text-primary-foreground"
            >
              <MessageCircle className="h-4 w-4" /> WhatsApp inquiry
            </a>
          )}
        </section>
      )}

      <section className="mb-12">
        <div className="mb-4 flex items-end justify-between">
          <div>
            <p className="text-[10px] font-display font-bold uppercase tracking-[.22em] text-primary">Worn in the community</p>
            <h2 className="mt-1 font-heading text-2xl">Tagged FitChecks</h2>
          </div>
          <span className="text-xs text-muted-foreground">{publishedLooks.length} looks</span>
        </div>
        {looksLoading ? (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {Array.from({ length: 4 }).map((_, index) => <div key={index} className="aspect-[3/4] animate-pulse rounded-lg bg-surface" />)}
          </div>
        ) : looksError ? (
          <QueryError message="Couldn't load this creator's FitCheck looks." onRetry={() => { void refetchLooks(); }} />
        ) : publishedLooks.length ? (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {publishedLooks.map((look) => (
              <Link key={look.id} to={`/fitcheck/${look.id}`} className="group relative aspect-[3/4] overflow-hidden rounded-lg border border-border bg-surface">
                <img src={look.cover_image ?? ""} alt={look.caption ?? look.name} loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
                <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent p-3 pt-10">
                  <span className="block line-clamp-2 text-xs font-semibold text-white">{look.caption ?? look.name}</span>
                  <span className="mt-1 flex items-center gap-1 text-[10px] text-white/75"><Heart className="h-3 w-3 text-primary" /> {look.likes_count} Big Ups</span>
                </span>
              </Link>
            ))}
          </div>
        ) : (
          <p className="rounded-lg border border-dashed border-border p-6 text-sm text-muted-foreground">No public FitChecks from this creator yet.</p>
        )}
      </section>

      <section>
        <div className="mb-4 flex items-center gap-2">
          <ShoppingBag className="h-5 w-5 text-primary" />
          <h2 className="font-heading text-2xl">Creator collection</h2>
        </div>
      {isLoading ? (
        <SkeletonProductGrid count={4} />
      ) : isError ? (
        <QueryError message="Couldn't load this creator's products." onRetry={() => refetch()} />
      ) : products && products.length > 0 ? (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {products.map((product: any, i: number) => (
            <ProductCard key={product.id} product={product} index={i} />
          ))}
        </div>
      ) : (
        <EmptyState
          icon={ShoppingBag}
          title="No products yet"
          description="This creator hasn't listed any products yet. Check back soon!"
        />
      )}
      </section>
    </div>
  );
}
