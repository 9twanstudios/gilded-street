import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ShoppingBag, User, Menu, X, LogIn, Search } from "lucide-react";
import { useCart } from "@/hooks/use-cart";
import { useAuth } from "@/hooks/use-auth";
import { motion, AnimatePresence } from "framer-motion";
import { Input } from "@/components/ui/input";
import { BrandLogo } from "@/components/brand/BrandLogo";

const navLinks = [
  { label: "Home", to: "/" },
  { label: "Shop", to: "/shop" },
  { label: "FitCheck", to: "/fitcheck" },
  { label: "Drops", to: "/#drops" },
  { label: "Creators", to: "/creators" },
];

function isNavActive(to: string, pathname: string, hash: string) {
  if (to === "/#drops") return pathname.startsWith("/drops") || (pathname === "/" && hash === "#drops");
  if (to === "/") return pathname === "/" && !hash;
  if (to === "/fitcheck") return pathname.startsWith("/fitcheck");
  if (to === "/creators") return pathname === "/creators" || pathname.startsWith("/creator/");
  if (to === "/shop") return pathname === "/shop" || pathname.startsWith("/products/");
  return pathname === to;
}

export function StoreNavbar() {
  const { itemCount, setIsOpen } = useCart();
  const { user, isAdmin, isCreator } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    setMobileOpen(false);
    setSearchOpen(false);
  }, [location.pathname, location.hash]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const query = searchQuery.trim();
    if (!query) return;
    navigate(`/shop?q=${encodeURIComponent(query)}`);
    setSearchOpen(false);
    setMobileOpen(false);
  };

  return (
    <nav className="sticky top-0 z-50 border-b border-border bg-background/95 backdrop-blur safe-area-top safe-area-x" aria-label="Main navigation">
      <div className="container flex h-16 items-center justify-between gap-3">
        <Link to="/" className="flex shrink-0 items-center" aria-label="91FITZ home">
          <BrandLogo className="h-9 w-auto" />
        </Link>

        <div className="hidden items-center gap-6 lg:flex">
          {navLinks.map((link) => {
            const active = isNavActive(link.to, location.pathname, location.hash);
            return (
              <Link
                key={link.to}
                to={link.to}
                aria-current={active ? "page" : undefined}
                className={`relative whitespace-nowrap text-xs font-display font-semibold uppercase tracking-[.16em] transition-colors hover:text-primary ${active ? "text-primary" : "text-foreground"}`}
              >
                {link.label}
                {active && <motion.span layoutId="nav-underline" className="absolute -bottom-2 left-0 right-0 h-0.5 bg-primary" />}
              </Link>
            );
          })}
          {isCreator && (
            <Link to="/creator/dashboard" className="whitespace-nowrap text-xs font-display font-semibold uppercase tracking-[.16em] text-muted-foreground hover:text-primary">
              Studio
            </Link>
          )}
          {isAdmin && (
            <Link to="/admin" className="whitespace-nowrap text-xs font-display font-semibold uppercase tracking-[.16em] text-primary/80 hover:text-primary">
              Admin
            </Link>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => { setSearchOpen((open) => !open); setMobileOpen(false); }}
            aria-label={searchOpen ? "Close search" : "Search products"}
            aria-expanded={searchOpen}
            className="rounded-full p-2 text-foreground transition-colors hover:bg-surface hover:text-primary"
          >
            {searchOpen ? <X className="h-5 w-5" /> : <Search className="h-5 w-5" />}
          </button>
          {user ? (
            <Link to="/account" className="hidden rounded-full p-2 text-foreground transition-colors hover:bg-surface hover:text-primary sm:block" aria-label="My Fitz account">
              <User className="h-5 w-5" />
            </Link>
          ) : (
            <Link to="/auth/sign-in" className="hidden rounded-full p-2 text-foreground transition-colors hover:bg-surface hover:text-primary sm:block" aria-label="Sign in">
              <LogIn className="h-5 w-5" />
            </Link>
          )}
          <button
            type="button"
            onClick={() => setIsOpen(true)}
            aria-label={`Open cart${itemCount > 0 ? ` (${itemCount} items)` : ""}`}
            className="relative rounded-full p-2 text-foreground transition-colors hover:bg-surface hover:text-primary"
          >
            <ShoppingBag className="h-5 w-5" />
            {itemCount > 0 && (
              <span className="absolute right-0 top-0 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
                {itemCount > 99 ? "99+" : itemCount}
              </span>
            )}
          </button>
          <button
            type="button"
            className="rounded-full p-2 text-foreground transition-colors hover:bg-surface lg:hidden"
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
            onClick={() => { setMobileOpen((open) => !open); setSearchOpen(false); }}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {searchOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden border-t border-border"
          >
            <form onSubmit={handleSearch} className="container py-3">
              <label className="sr-only" htmlFor="store-search">Search products</label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                <Input
                  id="store-search"
                  autoFocus
                  placeholder="Search pieces, categories and drops"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="border-border bg-surface pl-10 text-foreground"
                />
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence initial={false}>
        {mobileOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="border-t border-border lg:hidden"
          >
            <div className="container flex flex-col gap-1 py-3">
              {navLinks.map((link) => {
                const active = isNavActive(link.to, location.pathname, location.hash);
                return (
                  <Link
                    key={link.to}
                    to={link.to}
                    onClick={() => setMobileOpen(false)}
                    aria-current={active ? "page" : undefined}
                    className={`rounded-lg px-3 py-3 text-sm font-display font-semibold uppercase tracking-wider transition-colors hover:bg-surface ${active ? "bg-primary/10 text-primary" : "text-foreground"}`}
                  >
                    {link.label}
                  </Link>
                );
              })}
              {isCreator && <Link to="/creator/dashboard" onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-3 text-sm font-display font-semibold uppercase tracking-wider text-foreground hover:bg-surface">Creator Studio</Link>}
              {isAdmin && <Link to="/admin" onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-3 text-sm font-display font-semibold uppercase tracking-wider text-primary hover:bg-surface">Admin Panel</Link>}
              <Link to={user ? "/account" : "/auth/sign-in"} onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-3 text-sm font-display font-semibold uppercase tracking-wider text-muted-foreground hover:bg-surface">
                {user ? "My Fitz Account" : "Sign In"}
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
}
