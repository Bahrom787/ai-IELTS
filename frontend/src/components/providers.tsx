"use client";

import { ThemeProvider, useTheme } from "next-themes";
import { useRouter } from "next/navigation";
import * as React from "react";
import { Toaster } from "sonner";

import { TooltipProvider } from "@/components/ui/tooltip";
import { ApiError, get, post } from "@/lib/api";
import type { User } from "@/lib/types";

type AuthState = {
  user: User | null;
  loading: boolean;
  setUser: (u: User | null) => void;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = React.createContext<AuthState | null>(null);

export function useAuth() {
  const ctx = React.useContext(AuthContext);
  if (!ctx) throw new Error("useAuth outside provider");
  return ctx;
}

/** Redirects to /login (with ?next=) when there is no session. Optionally requires admin. */
export function useRequireUser(opts: { admin?: boolean } = {}) {
  const auth = useAuth();
  const router = useRouter();
  React.useEffect(() => {
    if (auth.loading) return;
    if (!auth.user) {
      const next = typeof window !== "undefined" ? window.location.pathname + window.location.search : "/dashboard";
      router.replace(`/login?next=${encodeURIComponent(next)}`);
    } else if (opts.admin && auth.user.role !== "admin") {
      router.replace("/dashboard");
    }
  }, [auth.loading, auth.user, router, opts.admin]);
  return auth;
}

function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = React.useState<User | null>(null);
  const [loading, setLoading] = React.useState(true);

  const refresh = React.useCallback(async () => {
    try {
      setUser(await get<User>("/auth/me"));
    } catch (e) {
      if (!(e instanceof ApiError && e.status === 401)) console.error(e);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    // Loads the session once on mount; state is set after the request resolves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh();
  }, [refresh]);

  const logout = React.useCallback(async () => {
    await post("/auth/logout").catch(() => undefined);
    setUser(null);
    window.location.href = "/login";
  }, []);

  const value = React.useMemo(() => ({ user, loading, setUser, refresh, logout }), [user, loading, refresh, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

function ThemedToaster() {
  const { resolvedTheme } = useTheme();
  return <Toaster theme={resolvedTheme === "dark" ? "dark" : "light"} position="bottom-right" richColors closeButton />;
}

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem disableTransitionOnChange>
      <TooltipProvider delayDuration={200}>
        <AuthProvider>{children}</AuthProvider>
        <ThemedToaster />
      </TooltipProvider>
    </ThemeProvider>
  );
}
