import { Link, useLocation, Outlet } from "react-router-dom";
import { useState, Suspense } from "react";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { PageLoader } from "@/components/PageLoader";
import {
  LayoutDashboard, Package, Users, ShoppingCart, ChevronLeft, ChevronRight,
  FolderOpen, FileText, Zap, Wallet, BookOpen, ArrowDownToLine, Settings,
  QrCode, BarChart3, Megaphone, FlaskConical, UsersRound, Star, BellRing, Bell,
  Coins, Share2, History, Bot, UserCheck, ChevronDown, Menu,
} from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

type Item = { label: string; to: string; icon: any };
type Group = { name: string; items: Item[] };

const GROUPS: Group[] = [
  { name: "Overview & Analytics", items: [
    { label: "Dashboard", to: "/admin", icon: LayoutDashboard },
    { label: "Analytics", to: "/admin/analytics", icon: BarChart3 },
    { label: "SEO Insights", to: "/admin/seo-insights", icon: BarChart3 },
    { label: "Growth × SEO", to: "/admin/growth-seo", icon: BarChart3 },
  ]},
  { name: "Catalog & Drops", items: [
    { label: "Products", to: "/admin/products", icon: Package },
    { label: "Categories", to: "/admin/categories", icon: FolderOpen },
    { label: "Drops", to: "/admin/drops", icon: Zap },
  ]},
  { name: "Orders & Customers", items: [
    { label: "Orders", to: "/admin/orders", icon: ShoppingCart },
    { label: "Customers", to: "/admin/users", icon: Users },
    { label: "Reviews", to: "/admin/reviews", icon: Star },
    { label: "Notify Requests", to: "/admin/notify-requests", icon: BellRing },
  ]},
  { name: "Creators & Finance", items: [
    { label: "Creator Apps", to: "/admin/creator-applications", icon: UserCheck },
    { label: "Ledger", to: "/admin/ledger", icon: BookOpen },
    { label: "Withdrawals", to: "/admin/withdrawals", icon: ArrowDownToLine },
    { label: "Commissions", to: "/admin/commissions", icon: Coins },
    { label: "Wallets", to: "/admin/wallets", icon: Wallet },
  ]},
  { name: "Marketing & Settings", items: [
    { label: "Marketing", to: "/admin/marketing", icon: Megaphone },
    { label: "Campaigns", to: "/admin/campaigns", icon: FlaskConical },
    { label: "Segments", to: "/admin/segments", icon: UsersRound },
    { label: "Referrals", to: "/admin/referrals", icon: Share2 },
    { label: "QR", to: "/admin/qr", icon: QrCode },
    { label: "IG Embeds", to: "/admin/ig-embeds", icon: Megaphone },
    { label: "SEO Content", to: "/admin/seo-content", icon: FileText },
    { label: "Automations", to: "/admin/automations", icon: Bot },
    { label: "Audit Log", to: "/admin/audit-log", icon: History },
    { label: "Settings", to: "/admin/settings", icon: Settings },
  ]},
];

export default function AdminLayout() {
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [open, setOpen] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(GROUPS.map((g) => [g.name, g.items.some((i) => location.pathname === i.to || location.pathname.startsWith(i.to + "/"))]))
  );

  return (
    <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
    <div className="min-h-screen flex bg-background">
      <aside className={`hidden md:flex ${collapsed ? "w-16" : "w-60"} bg-surface border-r border-border flex flex-col transition-all duration-300 shrink-0`}>
        <div className="h-16 flex items-center justify-between px-4 border-b border-border">
          {!collapsed && <span className="font-heading text-2xl text-gold-gradient">91FITZ</span>}
          <button onClick={() => setCollapsed(!collapsed)} className="text-muted-foreground hover:text-primary transition-colors">
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>
        <nav className="flex-1 py-3 px-2 overflow-y-auto">
          {GROUPS.map((group) => {
            const isOpen = collapsed || open[group.name];
            return (
              <div key={group.name} className="mb-2">
                {!collapsed && (
                  <button onClick={() => setOpen({ ...open, [group.name]: !open[group.name] })}
                    className="w-full flex items-center justify-between px-3 py-1.5 text-[10px] font-display font-bold uppercase tracking-[0.2em] text-muted-foreground hover:text-primary transition-colors">
                    {group.name}
                    <ChevronDown className={`h-3 w-3 transition-transform ${isOpen ? "" : "-rotate-90"}`} />
                  </button>
                )}
                {isOpen && (
                  <div className="space-y-0.5 mt-1">
                    {group.items.map((link) => {
                      const active = location.pathname === link.to;
                      return (
                        <Link key={link.to} to={link.to} title={link.label}
                          className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-display font-semibold transition-all duration-200 ${
                            active ? "bg-primary/10 text-primary shadow-gold" : "text-muted-foreground hover:text-primary hover:bg-surface-elevated"
                          }`}>
                          <link.icon className="h-4 w-4 shrink-0" />
                          {!collapsed && <span>{link.label}</span>}
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>
        <div className="p-4 border-t border-border">
          <Link to="/" className={`text-xs text-muted-foreground hover:text-primary transition-colors ${collapsed ? "text-center block" : ""}`}>
            {collapsed ? "←" : "← Back to Store"}
          </Link>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-40 h-16 bg-surface/95 backdrop-blur border-b border-border flex items-center justify-between px-4 md:px-6">
          <div className="flex items-center gap-3">
            <SheetTrigger asChild>
              <button type="button" className="md:hidden rounded-lg border border-border p-2 text-muted-foreground hover:text-primary" aria-label="Open admin navigation">
                <Menu className="h-5 w-5" />
              </button>
            </SheetTrigger>
            <h2 className="font-display font-bold text-foreground uppercase tracking-wider text-sm">Admin Panel</h2>
          </div>
          <div className="flex items-center gap-4">
            <button className="relative text-muted-foreground hover:text-primary transition-colors" aria-label="Notifications">
              <Bell className="h-5 w-5" />
            </button>
            <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center">
              <span className="text-primary text-xs font-bold">A</span>
            </div>
          </div>
        </header>

        <main className="flex-1 min-w-0 p-4 md:p-6 overflow-auto">
          <ErrorBoundary>
            <Suspense fallback={<PageLoader />}>
              <Outlet />
            </Suspense>
          </ErrorBoundary>
        </main>
      </div>
    </div>
    <SheetContent side="left" className="w-[min(84vw,20rem)] border-r border-border bg-surface p-0">
      <SheetHeader className="border-b border-border p-4 text-left">
        <SheetTitle className="font-heading text-2xl text-gold-gradient">91FITZ ACP</SheetTitle>
      </SheetHeader>
      <nav className="h-[calc(100%-4.5rem)] overflow-y-auto p-3">
        {GROUPS.map((group) => (
          <section key={group.name} className="mb-4">
            <p className="mb-2 px-3 text-[10px] font-display font-bold uppercase tracking-[0.2em] text-muted-foreground">{group.name}</p>
            <div className="space-y-1">
              {group.items.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-display font-semibold transition-colors ${location.pathname === item.to ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-surface-elevated hover:text-primary"}`}
                >
                  <item.icon className="h-4 w-4 shrink-0" />
                  {item.label}
                </Link>
              ))}
            </div>
          </section>
        ))}
        <Link to="/" onClick={() => setMobileOpen(false)} className="mt-3 block border-t border-border px-3 py-3 text-xs text-muted-foreground hover:text-primary">← Back to Store</Link>
      </nav>
    </SheetContent>
    </Sheet>
  );
}
