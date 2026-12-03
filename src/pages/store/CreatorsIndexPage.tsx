import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Link } from "react-router-dom";
import SEO from "@/components/SEO";
import { QueryError } from "@/components/QueryError";

export default function CreatorsIndexPage() {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["creators-public"],
    queryFn: async () => {
      const { data, error } = await supabase.from("creators").select("id, user_id, brand_name, bio, logo_url, verified, creator_tier, created_at" as any).order("created_at", { ascending: false });
      if (error) throw error; return data || [];
    },
  });
  return (
    <div className="container py-10">
      <SEO title="Creators | 91Fitz" description="Discover the Pan-African creators powering 91Fitz drops." />
      <h1 className="font-heading text-5xl text-gold-gradient mb-8">Creators</h1>
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-28 rounded-lg bg-surface animate-pulse" />
          ))}
        </div>
      ) : isError ? (
        <QueryError message="Couldn't load creators." onRetry={() => refetch()} />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
          {(data ?? []).map((c: any) => (
            <Link key={c.id} to={`/creator/${c.user_id}`} className="bg-card border border-border rounded-lg p-5 hover:border-primary transition-colors">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-12 h-12 rounded-full bg-surface overflow-hidden">{c.logo_url && <img src={c.logo_url} alt={`${c.brand_name} logo`} loading="lazy" className="w-full h-full object-cover" />}</div>
                <div>
                  <h3 className="font-display font-bold text-foreground">{c.brand_name}</h3>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    {c.verified ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-rose-400/40 bg-rose-500/10 px-2 py-0.5 text-[9px] font-display font-bold uppercase tracking-[.14em] text-rose-200">
                        <img src="/badges/91fitz-verified-creator.svg" alt="" className="h-3 w-3" />
                        Verified Creator
                      </span>
                    ) : (
                      <span className="rounded-full border border-border px-2 py-0.5 text-[9px] font-display font-bold uppercase tracking-[.14em] text-muted-foreground">
                        Creator · Verification pending
                      </span>
                    )}
                    {c.creator_tier && (
                      <span className="rounded-full border border-amber-300/35 bg-amber-400/10 px-2 py-0.5 text-[9px] font-display font-bold uppercase tracking-[.12em] text-amber-200">
                        {c.creator_tier}
                      </span>
                    )}
                  </div>
                </div>
              </div>
              {c.bio && <p className="text-muted-foreground text-sm line-clamp-2">{c.bio}</p>}
            </Link>
          ))}
          {(!data || data.length === 0) && <p className="text-muted-foreground text-sm">No creator profiles yet.</p>}
        </div>
      )}
    </div>
  );
}
