import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Activity, TrendingUp, Users, MousePointerClick, Eye, ShoppingBag, ShoppingCart, DollarSign, Target } from "lucide-react";
import { formatPrice } from "@/hooks/use-products";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid,
  LineChart, Line, Legend,
} from "recharts";
import { QueryError } from "@/components/QueryError";

type EventRow = {
  event_type: string;
  user_id: string | null;
  session_id: string | null;
  created_at: string;
  page_path: string | null;
  properties: Record<string, unknown> | null;
};

function dayKey(value: string) {
  return value.slice(0, 10);
}

function useFunnel30() {
  return useQuery({
    queryKey: ["funnel-30"],
    queryFn: async () => {
      const since = new Date(Date.now() - 30 * 86400000).toISOString();
      const [events, orders, profiles, referrals] = await Promise.all([
        supabase.from("events" as any)
          .select("event_type,user_id,session_id,created_at,page_path,properties")
          .gte("created_at", since).order("created_at", { ascending: true }).limit(10000),
        supabase.from("orders")
          .select("id,total,user_id,attribution,created_at,status")
          .gte("created_at", since),
        supabase.from("profiles").select("id,created_at").gte("created_at", since),
        supabase.from("referrals").select("status,created_at").gte("created_at", since),
      ]);

      if (events.error) throw events.error;
      if (orders.error) throw orders.error;
      if (profiles.error) throw profiles.error;
      if (referrals.error) throw referrals.error;

      const evs = (events.data ?? []) as unknown as EventRow[];
      const ords = orders.data ?? [];
      const pageEvents = evs.filter((event) => event.event_type === "page_view");
      const clickEvents = evs.filter((event) => event.event_type === "link_click");
      const productViews = evs.filter((event) => event.event_type === "product_view" || event.event_type === "drop_view");
      const carts = evs.filter((event) => event.event_type === "add_to_cart");

      const sessions = new Set(pageEvents.map((event) => event.session_id).filter(Boolean));
      const visitors = new Set(pageEvents.map((event) => event.user_id || event.session_id).filter(Boolean));

      const daily = new Map<string, {
        day: string; pageViews: number; clicks: number; productViews: number; carts: number; orders: number; orderValue: number;
      }>();
      const ensureDay = (key: string) => {
        const existing = daily.get(key);
        if (existing) return existing;
        const row = { day: key, pageViews: 0, clicks: 0, productViews: 0, carts: 0, orders: 0, orderValue: 0 };
        daily.set(key, row);
        return row;
      };

      evs.forEach((event) => {
        const row = ensureDay(dayKey(event.created_at));
        if (event.event_type === "page_view") row.pageViews++;
        if (event.event_type === "link_click") row.clicks++;
        if (event.event_type === "product_view" || event.event_type === "drop_view") row.productViews++;
        if (event.event_type === "add_to_cart") row.carts++;
      });

      ords.forEach((order) => {
        if (order.status === "cancelled") return;
        const row = ensureDay(dayKey(order.created_at));
        row.orders++;
        row.orderValue += Number(order.total) || 0;
      });

      const series = Array.from(daily.values()).sort((a, b) => a.day.localeCompare(b.day));
      const orderValue = ords.filter((order) => order.status !== "cancelled")
        .reduce((sum, order) => sum + (Number(order.total) || 0), 0);
      const buyers = new Set(ords.filter((order) => order.status !== "cancelled").map((order) => order.user_id).filter(Boolean)).size;
      const dailyVisitors = new Map<string, Set<string>>();
      pageEvents.forEach((event) => {
        const key = dayKey(event.created_at);
        const id = event.user_id || event.session_id;
        if (!id) return;
        const set = dailyVisitors.get(key) ?? new Set<string>();
        set.add(id);
        dailyVisitors.set(key, set);
      });
      const averageDailyVisitors = dailyVisitors.size
        ? Math.round(Array.from(dailyVisitors.values()).reduce((sum, set) => sum + set.size, 0) / dailyVisitors.size)
        : 0;

      const sources: Record<string, number> = { direct: 0, referral: 0, qr: 0, utm: 0 };
      ords.forEach((order: any) => {
        if (order.status === "cancelled") return;
        const attribution = order.attribution || {};
        if (attribution.qr_slug) sources.qr += Number(order.total) || 0;
        else if (attribution.ref) sources.referral += Number(order.total) || 0;
        else if (attribution.utm_source) sources.utm += Number(order.total) || 0;
        else sources.direct += Number(order.total) || 0;
      });

      const topPages = Array.from(pageEvents.reduce((map, event) => {
        const path = event.page_path || String(event.properties?.path || "/");
        map.set(path, (map.get(path) || 0) + 1);
        return map;
      }, new Map<string, number>()).entries())
        .map(([path, count]) => ({ path, count }))
        .sort((a, b) => b.count - a.count).slice(0, 8);

      const topClicks = Array.from(clickEvents.reduce((map, event) => {
        const properties = event.properties || {};
        const destination = String(properties.destination || "Unknown");
        const label = String(properties.label || destination);
        const key = `${label} · ${destination}`;
        map.set(key, (map.get(key) || 0) + 1);
        return map;
      }, new Map<string, number>()).entries())
        .map(([destination, count]) => ({ destination, count }))
        .sort((a, b) => b.count - a.count).slice(0, 8);

      const newUsers = profiles.data?.length ?? 0;
      const convertedReferrals = referrals.data?.filter((referral: any) => referral.status === "rewarded").length ?? 0;
      const virality = newUsers > 0 ? convertedReferrals / newUsers : 0;
      const productViewToOrder = productViews.length > 0 ? (ords.filter((order) => order.status !== "cancelled").length / productViews.length) * 100 : 0;

      return {
        series, sessions: sessions.size, visitors: visitors.size, pageViews: pageEvents.length,
        linkClicks: clickEvents.length, productViews: productViews.length, carts: carts.length,
        orders: ords.filter((order) => order.status !== "cancelled").length, orderValue,
        buyers, averageDailyVisitors, virality, newUsers, productViewToOrder,
        sourceData: Object.entries(sources).map(([source, value]) => ({ source, value })),
        topPages, topClicks,
      };
    },
  });
}

