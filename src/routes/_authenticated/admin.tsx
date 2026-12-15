import { PromoAdminCard } from "@/components/admin/PromoAdminCard";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useAdminCounts } from "@/lib/live";
import { AdminCategories } from "@/components/admin/AdminCategories";
import { Check, X, Loader2, Store } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { friendlyError, useAuth } from "@/lib/auth";
import { formatCOP, formatDateTime } from "@/lib/format";
import { AdminOrders } from "@/components/admin/AdminOrders";
import { AdminClients } from "@/components/admin/AdminClients";
import { AdminChat } from "@/components/admin/AdminChat";
import { AdminProducts } from "@/components/admin/AdminProducts";
import { itemLabel, type OrderRow } from "@/lib/orders";
import { StatusPill } from "@/components/StatusPill";
import { cn } from "@/lib/utils";
import { requireAdmin } from "@/lib/auth-access";

export const Route = createFileRoute("/_authenticated/admin")({
  beforeLoad: ({ context }) => requireAdmin(context.user.id),
  head: () => ({
    meta: [
      { title: "Administración — Naranja Truck" },
      { name: "description", content: "Pedidos, recargas, ventas, productos y clientes de Naranja Truck." },
      { property: "og:title", content: "Administración — Naranja Truck" },
      { property: "og:description", content: "Pedidos, recargas, ventas, productos y clientes de Naranja Truck." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdminPage,
});

type Tab = "pedidos" | "recargas" | "ventas" | "productos" | "clientes" | "chat" | "categorias";

function StoreSwitchCard() {
  const qc = useQueryClient();
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("Abrimos mañana a las 5:00 AM");

  const statusQ = useQuery({
    queryKey: ["store-status"],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("store_status")
        .select("*")
        .eq("id", 1)
        .single();
      if (error) throw error;
      return data as { id: number; is_open: boolean; reopen_message: string };
    },
  });

  useEffect(() => {
    if (statusQ.data?.reopen_message) {
      setMsg(statusQ.data.reopen_message);
    }
  }, [statusQ.data?.reopen_message]);

  const isOpen = statusQ.data?.is_open ?? true;

  async function saveStatus(nextOpen: boolean, nextMsg: string) {
    setSaving(true);
    const { error } = await (supabase as any)
      .from("store_status")
      .update({
        is_open: nextOpen,
        reopen_message: nextMsg.trim() || "Abrimos mañana a las 5:00 AM",
        updated_at: new Date().toISOString(),
      })
      .eq("id", 1);
    setSaving(false);
    if (error) {
      toast.error(friendlyError(error));
      return;
    }
    qc.invalidateQueries({ queryKey: ["store-status"] });
    toast.success(nextOpen ? "Naranja Truck ABIERTO para pedidos" : "Naranja Truck CERRADO");
  }

  return (
    <div className="mt-4 rounded-xl border bg-card p-3.5 shadow-soft">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span
            className={cn(
              "flex size-9 items-center justify-center rounded-full",
              isOpen ? "bg-success/15 text-success" : "bg-destructive/15 text-destructive",
            )}
          >
            <Store className="size-5" />
          </span>
          <div>
            <p className="text-sm font-extrabold">
              Estado del camión:{" "}
              <span className={isOpen ? "text-success" : "text-destructive"}>
                {isOpen ? "ABIERTO" : "CERRADO"}
              </span>
            </p>
            <p className="text-xs text-muted-foreground">
              {isOpen ? "Recibiendo pedidos normalmente" : "Pedidos pausados para clientes"}
            </p>
          </div>
        </div>
        <button
          type="button"
          disabled={saving || statusQ.isLoading}
          onClick={() => saveStatus(!isOpen, msg)}
          className={cn(
            "rounded-xl px-3.5 py-2 text-xs font-extrabold text-white shadow-soft transition-opacity disabled:opacity-50 sm:text-sm",
            isOpen ? "bg-destructive" : "bg-success",
          )}
        >
          {saving ? "..." : isOpen ? "Cerrar camión" : "Abrir camión"}
        </button>
      </div>

      {!isOpen && (
        <div className="mt-3 flex gap-2 border-t pt-3">
          <input
            type="text"
            value={msg}
            onChange={(e) => setMsg(e.target.value)}
            placeholder="Ej: Abrimos mañana a las 5:00 AM"
            className="flex-1 rounded-lg border bg-background px-3 py-1.5 text-xs outline-none focus:border-primary sm:text-sm"
          />
          <button
            type="button"
            disabled={saving}
            onClick={() => saveStatus(false, msg)}
            className="rounded-lg bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground"
          >
            Guardar hora
          </button>
        </div>
      )}
    </div>
  );
}

function AdminPage() {
  const { session, roles } = useAuth();
  const [tab, setTab] = useState<Tab>("pedidos");
  const isAdmin = !!session && roles.includes("admin");
  const counts = useAdminCounts(isAdmin).data;

  return (
    <div className="px-4 pt-5">
      <h1 className="text-3xl font-extrabold">Administración</h1>
      <StoreSwitchCard />
      <div className="mt-4 grid grid-cols-3 gap-1 rounded-xl bg-muted p-1 sm:grid-cols-7">
        {(
          [
            ["pedidos", "Pedidos"],
            ["recargas", "Recargas"],
            ["ventas", "Ventas"],
            ["productos", "Productos"],
            ["clientes", "Clientes"],
            ["chat", "Chat clientes"],
            ["categorias", "Categorías"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={cn(
              "rounded-lg px-1 py-2 text-xs font-bold sm:text-sm",
              tab === id ? "bg-card shadow-soft" : "text-muted-foreground",
            )}
          >
            <span className="relative inline-flex items-center gap-1">
              {label}
              {(() => {
                const n = id === "pedidos" ? counts?.orders : id === "recargas" ? counts?.recharges : id === "chat" ? counts?.chat : 0;
                return n ? <span className="min-w-4 rounded-full bg-destructive px-1 text-[10px] font-bold leading-4 text-destructive-foreground">{n}</span> : null;
              })()}
            </span>
          </button>
        ))}
      </div>
      <div className="mt-4">
        {tab === "pedidos" && <AdminOrders />}
        {tab === "recargas" && <Recharges />}
        {tab === "ventas" && <Sales />}
       {tab === "productos" && (
          <div className="space-y-6">
            <PromoAdminCard />
            <AdminProducts />
          </div>
        )}
        {tab === "clientes" && <AdminClients />}
        {tab === "chat" && <AdminChat />}
        {tab === "categorias" && <AdminCategories />}
      </div>
    </div>
  );
}

async function profilesFor(ids: string[]) {
  if (!ids.length) return new Map<string, { full_name: string | null; phone: string | null; email?: string | null }>();
  const { data } = await supabase.from("profiles").select("*").in("id", ids);
  return new Map((data ?? []).map((p: any) => [p.id, p]));
}

type RechargePeriod = "dia" | "semana" | "mes" | "anio" | "todo";
const RECHARGE_PERIODS: [RechargePeriod, string][] = [
  ["dia", "Hoy"],
  ["semana", "Semana"],
  ["mes", "Mes"],
  ["anio", "Año"],
  ["todo", "Todo"],
];

function rechargePeriodStart(p: RechargePeriod) {
  if (p === "todo") return null;
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  if (p === "semana") d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  if (p === "mes") d.setDate(1);
  if (p === "anio") d.setMonth(0, 1);
  return d;
}

function Recharges() {
  const qc = useQueryClient();
  const [busy, setBusy] = useState<string | null>(null);
  const [period, setPeriod] = useState<RechargePeriod>("mes");

  const q = useQuery({
    queryKey: ["admin-recharges", period],
    refetchInterval: 15_000,
    queryFn: async () => {
      let query = supabase
        .from("recharges")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(1000);

      const start = rechargePeriodStart(period);
      if (start) {
        query = query.gte("created_at", start.toISOString());
      }

      const { data, error } = await query;
      if (error) throw error;
      const map = await profilesFor([...new Set(data.map((r) => r.user_id))]);
      return data.map((r) => ({ ...r, customer: map.get(r.user_id) }));
    },
  });

  async function review(id: string, approve: boolean) {
    setBusy(id);
    const { error } = await supabase.rpc("review_recharge", { p_recharge_id: id, p_approve: approve });
    setBusy(null);
    if (error) {
      toast.error(friendlyError(error));
      return;
    }
    toast.success(approve ? "Recarga aprobada" : "Recarga rechazada");
    qc.invalidateQueries({ queryKey: ["admin-recharges"] });
  }

  const allRecharges = q.data ?? [];
  const pendingRecharges = allRecharges.filter((r) => r.status === "pendiente");
  const approvedRecharges = allRecharges.filter((r) => r.status === "aprobada");
  const totalApprovedCOP = approvedRecharges.reduce((sum, r) => sum + Number(r.amount || 0), 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-xl font-extrabold">Historial y aprobación de recargas</h2>
        <div className="grid grid-cols-5 gap-1 rounded-xl bg-muted p-1">
          {RECHARGE_PERIODS.map(([id, label]) => (
            <button
              key={id}
              onClick={() => setPeriod(id)}
              className={cn(
                "rounded-lg px-2 py-1.5 text-xs font-bold sm:text-sm",
                period === id ? "bg-card shadow-soft" : "text-muted-foreground",
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-xl bg-card p-4 shadow-soft">
          <p className="text-sm text-muted-foreground">Total recargas aprobadas</p>
          <p className="mt-1 text-2xl font-extrabold text-success">{formatCOP(totalApprovedCOP)}</p>
        </div>
        <div className="rounded-xl bg-card p-4 shadow-soft">
          <p className="text-sm text-muted-foreground">Cantidad de recargas aprobadas</p>
          <p className="mt-1 text-2xl font-extrabold">{approvedRecharges.length}</p>
        </div>
      </div>

      {pendingRecharges.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-sm font-extrabold uppercase tracking-wide text-muted-foreground">
            Pendientes por revisar ({pendingRecharges.length})
          </h3>
          <ul className="space-y-2">
            {pendingRecharges.map((r) => (
              <li key={r.id} className="flex items-center gap-3 rounded-xl border border-primary/30 bg-card p-4 shadow-soft">
                <div className="min-w-0 flex-1">
                  <p className="font-extrabold">{r.customer?.full_name ?? "Cliente"}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {r.customer?.email || r.customer?.phone || "Sin contacto"} · {formatDateTime(r.created_at)}
                  </p>
                  <p className="mt-1 text-xl font-extrabold">{formatCOP(r.amount)}</p>
                </div>
                <button
                  aria-label="Rechazar"
                  disabled={busy === r.id}
                  onClick={() => review(r.id, false)}
                  className="flex size-11 shrink-0 items-center justify-center rounded-full border-2 text-muted-foreground hover:bg-muted"
                >
                  <X className="size-5" />
                </button>
                <button
                  aria-label="Aprobar"
                  disabled={busy === r.id}
                  onClick={() => review(r.id, true)}
                  className="flex size-11 shrink-0 items-center justify-center rounded-full bg-success text-success-foreground"
                >
                  {busy === r.id ? <Loader2 className="size-5 animate-spin" /> : <Check className="size-6" strokeWidth={3} />}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {q.isLoading ? (
        <Loader2 className="mx-auto mt-6 size-6 animate-spin text-muted-foreground" />
      ) : allRecharges.length === 0 ? (
        <p className="rounded-xl bg-card p-6 text-center text-muted-foreground shadow-soft">
          No hay recargas registradas en este período.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl bg-card shadow-soft">
          <table className="w-full text-left text-sm">
            <thead className="border-b bg-muted/50 text-xs font-bold uppercase text-muted-foreground">
              <tr>
                <th className="px-3 py-3">Fecha y hora</th>
                <th className="px-3 py-3">Cliente</th>
                <th className="px-3 py-3">Correo / Teléfono</th>
                <th className="px-3 py-3 text-right">Monto (COP)</th>
                <th className="px-3 py-3 text-center">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {allRecharges.map((r) => (
                <tr key={r.id} className="hover:bg-muted/30">
                  <td className="whitespace-nowrap px-3 py-3 text-xs text-muted-foreground">
                    {formatDateTime(r.created_at)}
                  </td>
                  <td className="px-3 py-3 font-bold">
                    {r.customer?.full_name ?? "Cliente"}
                  </td>
                  <td className="px-3 py-3 text-xs text-muted-foreground">
                    {r.customer?.email || r.customer?.phone || "—"}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-right font-extrabold">
                    {formatCOP(r.amount)}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-center">
                    <span
                      className={cn(
                        "inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold capitalize",
                        r.status === "aprobada" && "bg-success/15 text-success",
                        r.status === "pendiente" && "bg-amber-500/15 text-amber-700",
                        r.status === "rechazada" && "bg-destructive/15 text-destructive",
                      )}
                    >
                      {r.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

type Period = "dia" | "semana" | "mes" | "anio";
const PERIODS: [Period, string][] = [["dia", "Hoy"], ["semana", "Esta semana"], ["mes", "Este mes"], ["anio", "Este año"]];

function periodStart(p: Period) {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  if (p === "semana") d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  if (p === "mes") d.setDate(1);
  if (p === "anio") d.setMonth(0, 1);
  return d;
}

function Sales() {
  const [period, setPeriod] = useState<Period>("dia");
  const q = useQuery({
    queryKey: ["admin-sales", period],
    refetchInterval: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("orders")
        .select("*, order_items(*)")
        .in("status", ["pedido", "entregado"])
        .gte("created_at", periodStart(period).toISOString())
        .order("created_at", { ascending: false })
        .limit(1000);
      if (error) throw error;
      const orders = data as unknown as OrderRow[];
      const map = await profilesFor([...new Set(orders.map((o) => o.user_id))]);
      return orders.map((o) => ({ ...o, customer: map.get(o.user_id) }));
    },
  });

  const orders = q.data ?? [];
  const total = orders.reduce((a, o) => a + o.total, 0);
  const stats = [
    { label: "Total vendido", value: formatCOP(total) },
    { label: "Pedidos", value: String(orders.length) },
    { label: "Ticket promedio", value: formatCOP(orders.length ? total / orders.length : 0) },
  ];

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-extrabold">Registro y estadísticas de ventas</h2>
      <div className="grid grid-cols-4 gap-1 rounded-xl bg-muted p-1">
        {PERIODS.map(([id, label]) => (
          <button key={id} onClick={() => setPeriod(id)}
            className={cn("rounded-lg px-1 py-2 text-xs font-bold sm:text-sm", period === id ? "bg-card shadow-soft" : "text-muted-foreground")}>
            {label}
          </button>
        ))}
      </div>
      {q.isLoading ? (
        <Loader2 className="mx-auto mt-6 size-6 animate-spin text-muted-foreground" />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {stats.map((s) => (
              <div key={s.label} className="rounded-xl bg-card p-3 shadow-soft">
                <p className="text-sm text-muted-foreground">{s.label}</p>
                <p className="text-xl font-extrabold">{s.value}</p>
              </div>
            ))}
          </div>
          <ul className="divide-y rounded-xl bg-card shadow-soft">
            {orders.map((o) => (
              <li key={o.id} className="flex items-start justify-between gap-3 p-3">
                <div className="min-w-0">
                  <p className="font-bold">{o.customer?.full_name ?? "Cliente"}</p>
                  <p className="text-sm text-muted-foreground">
                    {formatDateTime(o.created_at)} · {o.payment_method === "saldo" ? "Saldo" : "Efectivo"}
                  </p>
                  <p className="mt-1 text-sm">
                    {(o.order_items ?? []).map((i) => `${i.quantity}× ${itemLabel(i)}`).join(" · ")}
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <span className="font-extrabold">{formatCOP(o.total)}</span>
                  <StatusPill status={o.status} />
                </div>
              </li>
            ))}
            {orders.length === 0 && <li className="p-6 text-center text-muted-foreground">No hay ventas en este período.</li>}
          </ul>
        </>
      )}
    </div>
  );
}
