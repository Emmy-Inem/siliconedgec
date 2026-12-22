import { createContext, useContext, useEffect, useState, useRef, ReactNode } from "react";
import { safeAuthRedirect } from "@/lib/auth-redirect";
import { User, Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { AdminRole, ROLE_RANK, StaffRole } from "@/lib/admin-permissions";

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  isAdmin: boolean;
  adminRole: AdminRole;
  passwordRecovery: boolean;
  clearPasswordRecovery: () => void;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  session: null,
  loading: true,
  isAdmin: false,
  adminRole: null,
  passwordRecovery: false,
  clearPasswordRecovery: () => {},
  signOut: async () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [adminRole, setAdminRole] = useState<AdminRole>(null);
  const [passwordRecovery, setPasswordRecovery] = useState(false);
  const recordedLoginUser = useRef<string | null>(null);

  const checkAdminRole = async (userId: string) => {
    try {
      // Single query against user_roles - pull every role for the user, then
      // pick the highest-priority one via ROLE_RANK.
      const { data, error } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", userId);
      if (error || !data || data.length === 0) {
        setAdminRole(null);
        return;
      }
      const roles = data
        .map((r) => r.role as StaffRole | "user")
        .filter((r): r is StaffRole => r in ROLE_RANK);
      if (roles.length === 0) {
        setAdminRole(null);
        return;
      }
      roles.sort((a, b) => ROLE_RANK[b] - ROLE_RANK[a]);
      setAdminRole(roles[0]);
    } catch {
      setAdminRole(null);
    }
  };

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        setSession(session);
        setUser(session?.user ?? null);
        if (event === "PASSWORD_RECOVERY") {
          setPasswordRecovery(true);
        } else if (event === "SIGNED_OUT") {
          setPasswordRecovery(false);
        }
        if (session?.user) {
          if ((event === "SIGNED_IN" || event === "INITIAL_SESSION") && recordedLoginUser.current !== session.user.id) {
            recordedLoginUser.current = session.user.id;
            // Run outside the auth callback; the server deduplicates and uses
            // the authenticated session's creation time, never page-load time.
            setTimeout(() => { void supabase.rpc("record_analytics_login"); }, 0);
          }
          // Never start a Supabase request while its auth callback holds the lock.
          setTimeout(() => { void checkAdminRole(session.user.id).finally(() => setLoading(false)); }, 0);
          // After OAuth callback, the user often lands on "/" (default OAuth
          // redirect_uri). If a post-auth destination was stashed by the
          // influencer flow, honor it here.
          if (event === "SIGNED_IN") {
            try {
              const dest = sessionStorage.getItem("sec_post_auth_redirect");
              if (dest) {
                const path = window.location.pathname;
                if (path === "/" || path.startsWith("/sign-in") || path.startsWith("/sign-up")) {
                  sessionStorage.removeItem("sec_post_auth_redirect");
                  // Defer to next tick so React has finished updating auth state.
                  setTimeout(() => {
                    window.location.replace(safeAuthRedirect(dest));
                  }, 50);
                }
              }
            } catch {}
          }
        } else {
          recordedLoginUser.current = null;
          setAdminRole(null);
          setLoading(false);
        }
      }
    );

    // The listener delivers INITIAL_SESSION; avoid a competing getSession result.
    return () => subscription.unsubscribe();
  }, []);

  const signOut = async () => {
    await supabase.auth.signOut();
  };

  const clearPasswordRecovery = () => setPasswordRecovery(false);

  // isAdmin = "any staff role" - gates entry to /admin. The route-level
  // canAccessRoute guard in AdminLayout then narrows what each role sees.
  const isAdmin = adminRole !== null;

  return (
    <AuthContext.Provider value={{ user, session, loading, isAdmin, adminRole, passwordRecovery, clearPasswordRecovery, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
