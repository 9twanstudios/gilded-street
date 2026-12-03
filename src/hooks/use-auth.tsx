import { createContext, useContext, useEffect, useState, useCallback, useMemo, useRef } from "react";
import { User, Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  authError: string | null;
  retryRoleHydration: () => Promise<void>;
  isAdmin: boolean;
  isCreator: boolean;
  capabilities: string[];
  hasCapability: (cap: string) => boolean;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  session: null,
  loading: true,
  authError: null,
  retryRoleHydration: async () => {},
  isAdmin: false,
  isCreator: false,
  capabilities: [],
  hasCapability: () => false,
  signOut: async () => {},
});

function deriveCapabilities(roles: string[]): string[] {
  const caps = new Set<string>();
  if (roles.includes("admin")) {
    [
      "acp.access",
      "products.moderate",
      "products.delete",
      "orders.manage",
      "withdrawals.approve",
      "settings.update",
      "finance.view",
      "users.manage",
      "qr.manage",
      "seo.manage",
      "analytics.view",
    ].forEach((capability) => caps.add(capability));
  }
  if (roles.includes("creator")) {
    ["products.create_own", "products.update_own", "wallet.view_own"].forEach((capability) => caps.add(capability));
  }
  caps.add("orders.create_own");
  caps.add("wallet.view_own");
  return Array.from(caps);
}

function messageOf(error: unknown) {
  return error instanceof Error ? error.message : "Your account permissions could not be verified.";
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isCreator, setIsCreator] = useState(false);
  const [capabilities, setCapabilities] = useState<string[]>([]);
  const roleRequest = useRef(0);
  const mounted = useRef(true);

  const clearRoles = useCallback(() => {
    setIsAdmin(false);
    setIsCreator(false);
    setCapabilities([]);
  }, []);

  const resolveSession = useCallback((nextSession: Session | null) => {
    const requestId = ++roleRequest.current;
    setSession(nextSession);
    setUser(nextSession?.user ?? null);
    setAuthError(null);

    if (!nextSession) {
      clearRoles();
      setLoading(false);
      return;
    }

    // Never make an access decision using roles from the previous session.
    clearRoles();
    setLoading(true);

    // Keep Supabase calls outside the synchronous auth-state callback.
    setTimeout(async () => {
      if (!mounted.current || roleRequest.current !== requestId) return;
      try {
        const { data, error } = await supabase
          .from("user_roles")
          .select("role")
          .eq("user_id", nextSession.user.id);
        if (error) throw error;
        if (!mounted.current || roleRequest.current !== requestId) return;

        const roles = data?.map((row) => row.role as string) ?? [];
        setIsAdmin(roles.includes("admin"));
        setIsCreator(roles.includes("creator"));
        setCapabilities(deriveCapabilities(roles));
        setAuthError(null);
      } catch (error) {
        if (!mounted.current || roleRequest.current !== requestId) return;
        clearRoles();
        setAuthError(messageOf(error));
      } finally {
        if (mounted.current && roleRequest.current === requestId) setLoading(false);
      }
    }, 0);
  }, [clearRoles]);

  const retryRoleHydration = useCallback(async () => {
    setLoading(true);
    setAuthError(null);
    try {
      const { data: { session: currentSession }, error } = await supabase.auth.getSession();
      if (error) throw error;
      resolveSession(currentSession);
    } catch (error) {
      setAuthError(messageOf(error));
      setLoading(false);
    }
  }, [resolveSession]);

  useEffect(() => {
    mounted.current = true;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted.current) return;
      resolveSession(nextSession);
    });

    (async () => {
      try {
        const { data: { session: currentSession }, error } = await supabase.auth.getSession();
        if (error) throw error;
        if (mounted.current) resolveSession(currentSession);
      } catch (error) {
        if (mounted.current) {
          clearRoles();
          setAuthError(messageOf(error));
          setLoading(false);
        }
      }
    })();

    return () => {
      mounted.current = false;
      roleRequest.current += 1;
      subscription.unsubscribe();
    };
  }, [clearRoles, resolveSession]);

  const signOut = useCallback(async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  }, []);

  const hasCapability = useCallback((cap: string) => capabilities.includes(cap), [capabilities]);

  const value = useMemo(
    () => ({
      user,
      session,
      loading,
      authError,
      retryRoleHydration,
      isAdmin,
      isCreator,
      capabilities,
      hasCapability,
      signOut,
    }),
    [user, session, loading, authError, retryRoleHydration, isAdmin, isCreator, capabilities, hasCapability, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
