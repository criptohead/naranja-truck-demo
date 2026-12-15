import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Wallet, Loader2, Copy, Check } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { friendlyError, useAuth } from "@/lib/auth";
import { formatCOP, formatDateTime } from "@/lib/format";
import { itemLabel, type OrderRow } from "@/lib/orders";
import { StatusPill } from "@/components/StatusPill";
import { StampDots } from "@/components/StampDots";
import { SignInPrompt } from "@/components/SignInPrompt";
import { cn } from "@/lib/utils";

const NEQUI_NUMBER = "3174919539";
const TU_LLAVE = "@3174919539";
const FACEBOOK_URL = "https://www.facebook.com/share/1F3RN1cDm7/";

export const Route = createFileRoute("/billetera")({
  head: () => ({
    meta: [
      { title: "Mi billetera — Naranja Truck" },
      { name: "description", content: "Tu saldo, tus sellos y tus pedidos en Naranja Truck." },
      { property: "og:title", content: "Mi billetera — Naranja Truck" },
      { property: "og:description", content: "Tu saldo, tus sellos y tus pedidos en Naranja Truck." },
    ],
  }),
  component: WalletPage,
});

const QUICK = [10000, 20000, 50000];

function WalletPage() {
  const { session, userId, ready, profile } = useAuth();
  const qc = useQueryClient();
  const [amount, setAmount] = useState("");
  const [sending, setSending] = useState(false);
  const [copiedField, setCopiedField] = useState<"nequi" | "llave" | null>(null);

  async function copyValue(value: string, field: "nequi" | "llave", label: string) {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = value;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
    }
    setCopiedField(field);
    toast.success(`${label} (${value}) copiado`);
    setTimeout(() => {
      setCopiedField((prev) => (prev === field ? null : prev));
    }, 2000);
  }

  const balanceQ = useQuery({
    queryKey: ["balance", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_balance", { p_user_id: userId! });
      if (error) throw error;
      return data as number;
    },
  });
  const stampsQ = useQuery({
    queryKey: ["stamps", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase.from("stamp_counters").select("count").eq("user_id", userId!).maybeSingle();
      if (error) throw error;
      return data?.count ?? 0;
    },
  });
  const rechargesQ = useQuery({
    queryKey: ["my-recharges", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("recharges")
        .select("*")
        .eq("user_id", userId!)
        .order("created_at", { ascending: false })
        .limit(10);
      if (error) throw error;
      return data;
    },
  });
  const ordersQ = useQuery({
    queryKey: ["my-orders", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("orders")
        .select("*, order_items(*)")
        .eq("user_id", userId!)
        .order("created_at", { ascending: false })
        .limit(30);
      if (error) throw error;
      return data as unknown as OrderRow[];
    },
  });

  if (!ready) return null;
  if (!session)
    return <SignInPrompt title="Tu billetera" text="Entra para ver tu saldo, recargar y juntar sellos." />;

  async function recharge(e: React.FormEvent) {
    e.preventDefault();
    const n = Number(amount.replace(/\D/g, ""));
    if (!Number.isInteger(n) || n < 1000 || n > 2000000) {
      { toast.error("La recarga debe ser entre $ 1.000 y $ 2.000.000"); return; }
    }
    setSending(true);
    const { error } = await supabase.from("recharges").insert({ user_id: userId!, amount: n });
    setSending(false);
    if (error) { toast.error(friendlyError(error)); return; }
    setAmount("");
    toast.success("Solicitud enviada. Paga por Nequi o Tu Llave y la aprobamos.");
    qc.invalidateQueries({ queryKey: ["my-recharges", userId] });
  }

  const pending = (rechargesQ.data ?? []).filter((r) => r.status === "pendiente");

  return (
    <div className="space-y-5 px-4 pt-5 pb-6">
      <h1 className="text-3xl font-extrabold">
        {profile?.full_name ? `Hola, ${profile.full_name.split(" ")[0]}` : "Mi billetera"}
      </h1>

      <section className="rounded-xl bg-primary p-5 text-primary-foreground shadow-lift">
        <p className="flex items-center gap-2 font-bold">
          <Wallet className="size-5" /> Saldo disponible
        </p>
        <p className="mt-1 text-4xl font-extrabold">
          {balanceQ.isLoading ? "…" : formatCOP(balanceQ.data ?? 0)}
        </p>
        {pending.length > 0 && (
          <p className="mt-2 text-sm font-semibold">
            {formatCOP(pending.reduce((a, r) => a + r.amount, 0))} en recargas por aprobar
          </p>
        )}
      </section>

      <section className="rounded-xl bg-card p-3.5 shadow-soft">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#1877F2] text-white shadow-sm">
              <svg className="size-5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M22 12c0-5.523-4.477-10-10-10S2 6.477 2 12c0 4.991 3.657 9.128 8.438 9.878v-6.987h-2.54V12h2.54V9.797c0-2.506 1.492-3.89 3.777-3.89 1.094 0 2.238.195 2.238.195v2.46h-1.26c-1.243 0-1.63.771-1.63 1.562V12h2.773l-.443 2.89h-2.33v6.988C18.343 21.128 22 16.991 22 12z" />
              </svg>
            </div>
            <div>
              <h2 className="text-sm font-extrabold">Comunidad Naranja Truck</h2>
              <p className="text-xs text-muted-foreground">
                Síguenos en Facebook para promos y novedades
              </p>
            </div>
          </div>

          <a
            href={FACEBOOK_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0 rounded-xl bg-[#1877F2] px-3.5 py-2 text-xs font-extrabold text-white shadow-sm transition-transform active:scale-95 hover:bg-[#166FE5]"
          >
            Seguir
          </a>
        </div>
      </section>

      <StampDots count={stampsQ.data ?? 0} />

      <section className="rounded-xl bg-card p-4 shadow-soft">
        <h2 className="font-extrabold">Recargar saldo</h2>
        <p className="text-sm text-muted-foreground">
          Transfiere por Nequi o Tu Llave, solicita tu recarga aquí y te la aprobamos.
        </p>

        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => copyValue(NEQUI_NUMBER, "nequi", "Nequi")}
            className="flex items-center justify-between rounded-xl border border-border bg-background px-3.5 py-2.5 text-left transition hover:border-primary"
          >
            <div>
              <span className="block text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                Nequi
              </span>
              <span className="text-sm font-extrabold">{NEQUI_NUMBER}</span>
            </div>
            <span className="inline-flex items-center gap-1 rounded-lg bg-primary-soft px-2.5 py-1 text-xs font-extrabold text-primary">
              {copiedField === "nequi" ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
              {copiedField === "nequi" ? "Copiado" : "Copiar"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => copyValue(TU_LLAVE, "llave", "Tu Llave")}
            className="flex items-center justify-between rounded-xl border border-border bg-background px-3.5 py-2.5 text-left transition hover:border-primary"
          >
            <div>
              <span className="block text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                Tu Llave
              </span>
              <span className="text-sm font-extrabold">{TU_LLAVE}</span>
            </div>
            <span className="inline-flex items-center gap-1 rounded-lg bg-primary-soft px-2.5 py-1 text-xs font-extrabold text-primary">
              {copiedField === "llave" ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
              {copiedField === "llave" ? "Copiado" : "Copiar"}
            </span>
          </button>
        </div>

        <div className="mt-3 flex gap-2">
          {QUICK.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => setAmount(String(q))}
              className={cn(
                "flex-1 rounded-full border-2 py-1.5 text-sm font-bold",
                Number(amount) === q ? "border-primary bg-primary-soft" : "border-border",
              )}
            >
              {formatCOP(q)}
            </button>
          ))}
        </div>
        <form onSubmit={recharge} className="mt-3 flex gap-2">
          <input
            inputMode="numeric"
            placeholder="Otro valor"
            value={amount ? formatCOP(Number(amount.replace(/\D/g, ""))) : ""}
            onChange={(e) => setAmount(e.target.value.replace(/\D/g, "").slice(0, 7))}
            className="h-12 flex-1 rounded-xl border bg-background px-3 text-base font-bold outline-none focus:ring-2 focus:ring-ring"
            aria-label="Valor de la recarga"
          />
          <button
            disabled={sending || !amount}
            className="flex h-12 items-center gap-2 rounded-xl bg-success px-5 font-extrabold text-success-foreground disabled:opacity-50"
          >
            {sending && <Loader2 className="size-4 animate-spin" />}
            Solicitar
          </button>
        </form>
        {(rechargesQ.data ?? []).length > 0 && (
          <ul className="mt-4 divide-y">
            {rechargesQ.data!.map((r) => (
              <li key={r.id} className="flex items-center justify-between py-2 text-sm">
                <span className="text-muted-foreground">{formatDateTime(r.created_at)}</span>
                <span className="flex items-center gap-2">
                  <StatusPill status={r.status} />
                  <span className="font-bold">{formatCOP(r.amount)}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="mb-2 text-xl font-extrabold">Mis pedidos</h2>
        {ordersQ.data?.length === 0 && <p className="text-muted-foreground">Aún no has hecho pedidos.</p>}
        <ul className="space-y-3">
          {(ordersQ.data ?? []).map((o) => (
            <li key={o.id} className="rounded-xl bg-card p-4 shadow-soft">
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">
                  {formatDateTime(o.created_at)} · {o.payment_method === "saldo" ? "Saldo" : "Efectivo"}
                </span>
                <StatusPill status={o.status} />
              </div>
              <ul className="mt-2 space-y-0.5 text-sm">
                {o.order_items?.map((i) => (
                  <li key={i.id} className="flex justify-between gap-2">
                    <span>
                      {i.quantity}× {itemLabel(i)}
                      {i.is_promo && <span className="ml-1 font-bold text-success">· Promo 6.º al 50%</span>}
                    </span>
                    <span className="font-semibold">{formatCOP(i.subtotal)}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-right font-extrabold">{formatCOP(o.total)}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
