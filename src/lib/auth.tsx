import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useRouter } from "@tanstack/react-router";

export type Role = "cliente" | "admin";
export type Profile = { id: string; full_name: string | null; phone: string | null };

type AuthState = {
  session: Session | null;
  ready: boolean;
  userId: string | null;
  email: string | null;
  roles: Role[];
  profile: Profile | null;
  profileLoaded: boolean;
  refreshProfile: () => void;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const qc = useQueryClient();
  const router = useRouter();

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      setReady(true);
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") {
        queueMicrotask(() => { void router.invalidate(); });
        if (event === "SIGNED_OUT") qc.clear();
        else qc.invalidateQueries();
      }
    });
    supabase.auth.getSession().then(({ data: d }) => {
      setSession(d.session);
      setReady(true);
    });
    return () => data.subscription.unsubscribe();
  }, [qc, router]);

  const userId = session?.user.id ?? null;

  const rolesQ = useQuery({
    queryKey: ["roles", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase.from("user_roles").select("role").eq("user_id", userId!);
      if (error) throw error;
      return (data ?? []).map((r) => r.role as Role);
    },
  });

  const profileQ = useQuery({
    queryKey: ["profile", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, full_name, phone")
        .eq("id", userId!)
        .maybeSingle();
      if (error) throw error;
      return (data as Profile | null) ?? null;
    },
  });

  const value: AuthState = {
    session,
    ready,
    userId,
    email: session?.user.email ?? null,
    roles: rolesQ.data ?? [],
    profile: profileQ.data ?? null,
    profileLoaded: profileQ.isSuccess,
    refreshProfile: () => qc.invalidateQueries({ queryKey: ["profile", userId] }),
    signOut: async () => {
      await supabase.auth.signOut();
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}

/** Turns a database error into a friendly Spanish message. */
export function friendlyError(err: unknown): string {
  const msg = (err as { message?: string })?.message ?? "";
  if (/Saldo insuficiente/i.test(msg)) return "Saldo insuficiente. Recarga tu billetera o paga en efectivo.";
  if (/Failed to fetch|NetworkError|network/i.test(msg)) return "Sin conexión. Inténtalo de nuevo.";
  if (/iniciar sesión|JWT|not authenticated/i.test(msg)) return "Debes iniciar sesión.";
  return msg || "Algo salió mal. Inténtalo de nuevo.";
}
