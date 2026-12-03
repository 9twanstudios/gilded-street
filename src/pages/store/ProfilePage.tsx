import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useMyOrders } from "@/hooks/use-orders";
import { useWishlist } from "@/hooks/use-wishlist";
import { useLedger } from "@/hooks/use-wallet";
import { useProfile, useUpdateProfile } from "@/hooks/use-profile";
import { formatKES, formatDate } from "@/lib/format";
import { Package, Heart, LogOut, Wallet, User as UserIcon, Edit3, Share2, Shield, ScanLine, Store } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Link, useSearchParams } from "react-router-dom";
import { ProductCard } from "@/components/store/ProductCard";
import { SocialLinks, SocialHandles } from "@/components/profile/SocialLinks";
import { ImageUpload } from "@/components/profile/ImageUpload";
import { ChipPicker } from "@/components/profile/ChipPicker";
import SEO from "@/components/SEO";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useQuery } from "@tanstack/react-query";
import InviteTab from "@/components/store/InviteTab";
import { useLooks } from "@/hooks/use-fitcheck";
import { QueryError } from "@/components/QueryError";
import { Camera, Plus, Activity, Gift, Settings as SettingsIcon } from "lucide-react";

type Tab = "looks" | "overview" | "edit" | "orders" | "wishlist" | "wallet" | "referrals" | "qr" | "security";
type ProfileSection = "activity" | "settings" | "rewards";
const SECTION_FOR_TAB: Record<Tab, ProfileSection> = {
  looks: "activity", orders: "activity", wishlist: "activity", wallet: "activity",
  overview: "settings", edit: "settings", security: "settings",
  referrals: "rewards", qr: "rewards",
};
const FIRST_TAB_FOR_SECTION: Record<ProfileSection, Tab> = {
  activity: "looks", settings: "overview", rewards: "referrals",
};
const ALLOWED_PROFILE_TABS: Tab[] = ["looks", "overview", "edit", "orders", "wishlist", "referrals", "qr", "security", "wallet"];

