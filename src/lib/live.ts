import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { notify, playChime } from "@/lib/sound";

type Payload = { eventType: string; new: Record<string, unknown>; old: Record<string, unknown> };

/** One realtime subscription for the whole app: refreshes data, chimes and notifies. */
export function useLiveEvents(userId: string | null, isAdmin: boolean) {
  const qc = useQueryClient();
  useEffect(() => {
    if (!userId) return;
    const alert = (title: string, body: string) => { playChime(); notify(title, body); };
    const ch = supabase.channel(`live-${Math.random().toString(36).slice(2)}`);
    const filter = isAdmin ? undefined : `user_id=eq.${userId}`;
    const on = (table: string, cb: (p: Payload) => void) =>
      ch.on("postgres_changes" as never, { event: "*", schema: "public", table, ...(filter ? { filter } : {}) }, cb as never);

    on("chat_messages", (p) => {
      qc.invalidateQueries({ queryKey: ["chat"] });
      qc.invalidateQueries({ queryKey: ["admin-counts"] });
      if (p.eventType !== "INSERT") return;
      if (isAdmin && p.new["sender_role"] === "client") alert("Nuevo mensaje", String(p.new["content"] ?? "").slice(0, 80));
      if (!isAdmin && p.new["sender_role"] === "admin") alert("Naranja Truck", String(p.new["content"] ?? "").slice(0, 80));
    });
    on("orders", (p) => {
      if (isAdmin) {
        ["admin-counts", "admin-pending-orders", "admin-sales"].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
        if (p.eventType === "INSERT") alert("Nuevo pedido", "Llegó un pedido nuevo.");
      } else {
        ["my-orders", "balance", "stamps"].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
        if (p.eventType === "UPDATE" && p.new["status"] === "entregado" && p.old["status"] !== "entregado")
          alert("Pedido entregado", "Tu pedido fue entregado. ¡Que lo disfrutes!");
      }
    });
    on("recharges", (p) => {
      if (isAdmin) {
        ["admin-counts", "admin-recharges", "admin-recharge-history"].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
        if (p.eventType === "INSERT") alert("Nueva recarga", "Hay una solicitud de recarga por revisar.");
      } else {
        ["my-recharges", "balance"].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
        if (p.eventType === "UPDATE" && p.new["status"] === "aprobada") alert("Recarga aprobada", "Tu saldo ya está disponible.");
      }
    });
    ch.subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [userId, isAdmin, qc]);
}

async function headCount(q: PromiseLike<{ count: number | null }>) {
  return (await q).count ?? 0;
}

/** Pending work for the admin: orders to deliver, recharges to review, unread client messages. */
export function useAdminCounts(enabled: boolean) {
  return useQuery({
    queryKey: ["admin-counts"],
    enabled,
    refetchInterval: 60_000,
    queryFn: async () => {
      const [orders, recharges, chat] = await Promise.all([
        headCount(supabase.from("orders").select("id", { count: "exact", head: true }).eq("status", "pedido")),
        headCount(supabase.from("recharges").select("id", { count: "exact", head: true }).eq("status", "pendiente")),
        headCount(supabase.from("chat_messages").select("id", { count: "exact", head: true }).eq("sender_role", "client").eq("is_read", false)),
      ]);
      return { orders, recharges, chat, total: orders + recharges + chat };
    },
  });
}