function KPI({ icon: Icon, label, value, sub }: any) {
  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <div className="mb-2 flex items-center gap-2">
        <Icon className="h-4 w-4 text-primary" />
        <span className="font-display text-[10px] uppercase tracking-wider text-muted-foreground">{label}</span>
      </div>
      <p className="font-heading text-2xl text-gold-gradient">{value}</p>
      {sub && <p className="mt-1 text-[10px] text-muted-foreground">{sub}</p>}
    </div>
  );
}

export default function AdminAnalytics() {
  const { data: metrics, isLoading, isError, refetch } = useFunnel30();

  if (isError) {
    return <QueryError message="Traffic and funnel analytics couldn't be loaded. No figures have been substituted with zeroes." onRetry={() => { void refetch(); }} />;
  }

  return (
    <div className="space-y-7">
      <div>
        <h1 className="mb-2 font-heading text-4xl text-gold-gradient">Traffic & Growth</h1>
        <p className="text-sm text-muted-foreground">Rolling 30-day storefront activity. Page-view and click totals begin accumulating after this tracking update is deployed.</p>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <KPI icon={Users} label="Visits / sessions" value={isLoading ? "…" : (metrics?.sessions ?? 0).toLocaleString()} sub="Unique tracked sessions" />
        <KPI icon={Eye} label="Page views" value={isLoading ? "…" : (metrics?.pageViews ?? 0).toLocaleString()} sub={`${metrics?.visitors ?? 0} unique visitors`} />
        <KPI icon={MousePointerClick} label="Link clicks" value={isLoading ? "…" : (metrics?.linkClicks ?? 0).toLocaleString()} sub="Internal + outbound links" />
        <KPI icon={ShoppingBag} label="Product / drop views" value={isLoading ? "…" : (metrics?.productViews ?? 0).toLocaleString()} sub="Commerce intent" />
        <KPI icon={ShoppingCart} label="Add to carts" value={isLoading ? "…" : (metrics?.carts ?? 0).toLocaleString()} />
        <KPI icon={DollarSign} label="Order value" value={isLoading ? "…" : formatPrice(metrics?.orderValue ?? 0)} sub="Non-cancelled order totals, not verified receipts" />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <KPI icon={Activity} label="Average daily visitors" value={isLoading ? "…" : (metrics?.averageDailyVisitors ?? 0).toLocaleString()} />
        <KPI icon={Target} label="Product-view → order" value={isLoading ? "…" : `${(metrics?.productViewToOrder ?? 0).toFixed(2)}%`} sub="Directional funnel ratio" />
        <KPI icon={TrendingUp} label="Referral rate factor" value={isLoading ? "…" : (metrics?.virality ?? 0).toFixed(2)} sub={`${metrics?.newUsers ?? 0} new profiles`} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-lg border border-border bg-card p-5">
          <h2 className="mb-4 font-display text-sm font-bold uppercase tracking-wider">Daily traffic & commerce</h2>
          {isLoading ? <p className="text-sm text-muted-foreground">Loading activity…</p> : (
            <ResponsiveContainer width="100%" height={280}>
              <LineChart data={metrics?.series}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="day" stroke="hsl(var(--muted-foreground))" fontSize={10} />
                <YAxis stroke="hsl(var(--muted-foreground))" fontSize={10} />
                <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }} />
                <Legend />
                <Line type="monotone" dataKey="pageViews" stroke="hsl(var(--primary))" name="Page views" />
                <Line type="monotone" dataKey="clicks" stroke="#a855f7" name="Clicks" />
                <Line type="monotone" dataKey="carts" stroke="#22c55e" name="Add to cart" />
                <Line type="monotone" dataKey="orders" stroke="#60a5fa" name="Orders created" />
              </LineChart>
            </ResponsiveContainer>
          )}
        </section>

        <section className="rounded-lg border border-border bg-card p-5">
          <h2 className="mb-4 font-display text-sm font-bold uppercase tracking-wider">Order value by source</h2>
          {isLoading ? <p className="text-sm text-muted-foreground">Loading attribution…</p> : (
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={metrics?.sourceData}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="source" stroke="hsl(var(--muted-foreground))" fontSize={11} />
                <YAxis stroke="hsl(var(--muted-foreground))" fontSize={10} />
                <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }} formatter={(value: any) => formatPrice(value as number)} />
                <Bar dataKey="value" fill="hsl(var(--primary))" />
              </BarChart>
            </ResponsiveContainer>
          )}
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-lg border border-border bg-card p-5">
          <h2 className="mb-3 font-display text-sm font-bold uppercase tracking-wider">Most viewed pages</h2>
          {isLoading ? <p className="text-sm text-muted-foreground">Loading…</p> : metrics?.topPages.length ? (
            <div className="divide-y divide-border">
              {metrics.topPages.map((page) => (
                <div key={page.path} className="flex items-center justify-between gap-4 py-2 text-sm">
                  <span className="min-w-0 truncate text-foreground">{page.path}</span>
                  <span className="shrink-0 font-display font-bold text-primary">{page.count.toLocaleString()}</span>
                </div>
              ))}
            </div>
          ) : <p className="text-sm text-muted-foreground">No page-view events have been recorded yet.</p>}
        </section>
        <section className="rounded-lg border border-border bg-card p-5">
          <h2 className="mb-3 font-display text-sm font-bold uppercase tracking-wider">Most clicked destinations</h2>
          {isLoading ? <p className="text-sm text-muted-foreground">Loading…</p> : metrics?.topClicks.length ? (
            <div className="divide-y divide-border">
              {metrics.topClicks.map((item) => (
                <div key={item.destination} className="flex items-center justify-between gap-4 py-2 text-sm">
                  <span className="min-w-0 truncate text-foreground">{item.destination}</span>
                  <span className="shrink-0 font-display font-bold text-primary">{item.count.toLocaleString()}</span>
                </div>
              ))}
            </div>
          ) : <p className="text-sm text-muted-foreground">No link-click events have been recorded yet.</p>}
        </section>
      </div>
    </div>
  );
}
