import { StoreNavbar } from "@/components/store/StoreNavbar";
import { StoreFooter } from "@/components/store/StoreFooter";
import { CartSidebar } from "@/components/store/CartSidebar";
import { ScrollToTop } from "@/components/store/ScrollToTop";
import { MobileBottomNav } from "@/components/store/MobileBottomNav";
import { FloatingWhatsApp } from "@/components/store/FloatingWhatsApp";
import { OnboardingBanner } from "@/components/OnboardingBanner";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { PageLoader } from "@/components/PageLoader";
import { Outlet, useLocation } from "react-router-dom";
import { Suspense, useEffect, useRef } from "react";
import { track } from "@/lib/tracking";

const PRIVATE_PATHS = ["/admin", "/account", "/checkout", "/auth", "/onboarding"];

function isPrivatePath(path: string) {
  return PRIVATE_PATHS.some((prefix) => path === prefix || path.startsWith(prefix + "/"));
}

export default function StoreLayout() {
  const { pathname } = useLocation();
  const isCheckout = pathname === "/checkout";
  const lastPageView = useRef("");

  useEffect(() => {
    if (isPrivatePath(pathname) || lastPageView.current === pathname) return;
    lastPageView.current = pathname;
    track.pageView(pathname);
  }, [pathname]);

  useEffect(() => {
    const handlePublicLinkClick = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const anchor = target.closest("a[href]") as HTMLAnchorElement | null;
      if (!anchor || anchor.hasAttribute("data-track-ignore")) return;

      let destination: URL;
      try {
        destination = new URL(anchor.href, window.location.origin);
      } catch {
        return;
      }
      if (destination.protocol !== "https:" && destination.protocol !== "http:") return;
      const external = destination.origin !== window.location.origin;
      const destinationPath = external ? destination.hostname : destination.pathname;
      if (!external && isPrivatePath(destinationPath)) return;

      const label = (
        anchor.getAttribute("aria-label") ||
        anchor.getAttribute("title") ||
        anchor.textContent ||
        "link"
      ).replace(/\s+/g, " ").trim().slice(0, 100);
      track.linkClick(destinationPath, label || "link", external);
    };

    document.addEventListener("click", handlePublicLinkClick, true);
    return () => document.removeEventListener("click", handlePublicLinkClick, true);
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <ScrollToTop />
      <OnboardingBanner />
      <StoreNavbar />
      <CartSidebar />
      <main className={isCheckout ? "flex-1" : "flex-1 pb-16 md:pb-0"}>
        <ErrorBoundary>
          <Suspense fallback={<PageLoader />}>
            <Outlet />
          </Suspense>
        </ErrorBoundary>
      </main>
      <StoreFooter />
      {!isCheckout && <FloatingWhatsApp />}
      <MobileBottomNav />
    </div>
  );
}
