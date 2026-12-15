import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { CheckCircle2, Phone, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { friendlyError } from "@/lib/auth";
import { formatCOP, formatTime } from "@/lib/format";
import { itemLabel, type OrderRow } from "@/lib/orders";

export function AdminOrders() {
  const qc = useQueryClient();
  const [busy, setBusy] = useState<string | null>(null);
  const q = useQuery({
    queryKey: ["admin-pending-orders"],
    refetchInterval: 15_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("orders")
        .select("*, order_items(*)")
        .eq("status", "pedido")
        .order("created_at", { ascending: true });
      if (error) throw error;
      const orders = data as unknown as OrderRow[];
      const ids = [...new Set(orders.map((o) => o.user_id))];
      const { data: profiles } = ids.length
        ? await supabase.from("profiles").select("id, full_name, phone").in("id", ids)
        : { data: [] };
      const byId = new Map((profiles ?? []).map((p) => [p.id, p]));
      return orders.map((o) => ({ ...o, customer: byId.get(o.user_id) }));
    },
  });

  async function deliver(id: string) {
    setBusy(id);
    const { error } = await supabase.rpc("mark_delivered", { p_order_id: id });
    setBusy(null);
    if (error) { toast.error(friendlyError(error)); return; }
    toast.success("Pedido entregado");
    qc.invalidateQueries({ queryKey: ["admin-pending-orders"] });
    qc.invalidateQueries({ queryKey: ["admin-today"] });
  }

  if (q.isLoading) return <Loader2 className="mx-auto mt-6 size-6 animate-spin text-muted-foreground" />;
  if (!q.data?.length)
    return <p className="rounded-xl bg-card p-6 text-center text-muted-foreground shadow-soft">No hay pedidos por entregar.</p>;

  return (
    <ul className="space-y-3">
      {q.data.map((o) => (
        <li key={o.id} className="rounded-xl bg-card p-4 shadow-soft">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-lg font-extrabold">{o.customer?.full_name ?? "Cliente"}</p>
              {o.customer?.phone && (
                <a href={`tel:${o.customer.phone}`} className="flex items-center gap-1 text-sm font-semibold text-primary">
                  <Phone className="size-3.5" /> {o.customer.phone}
                </a>
              )}
            </div>
            <div className="text-right">
              <p className="text-sm text-muted-foreground">{formatTime(o.created_at)}</p>
              <p className="font-extrabold">{formatCOP(o.total)}</p>
              <p className={o.payment_method === "efectivo" ? "text-sm font-bold text-primary" : "text-sm font-bold text-success"}>
                {o.payment_method === "efectivo" ? "Cobrar en efectivo" : "Pagado con saldo"}
              </p>
            </div>
          </div>
          <ul className="mt-3 space-y-0.5 border-t pt-2 text-sm">
            {o.order_items?.map((i) => (
              <li key={i.id}><strong>{i.quantity}×</strong> {itemLabel(i)}</li>
            ))}
          </ul>
          <button
            onClick={() => deliver(o.id)}
            disabled={busy === o.id}
            className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-success font-extrabold text-success-foreground disabled:opacity-60"
          >
            {busy === o.id ? <Loader2 className="size-5 animate-spin" /> : <CheckCircle2 className="size-5" />}
            Marcar entregado
          </button>
        </li>
      ))}
    </ul>
  );
}