export default function ProfilePage() {
  const { user, signOut, isCreator, loading: authLoading } = useAuth();
  const { data: profile } = useProfile();
  const update = useUpdateProfile();
  const { data: orders, isLoading: ordersLoading, isError: ordersError, refetch: refetchOrders } = useMyOrders(user?.id);
  const { data: wishlistItems, isLoading: wishlistLoading, isError: wishlistError, refetch: refetchWishlist } = useWishlist();
  const { data: ledger } = useLedger(user?.id);
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get("tab");
  const initialTab = ALLOWED_PROFILE_TABS.includes(requestedTab as Tab) && (requestedTab !== "wallet" || isCreator)
    ? requestedTab as Tab
    : "looks";
  const [tab, setTab] = useState<Tab>(initialTab);
  const [section, setSection] = useState<ProfileSection>(SECTION_FOR_TAB[initialTab]);

  useEffect(() => {
    if (authLoading) return;
    const requested = searchParams.get("tab");
    const valid = ALLOWED_PROFILE_TABS.includes(requested as Tab) && (requested !== "wallet" || isCreator);
    const next: Tab = valid ? requested as Tab : "looks";
    setTab((current) => current === next ? current : next);
    setSection(SECTION_FOR_TAB[next]);
    if (requested && !valid) {
      const nextParams = new URLSearchParams(searchParams);
      nextParams.delete("tab");
      setSearchParams(nextParams, { replace: true });
    }
  }, [searchParams, setSearchParams, isCreator, authLoading]);
  const { data: myLooks } = useLooks(user?.id);
  const bigUps = (myLooks ?? []).reduce((s, l) => s + (l.likes_count ?? 0), 0);

  // Edit form state
  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [bio, setBio] = useState("");
  const [city, setCity] = useState("");
  const [pronouns, setPronouns] = useState("");
  const [social, setSocial] = useState<SocialHandles>({});
  const [interests, setInterests] = useState<string[]>([]);
  const [styleTags, setStyleTags] = useState<string[]>([]);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [coverUrl, setCoverUrl] = useState<string | null>(null);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.display_name ?? profile.full_name ?? "");
      setUsername(profile.username ?? "");
      setBio(profile.bio ?? "");
      setCity(profile.location_city ?? "");
      setPronouns(profile.pronouns ?? "");
      setSocial((profile.social as SocialHandles) ?? {});
      setInterests(profile.interests ?? []);
      setStyleTags(profile.style_tags ?? []);
      setAvatarUrl(profile.avatar_url);
      setCoverUrl(profile.cover_url);
    }
  }, [profile]);

  if (authLoading) {
    return (
      <div className="container flex min-h-[50vh] items-center justify-center">
        <div className="h-7 w-7 animate-spin rounded-full border-2 border-primary border-t-transparent" role="status" aria-label="Loading account" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="container py-8">
        <SEO title="My Account | 91Fitz" noindex />
        <h1 className="font-heading text-5xl text-gold-gradient mb-8">My Account</h1>
        <div className="bg-card rounded-lg border border-border p-6 text-center max-w-md mx-auto">
          <div className="w-20 h-20 rounded-full bg-surface mx-auto mb-4 flex items-center justify-center">
            <UserIcon className="h-10 w-10 text-primary" />
          </div>
          <h3 className="font-display font-bold text-foreground">Guest User</h3>
          <p className="text-muted-foreground text-sm mt-1">Sign in to manage your account</p>
          <Button asChild className="mt-4 bg-primary text-primary-foreground font-display font-bold uppercase tracking-wider hover:bg-gold-dark">
            <Link to="/auth/sign-in">Sign In</Link>
          </Button>
        </div>
      </div>
    );
  }

  const tabs: { key: Tab; label: string; icon: any }[] = [
    { key: "looks", label: "Looks", icon: Camera },
    { key: "orders", label: "Orders", icon: Package },
    { key: "wishlist", label: "Wishlist", icon: Heart },
    ...(isCreator ? [{ key: "wallet" as Tab, label: "Earnings", icon: Wallet }] : []),
    { key: "overview", label: "Profile", icon: UserIcon },
    { key: "edit", label: "Edit Profile", icon: Edit3 },
    { key: "security", label: "Security", icon: Shield },
    { key: "referrals", label: "Referrals", icon: Share2 },
    { key: "qr", label: "QR History", icon: ScanLine },
  ];
  const tabsBySection: Record<ProfileSection, Tab[]> = {
    activity: ["looks", "orders", "wishlist", ...(isCreator ? ["wallet" as Tab] : [])],
    settings: ["overview", "edit", "security"],
    rewards: ["referrals", "qr"],
  };
  const visibleTabs = tabs.filter((item) => tabsBySection[section].includes(item.key));

  async function saveEdit() {
    await update.mutateAsync({
      display_name: displayName, username: username || null, bio, location_city: city, pronouns,
      social: social as any, interests, style_tags: styleTags, avatar_url: avatarUrl, cover_url: coverUrl,
    });
    setTab("overview");
    setSection("settings");
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set("tab", "overview");
    setSearchParams(nextParams, { replace: true });
  }

  async function resetPassword() {
    if (!user.email) return;
    const { error } = await supabase.auth.resetPasswordForEmail(user.email, { redirectTo: `${location.origin}/reset-password` });
    if (error) toast.error(error.message); else toast.success("Password reset email sent");
  }

  return (
    <div className="container py-8">
      <SEO title="My Account | 91Fitz" noindex />
      {/* Cover + avatar */}
      <div className="relative mb-16">
        <div className="h-40 w-full rounded-lg overflow-hidden bg-surface border border-border">
          {coverUrl && <img src={coverUrl} alt="" className="w-full h-full object-cover" />}
        </div>
        <div className="absolute -bottom-10 left-6 w-24 h-24 rounded-full overflow-hidden border-4 border-background bg-surface">
          {avatarUrl ? <img src={avatarUrl} alt="" className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center"><UserIcon className="h-10 w-10 text-primary" /></div>}
        </div>
      </div>

      <div className="flex items-start justify-between gap-4 mb-6 pl-6">
        <div>
          <h1 className="font-heading text-3xl text-foreground">{displayName || user.email}</h1>
          {username && <p className="text-muted-foreground text-sm">@{username}</p>}
          {bio && <p className="text-foreground text-sm mt-2 max-w-xl">{bio}</p>}
          <div className="mt-3"><SocialLinks socials={social} /></div>
          <div className="mt-4 flex gap-6">
            {[
              { n: myLooks?.length ?? 0, l: "Looks" },
              { n: bigUps, l: "Big Ups" },
              { n: ordersLoading ? "…" : ordersError && !orders ? "—" : orders?.length ?? 0, l: "Orders" },
              { n: wishlistLoading ? "…" : wishlistError && !wishlistItems ? "—" : wishlistItems?.length ?? 0, l: "Saved" },
            ].map((s) => (
              <div key={s.l}>
                <p className="font-heading text-2xl text-primary leading-none">{s.n}</p>
                <p className="text-[11px] font-display uppercase tracking-widest text-muted-foreground">{s.l}</p>
              </div>
            ))}
          </div>
        </div>
        <div className="text-right shrink-0 space-y-3">
          {isCreator && (
            <Button asChild size="sm" className="bg-primary text-primary-foreground font-display font-bold uppercase tracking-wider hover:bg-gold-dark">
              <Link to="/creator/dashboard"><Store className="h-4 w-4 mr-2" /> Creator Studio</Link>
            </Button>
          )}
        </div>
      </div>

      {/* My Fitz's three clear workspaces */}
      <div className="mb-4 grid grid-cols-3 gap-2">
        {([
          { key: "activity", label: "Activity", description: isCreator ? "Looks · Orders · Wishlist · Earnings" : "Looks · Orders · Wishlist", icon: Activity },
          { key: "settings", label: "Settings", description: "Profile · Security", icon: SettingsIcon },
          { key: "rewards", label: "Rewards", description: "Referrals · QR", icon: Gift },
        ] as const).map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => {
              const nextTab = FIRST_TAB_FOR_SECTION[item.key];
              setSection(item.key);
              setTab(nextTab);
              const nextParams = new URLSearchParams(searchParams);
              if (nextTab === "looks") nextParams.delete("tab");
              else nextParams.set("tab", nextTab);
              setSearchParams(nextParams, { replace: true });
            }}
            aria-pressed={section === item.key}
            className={`rounded-lg border p-3 text-left transition-colors ${section === item.key ? "border-primary bg-primary/10" : "border-border bg-card hover:border-primary/50"}`}
          >
            <span className="flex items-center gap-2 font-display text-xs font-bold uppercase tracking-wider text-foreground">
              <item.icon className={`h-4 w-4 ${section === item.key ? "text-primary" : "text-muted-foreground"}`} />
              {item.label}
            </span>
            <span className="mt-1 block text-[10px] text-muted-foreground">{item.description}</span>
          </button>
        ))}
      </div>
      <div className="mb-6 flex gap-1 overflow-x-auto border-b border-border">
        {visibleTabs.map((t) => (
          <button key={t.key} type="button" onClick={() => {
            setTab(t.key);
            setSection(SECTION_FOR_TAB[t.key]);
            const nextParams = new URLSearchParams(searchParams);
            if (t.key === "looks") nextParams.delete("tab");
            else nextParams.set("tab", t.key);
            setSearchParams(nextParams, { replace: true });
          }} className={`flex items-center gap-2 whitespace-nowrap border-b-2 px-4 py-2.5 text-xs font-display font-bold uppercase tracking-wider transition-all ${tab === t.key ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
            <t.icon className="h-4 w-4" /> {t.label}
          </button>
        ))}
      </div>

      {tab === "looks" && (
        <div>
          <div className="mb-4 flex items-center justify-between">
            <p className="text-sm text-muted-foreground">Your fits on FitCheck. Tag merch so people can shop your look.</p>
            <Button asChild size="sm" className="font-display font-bold uppercase tracking-wider">
              <Link to="/fitcheck/post"><Plus className="h-4 w-4 mr-1" /> Post a Look</Link>
            </Button>
          </div>
          {myLooks && myLooks.length > 0 ? (
            <div className="grid grid-cols-3 gap-1.5 md:gap-3">
              {myLooks.map((l) => (
                <Link key={l.id} to={`/fitcheck/${l.id}`} className="relative aspect-[9/16] overflow-hidden rounded-md border border-border bg-card">
                  <img src={l.cover_image ?? ""} alt={l.caption ?? l.name} loading="lazy" className="h-full w-full object-cover" />
                  <span className="absolute bottom-1 left-1 flex items-center gap-1 rounded bg-background/80 px-1.5 py-0.5 text-[10px] font-bold text-foreground">
                    <Heart className="h-3 w-3 text-primary" aria-hidden /> {l.likes_count}
                  </span>
                </Link>
              ))}
            </div>
          ) : (
            <div className="rounded-lg border border-dashed border-border p-10 text-center">
              <Camera className="mx-auto h-8 w-8 text-primary" aria-hidden />
              <p className="mt-2 font-display font-bold uppercase tracking-wider">No looks yet</p>
              <p className="text-sm text-muted-foreground">Post your first fit and get discovered.</p>
            </div>
          )}
        </div>
      )}

      {tab === "overview" && (
        <div className="grid md:grid-cols-2 gap-4">
          <div className="bg-card border border-border rounded-lg p-5">
            <h3 className="font-display font-bold uppercase tracking-wider text-sm text-foreground mb-3">Style Interests</h3>
            <div className="flex flex-wrap gap-2">{interests.length === 0 ? <p className="text-muted-foreground text-sm">None yet.</p> : interests.map(i => <span key={i} className="text-xs px-2 py-1 rounded bg-primary/10 text-primary font-display uppercase tracking-wider">{i}</span>)}</div>
          </div>
          <div className="bg-card border border-border rounded-lg p-5">
            <h3 className="font-display font-bold uppercase tracking-wider text-sm text-foreground mb-3">Recent Orders</h3>
            {ordersLoading && !orders ? (
              <p className="text-sm text-muted-foreground" role="status">Loading recent orders…</p>
            ) : ordersError && !orders ? (
              <QueryError message="Your recent orders couldn't be loaded." onRetry={() => { void refetchOrders(); }} />
            ) : orders && orders.length > 0 ? (
              <div className="space-y-2">{orders.slice(0, 3).map((o: any) => (
                <div key={o.id} className="flex justify-between gap-3 text-sm">
                  <span className="text-muted-foreground">{formatDate(o.created_at)} · {o.status}</span>
                  <span className="shrink-0 text-primary">{formatKES(o.total)}</span>
                </div>
              ))}</div>
            ) : <p className="text-muted-foreground text-sm">No orders yet.</p>}
          </div>
        </div>
      )}

      {tab === "edit" && user && (
        <div className="bg-card border border-border rounded-lg p-6 space-y-5 max-w-3xl">
          <div className="grid grid-cols-[auto_1fr] gap-4 items-start">
            <ImageUpload userId={user.id} kind="avatar" url={avatarUrl} onUploaded={setAvatarUrl} />
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div><label className="text-xs font-display uppercase tracking-wider text-muted-foreground">Display Name</label><Input value={displayName} onChange={(e) => setDisplayName(e.target.value)} /></div>
                <div><label className="text-xs font-display uppercase tracking-wider text-muted-foreground">Username</label><Input value={username} onChange={(e) => setUsername(e.target.value.toLowerCase())} /></div>
              </div>
              <ImageUpload userId={user.id} kind="cover" url={coverUrl} onUploaded={setCoverUrl} aspect="wide" />
            </div>
          </div>
          <div><label className="text-xs font-display uppercase tracking-wider text-muted-foreground">Bio</label><Textarea value={bio} onChange={(e) => setBio(e.target.value)} rows={3} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="text-xs font-display uppercase tracking-wider text-muted-foreground">City</label><Input value={city} onChange={(e) => setCity(e.target.value)} /></div>
            <div><label className="text-xs font-display uppercase tracking-wider text-muted-foreground">Pronouns</label><Input value={pronouns} onChange={(e) => setPronouns(e.target.value)} /></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {(["instagram","tiktok","x","youtube","whatsapp","website"] as const).map(k => (
              <div key={k}><label className="text-xs font-display uppercase tracking-wider text-muted-foreground">{k}</label>
                <Input value={(social as any)[k] || ""} onChange={(e) => setSocial({ ...social, [k]: e.target.value })} placeholder={k === "whatsapp" ? "+254…" : "@handle"} /></div>
            ))}
          </div>
          <ChipPicker label="Interests" value={interests} onChange={setInterests} />
          <ChipPicker label="Style tags" value={styleTags} onChange={setStyleTags} />
          <Button onClick={saveEdit} disabled={update.isPending} className="bg-primary text-primary-foreground font-display font-bold uppercase tracking-wider">Save profile</Button>
        </div>
      )}

      {tab === "orders" && (
        <div className="bg-card border border-border rounded-lg p-6">
          {ordersLoading && !orders ? (
            <p className="text-sm text-muted-foreground" role="status">Loading orders…</p>
          ) : ordersError && !orders ? (
            <QueryError message="Your orders couldn't be loaded. Your order history has not been deleted." onRetry={() => { void refetchOrders(); }} />
          ) : orders && orders.length > 0 ? (
            <div className="space-y-3">{orders.map((o: any) => (
              <div key={o.id} className="flex flex-col gap-3 border-b border-border/50 pb-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-medium text-foreground">{o.external_ref || o.id.slice(0, 8) + "…"}</p>
                  <p className="text-xs text-muted-foreground">{formatDate(o.created_at)}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {o.payment_method === "mpesa_till"
                      ? o.payment_reference ? "M-Pesa code submitted · awaiting verification" : "M-Pesa payment not yet submitted"
                      : o.payment_method === "pesapal" ? "Pesapal checkout" : "Payment method pending"}
                  </p>
                </div>
                <div className="flex items-center justify-between gap-3 sm:justify-end">
                  <div className="text-right">
                    <p className="text-sm font-display font-bold text-primary">{formatKES(o.total)}</p>
                    <span className="text-xs font-display font-bold uppercase tracking-wider text-muted-foreground">{o.status}</span>
                  </div>
                  {o.status === "pending" && o.payment_method === "mpesa_till" && !o.payment_reference && (
                    <Button asChild size="sm" variant="outline" className="border-primary text-primary">
                      <Link to={`/checkout?order=${o.id}`}>Resume payment</Link>
                    </Button>
                  )}
                </div>
              </div>
            ))}</div>
          ) : <p className="text-muted-foreground text-sm">No orders yet.</p>}
        </div>
      )}

      {tab === "wishlist" && (
        wishlistLoading && !wishlistItems ? (
          <p className="rounded-lg border border-border bg-card p-6 text-sm text-muted-foreground" role="status">Loading saved items…</p>
        ) : wishlistError && !wishlistItems ? (
          <div className="rounded-lg border border-border bg-card p-4">
            <QueryError message="Your saved items couldn't be loaded. Your wishlist has not been deleted." onRetry={() => { void refetchWishlist(); }} />
          </div>
        ) : wishlistItems && wishlistItems.length > 0 ? (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{wishlistItems.map((it: any, i: number) => it.products && <ProductCard key={it.id} product={it.products} index={i} />)}</div>
        ) : (
          <div className="rounded-lg border border-border bg-card p-6 text-center">
            <Heart className="mx-auto mb-3 h-10 w-10 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">No saved items.</p>
            <Button asChild variant="outline" className="mt-4 border-primary text-primary"><Link to="/shop">Find something to save</Link></Button>
          </div>
        )
      )}

      {tab === "wallet" && isCreator && (
        <div className="bg-card border border-border rounded-lg p-6">
          <div className="flex justify-between items-center mb-4">
            <h2 className="font-display font-bold uppercase tracking-wider text-foreground">Recent Transactions</h2>
            <Button asChild size="sm" variant="outline" className="border-primary text-primary"><Link to="/account/wallet">View All</Link></Button>
          </div>
          {ledger && ledger.length > 0 ? <div className="space-y-3">{ledger.slice(0, 8).map((e: any) => (
            <div key={e.id} className="flex justify-between items-center border-b border-border/50 pb-3">
              <div><p className="text-sm text-foreground font-medium capitalize">{e.type}</p><p className="text-xs text-muted-foreground">{e.description}</p></div>
              <div className="text-right"><p className={`text-sm font-display font-bold ${e.type === "deposit" || e.type === "refund" ? "text-success" : "text-destructive"}`}>{formatKES(e.amount)}</p><span className="text-xs text-muted-foreground">{e.status}</span></div>
            </div>
          ))}</div> : <p className="text-muted-foreground text-sm">No transactions yet.</p>}
        </div>
      )}

      {tab === "referrals" && (
        <div className="bg-card border border-border rounded-lg p-6">
          <InviteTab />
        </div>
      )}

      {tab === "qr" && <QRHistory userId={user.id} />}


      {tab === "security" && (
        <div className="bg-card border border-border rounded-lg p-6 space-y-4">
          <div>
            <h2 className="font-display font-bold uppercase tracking-wider text-foreground mb-2">Password</h2>
            <Button variant="outline" onClick={resetPassword} className="border-primary text-primary">Send reset email</Button>
          </div>
          <div className="pt-4 border-t border-border">
            <Button variant="outline" onClick={signOut} className="border-destructive text-destructive hover:bg-destructive hover:text-destructive-foreground">
              <LogOut className="h-4 w-4 mr-2" /> Sign Out
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function QRHistory({ userId }: { userId: string }) {
  const { data } = useQuery({
    queryKey: ["my-qr-scans", userId],
    queryFn: async () => {
      const { data } = await supabase
        .from("qr_scans" as any)
        .select("*, qr_campaigns(name, slug)")
        .eq("user_id", userId)
        .order("scanned_at", { ascending: false })
        .limit(50);
      return (data ?? []) as any[];
    },
  });

  if (!data?.length) {
    return (
      <div className="bg-card border border-border rounded-lg p-6 text-center">
        <ScanLine className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
        <p className="text-muted-foreground text-sm">No garment scans yet. Scan the QR tag on your 91 Fitz piece to verify it.</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {data.map((s: any) => (
        <div key={s.id} className="flex items-center justify-between p-3 border border-border rounded">
          <div>
            <p className="text-sm font-display font-bold text-foreground">{s.qr_campaigns?.name ?? "Campaign"}</p>
            <p className="text-xs text-muted-foreground">/u/{s.qr_campaigns?.slug}</p>
          </div>
          <p className="text-xs text-muted-foreground">{formatDate(s.scanned_at)}</p>
        </div>
      ))}
    </div>
  );
}
