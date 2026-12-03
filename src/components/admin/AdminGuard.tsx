import { useAuth } from "@/hooks/use-auth";
import { Navigate, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { RefreshCw, ShieldAlert } from "lucide-react";

export default function AdminGuard({ children }: { children: React.ReactNode }) {
  const { user, loading, isAdmin, authError, retryRoleHydration } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-muted-foreground text-sm font-display uppercase tracking-wider">Verifying ACP access…</p>
        </div>
      </div>
    );
  }

  if (authError) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-4">
        <div className="w-full max-w-md rounded-lg border border-border bg-card p-6 text-center">
          <ShieldAlert className="mx-auto mb-3 h-8 w-8 text-destructive" />
          <h1 className="font-display font-bold uppercase tracking-wider text-foreground">Access check failed</h1>
          <p className="mt-2 text-sm text-muted-foreground">{authError}</p>
          <Button type="button" onClick={() => { void retryRoleHydration(); }} className="mt-5 bg-primary text-primary-foreground">
            <RefreshCw className="mr-2 h-4 w-4" /> Retry access check
          </Button>
        </div>
      </div>
    );
  }

  const next = encodeURIComponent(location.pathname + location.search);
  if (!user) return <Navigate to={`/admin/login?next=${next}`} replace />;
  if (!isAdmin) return <Navigate to={`/admin/login?next=${next}`} replace />;

  return <>{children}</>;
}
