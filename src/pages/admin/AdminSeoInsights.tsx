import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Globe, RefreshCw, AlertTriangle, TrendingUp, Eye, MousePointerClick } from "lucide-react";
import { toast } from "sonner";
import { QueryError } from "@/components/QueryError";

interface SeoMetric {
  id: string; entity_type: string; entity_id: string | null; url: string | null;
  date: string; impressions: number; clicks: number; ctr: number; avg_position: number;
  top_query: string | null; indexed: boolean;
}
interface SeoAlert { id: string; type: string; severity: string; message: string; created_at: string; }

function useSeoInsights() {
  return useQuery({
    queryKey: ["admin-seo-insights-30d"],
    queryFn: async () => {
      const since = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
      const [metrics, alerts] = await Promise.all([
        supabase.from("seo_metrics").select("*").gte("date", since).order("date", { ascending: false }).limit(5000),
        supabase.from("seo_alerts").select("*").is("resolved_at", null).order("created_at", { ascending: false }).limit(20),
      ]);
      if (metrics.error) throw metrics.error;
      if (alerts.error) throw alerts.error;
      return {
        metrics: (metrics.data ?? []) as SeoMetric[],
        alerts: (alerts.data ?? []) as SeoAlert[],
      };
    },
  });
}

export default function AdminSeoInsights() {
  const { data, isLoading, isError, refetch } = useSeoInsights();
  const [syncing, setSyncing] = useState(false);
  const metrics = data?.metrics ?? [];
  const alerts = data?.alerts ?? [];

  const totals = metrics.reduce(
    (acc, metric) => ({ impressions: acc.impressions + metric.impressions, clicks: acc.clicks + metric.clicks }),
    { impressions: 0, clicks: 0 }
  );
  const avgCtr = totals.impressions ? (totals.clicks / totals.impressions) * 100 : 0;
  const indexedUrls = new Set(metrics.filter((metric) => metric.indexed && metric.url).map((metric) => metric.url)).size;
  const pages = Array.from(metrics.reduce((map, metric) => {
    const key = metric.url || `${metric.entity_type}/${metric.entity_id ?? ""}`;
    const current = map.get(key) ?? { url: key, impressions: 0, clicks: 0, positionTotal: 0, positionCount: 0, topQuery: metric.top_query };
    current.impressions += metric.impressions;
    current.clicks += metric.clicks;
    if (metric.avg_position > 0) {
      current.positionTotal += metric.avg_position * Math.max(1, metric.impressions);
      current.positionCount += Math.max(1, metric.impressions);
    }
    if (!current.topQuery && metric.top_query) current.topQuery = metric.top_query;
    map.set(key, current);
    return map;
  }, new Map<string, { url: string; impressions: number; clicks: number; positionTotal: number; positionCount: number; topQuery: string | null }>()).values())
    .map((page) => ({
      ...page,
      ctr: page.impressions ? (page.clicks / page.impressions) * 100 : 0,
      position: page.positionCount ? page.positionTotal / page.positionCount : 0,
    }))
    .sort((a, b) => b.clicks - a.clicks || b.impressions - a.impressions)
    .slice(0, 50);

  const syncGSC = async () => {
    setSyncing(true);
    try {
      const { error } = await supabase.functions.invoke("gsc-sync", { body: { days: 7 } });
      if (error) throw error;
      toast.success("Search Console sync triggered");
      await refetch();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Sync failed — check the Google Search Console connection");
    } finally {
      setSyncing(false);
    }
  };

  if (isError) {
    return <QueryError message="SEO metrics and alerts could not be loaded from Supabase." onRetry={() => { void refetch(); }} />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-heading text-4xl text-gold-gradient">SEO Insights</h1>
          <p className="text-muted-foreground">Google Search Console visibility, ranking and crawl health · last 30 days.</p>
        </div>
        <Button onClick={syncGSC} disabled={syncing} className="bg-primary text-primary-foreground">
          <RefreshCw className={`mr-2 h-4 w-4 ${syncing ? "animate-spin" : ""}`} /> Sync Search Console
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Tile icon={<Eye />} label="Impressions · 30d" value={isLoading ? "…" : totals.impressions.toLocaleString()} />
        <Tile icon={<MousePointerClick />} label="Search clicks · 30d" value={isLoading ? "…" : totals.clicks.toLocaleString()} />
        <Tile icon={<TrendingUp />} label="Weighted CTR" value={isLoading ? "…" : `${avgCtr.toFixed(2)}%`} />
        <Tile icon={<Globe />} label="Indexed URLs · 30d" value={isLoading ? "…" : indexedUrls.toLocaleString()} />
      </div>

      {alerts.length > 0 && (
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><AlertTriangle className="h-4 w-4 text-destructive" /> Unresolved alerts</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {alerts.map((alert) => (
              <div key={alert.id} className="flex items-center justify-between gap-4 border-b border-border py-2 text-sm">
                <span className="text-foreground">{alert.message}</span>
                <span className="shrink-0 text-xs uppercase text-muted-foreground">{alert.severity}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader><CardTitle>Search performance by page</CardTitle></CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Loading Search Console data…</p>
          ) : pages.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">No Search Console data for this period. Connect the verified property and run a sync.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm">
                <thead className="border-b border-border text-left text-muted-foreground">
                  <tr><th className="pb-2">Page</th><th>Impressions</th><th>Clicks</th><th>CTR</th><th>Avg. pos.</th><th>Top query</th></tr>
                </thead>
                <tbody>
                  {pages.map((page) => (
                    <tr key={page.url} className="border-b border-border/40">
                      <td className="max-w-xs truncate py-2 text-foreground">{page.url}</td>
                      <td>{page.impressions.toLocaleString()}</td>
                      <td>{page.clicks.toLocaleString()}</td>
                      <td>{page.ctr.toFixed(1)}%</td>
                      <td>{page.position ? page.position.toFixed(1) : "—"}</td>
                      <td className="text-muted-foreground">{page.topQuery || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function Tile({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <Card><CardContent className="p-4">
      <div className="flex items-center gap-2 text-xs uppercase text-muted-foreground">{icon}<span>{label}</span></div>
      <div className="mt-2 text-2xl font-heading text-gold-gradient">{value}</div>
    </CardContent></Card>
  );
}
