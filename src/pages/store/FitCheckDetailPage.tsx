import { useParams, Link } from "react-router-dom";
import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, Heart, Loader2, MapPin, Share2, ShoppingBag } from "lucide-react";
import { toast } from "sonner";
import SEO from "@/components/SEO";
import { Button } from "@/components/ui/button";
import {
  useLookById,
  useCreatorPosters,
  useLookProducts,
  useMyLikes,
  useToggleLike,
} from "@/hooks/use-fitcheck";
import { useAuth } from "@/hooks/use-auth";
import { formatPrice } from "@/lib/format";
import { StoryCardGenerator } from "@/components/store/StoryCardGenerator";

export default function FitCheckDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const [reactionPulse, setReactionPulse] = useState(0);
  const reduceMotion = useReducedMotion();
  const { data: look, isLoading, isError } = useLookById(id);
  const { data: creators } = useCreatorPosters();
  const { data: likes } = useMyLikes();
  const toggleLike = useToggleLike();
  const { data: products, isLoading: productsLoading } = useLookProducts(look?.product_ids ?? []);

  const creatorName = look ? creators?.get(look.user_id) : undefined;
  const liked = !!id && (likes?.has(id) ?? false);
  const canonical = `https://9twanfitz.vercel.app/fitcheck/${id ?? ""}`;

  const share = async () => {
    if (!look || !id) return;
    const url = `${window.location.origin}/fitcheck/${id}`;
    const title = `${look.caption ?? look.name} — FitCheck on 91 Fitz`;
    try {
      if (navigator.share) {
        await navigator.share({ title, text: "See this look on 91 Fitz.", url });
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        toast.success("FitCheck link copied");
      } else {
        window.open(`https://wa.me/?text=${encodeURIComponent(`${title} ${url}`)}`, "_blank", "noopener,noreferrer");
      }
    } catch {
      // Sharing cancelled by the visitor.
    }
  };

  if (isLoading) {
    return (
      <div className="container flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" aria-label="Loading FitCheck" />
      </div>
    );
  }

  if (isError || !look) {
    return (
      <div className="container max-w-xl py-24 text-center">
        <SEO title="FitCheck not found | 91 Fitz" description="This FitCheck is unavailable." noindex />
        <h1 className="font-heading text-3xl text-gold-gradient">Look not found</h1>
        <p className="mt-2 text-sm text-muted-foreground">This look may have been removed or is no longer public.</p>
        <Button asChild className="mt-6">
          <Link to="/fitcheck"><ArrowLeft className="mr-2 h-4 w-4" /> Back to FitCheck</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="container max-w-5xl py-6 pb-24">
      <SEO
        title={`${look.caption ?? look.name} | FitCheck — 91 Fitz`}
        description={`${look.caption ?? look.name}. Discover the fit, see tagged 91 Fitz pieces and shop the look.`}
        canonical={canonical}
        image={look.cover_image ?? undefined}
      />

      <Link to="/fitcheck" className="mb-5 inline-flex items-center gap-2 text-xs font-display font-bold uppercase tracking-widest text-muted-foreground transition-colors hover:text-primary">
        <ArrowLeft className="h-4 w-4" /> All Fits
      </Link>

      <motion.article
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        className="grid gap-6 overflow-hidden rounded-3xl border border-border bg-card md:grid-cols-[minmax(0,1.05fr)_minmax(320px,.95fr)]"
      >
        <div className="relative min-h-[420px] bg-surface md:min-h-[680px]">
          <img src={look.cover_image ?? ""} alt={look.caption ?? look.name} className="absolute inset-0 h-full w-full object-cover" />
          <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-background/80 to-transparent" />
          {look.featured && (
            <span className="absolute left-4 top-4 rounded-full border border-amber-300/50 bg-neutral-950/80 px-3 py-1.5 text-[10px] font-display font-bold uppercase tracking-[.18em] text-amber-200 shadow-[0_0_24px_rgba(193,145,45,.16)] backdrop-blur-xl">
              91 Fitz Official
            </span>
          )}
        </div>

        <div className="flex min-w-0 flex-col p-5 md:p-8">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[10px] font-display font-bold uppercase tracking-[.24em] text-primary">
                {look.featured ? "91 Official" : creatorName ? "Creator Fit" : "Community Fit"}
              </p>
              {creatorName && <p className="mt-1 text-xs text-muted-foreground">{creatorName}</p>}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" size="icon" variant="outline" aria-label="Share this FitCheck" onClick={share}>
                <Share2 className="h-4 w-4" />
              </Button>
              <StoryCardGenerator title={look.caption ?? look.name} image={look.cover_image} price={products?.[0]?.price} tag="FITCHECK / COMMUNITY LOOK" href={`/fitcheck/${look.id}`} />
            </div>
          </div>

          <h1 className="mt-5 font-heading text-3xl leading-tight text-foreground md:text-4xl">
            {look.caption ?? look.name}
          </h1>

          <div className="mt-4 flex flex-wrap gap-2">
            {look.estate && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background/70 px-3 py-1.5 text-xs text-muted-foreground">
                <MapPin className="h-3 w-3 text-primary" /> {look.estate}
              </span>
            )}
            {look.vibe && (
              <span className="rounded-full border border-border bg-background/70 px-3 py-1.5 text-xs text-muted-foreground">
                {look.vibe}
              </span>
            )}
          </div>

          <div className="mt-6 flex items-center gap-3 border-y border-border py-4">
            {user ? (
              <div className="relative inline-flex">
                <Button
                  type="button"
                  variant={liked ? "default" : "outline"}
                  disabled={toggleLike.isPending}
                  onClick={() => toggleLike.mutate(
                    { id: look.id, liked },
                    {
                      onSuccess: () => { if (!liked) setReactionPulse((value) => value + 1); },
                      onError: (error) => toast.error(error.message),
                    }
                  )}
                  className="rounded-full"
                >
                  <Heart className={`mr-2 h-4 w-4 ${liked ? "fill-current" : ""}`} />
                  {liked ? "Big Upped" : "Big Up"}
                </Button>
                {!reduceMotion && (
                  <AnimatePresence>
                    {reactionPulse > 0 && (
                      <motion.span
                        key={reactionPulse}
                        aria-hidden
                        initial={{ opacity: 1, y: 0, x: -2, scale: 0.7, rotate: -8 }}
                        animate={{ opacity: 0, y: -48, x: 14, scale: 1.25, rotate: 12 }}
                        transition={{ duration: 0.85, ease: [0.2, 0.8, 0.2, 1] }}
                        className="pointer-events-none absolute left-1/2 top-0 z-10 text-rose-400"
                      >
                        <Heart className="h-5 w-5 fill-current drop-shadow-[0_0_12px_rgba(244,63,94,.5)]" />
                      </motion.span>
                    )}
                  </AnimatePresence>
                )}
              </div>
            ) : (
              <Button asChild variant="outline" className="rounded-full">
                <Link to={`/auth/sign-in?next=${encodeURIComponent(`/fitcheck/${look.id}`)}`}>
                  <Heart className="mr-2 h-4 w-4" /> Sign in to Big Up
                </Link>
              </Button>
            )}
            <span className="text-sm text-muted-foreground">{look.likes_count} Big Ups</span>
          </div>

          <section className="mt-6 flex-1">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <p className="text-[10px] font-display font-bold uppercase tracking-[.22em] text-primary">Tagged pieces</p>
                <h2 className="mt-1 font-heading text-xl">Shop this fit</h2>
              </div>
              <ShoppingBag className="h-5 w-5 text-primary" />
            </div>

            {productsLoading ? (
              <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-primary" /></div>
            ) : products?.length ? (
              <div className="space-y-2">
                {products.map((product) => (
                  <Link
                    key={product.id}
                    to={`/products/${product.slug}`}
                    className="group flex items-center gap-3 rounded-2xl border border-border bg-background/70 p-2.5 transition-colors hover:border-primary/50"
                  >
                    <img src={product.image} alt="" className="h-16 w-16 rounded-xl bg-surface object-cover" loading="lazy" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-foreground group-hover:text-primary">{product.name}</span>
                      <span className="mt-1 block text-xs text-muted-foreground">{product.category}</span>
                    </span>
                    <span className="text-sm font-bold text-primary">{formatPrice(product.price)}</span>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="rounded-2xl border border-dashed border-border p-5 text-sm text-muted-foreground">
                No products are tagged in this look yet.
              </p>
            )}
          </section>

          <Button asChild className="mt-6 w-full rounded-full font-display font-bold uppercase tracking-wider">
            <Link to="/fitcheck">Explore more looks</Link>
          </Button>
        </div>
      </motion.article>
    </div>
  );
}
