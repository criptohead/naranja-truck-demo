import { redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

/** Only used by the client-only authenticated layout. RLS still protects data. */
export async function requireSignedIn() {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw redirect({ to: "/auth", replace: true });
  return { user: data.user };
}

export async function requireAdmin(userId: string) {
  const { data, error } = await supabase.from("user_roles").select("role").eq("user_id", userId);
  if (error || !data?.some((row) => row.role === "admin")) {
    throw redirect({ to: "/menu", replace: true });
  }
}