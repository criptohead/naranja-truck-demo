import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Trash2, Wallet, Banknote, ShoppingBag, Sparkles, Loader2, Clock } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { cart, cartEstimate, useCart } from "@/lib/cart";
import { formatCOP } from "@/lib/format";
import { friendlyError, useAuth } from "@/lib/auth";
import { getTruckId } from "@/lib/truck";
import { enqueueOrder } from "@/lib/order-queue";
import { useOnline } from "@/lib/use-online";
import type { Quote } from "@/lib/orders";
import { Stepper } from "@/components/JuiceBuilder";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/carrito")({
  head: () => ({
    meta: [
      { title: "Tu pedido — Naranja Truck" },
      { name: "description", content: "Revisa tu pedido, elige cómo pagar y confírmalo." },
      { property: "og:title", content: "Tu pedido — Naranja Truck" },
      { property: "og:description", content: "Revisa tu pedido, elige cómo pagar y confírmalo." },
    ],
  }),
  component: CartPage,
});

function CartPage() {
  const items = useCart();
  const { session, userId } = useAuth();
  const online = useOnline();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [method, setMethod] = useState<"saldo" | "efectivo">("efectivo");
  const [submitting, setSubmitting] = useState(false);

  const statusQ = useQuery({
    queryKey: ["store-status"],
    refetchInterval: 15_000,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("store_status")
        .select("*")
        .eq("id", 1)
        .single();
      if (error) return { is_open: true, reopen_message: "Abrimos mañana a las 5:00 AM" };
      return data as { is_open: boolean; reopen_message: string };
    },
  });

  const isOpen = statusQ.data?.is_open ?? true;
  const reopenMessage = statusQ.data?.reopen_message || "Abrimos mañana a las 5:00 AM";

  const payload = cart.toPayload(items);
  const quoteQ = useQuery({
    queryKey: ["quote", userId, payload],
    enabled: items.length > 0 && online,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("quote_order", { p_items: payload });
      if (error) throw error;
      return data as unknown as Quote;
    },
  });

  const quote = quoteQ.data;
  const promoLines = quote?.lines.filter((l) => l.is_promo) ?? [];
  const subtotalFull = quote
    ? quote.lines.reduce((a, l) => a + l.full_unit_price * l.quantity, 0)
    : cartEstimate(items);
  const total = quote?.total ?? cartEstimate(items);
  const balance = quote?.balance;
  const insufficient = method === "saldo" && balance != null && balance < total;

  async function confirm() {
    if (!session) return;
    if (!isOpen) {
      toast.error(`Naranja Truck está cerrado. ${reopenMessage}`);
      return;
    }
    if (!online) {
      enqueueOrder({ items: payload, payment_method: method, truck_id: getTruckId() });
      cart.clear();
      toast.success("Sin conexión: guardamos tu pedido y lo enviaremos al volver la señal.");
      return;
    }
    setSubmitting(true);
    const { data, error } = await supabase.rpc("confirm_order", {
      p_items: payload,
      p_payment_method: method,
      p_truck_id: getTruckId(),
    });
    setSubmitting(false);
    if (error) { toast.error(friendlyError(error)); return; }
    const res = data as { total: number };
    cart.clear();
    qc.invalidateQueries();
    toast.success(`¡Pedido confirmado por ${formatCOP(res.total)}! Ya lo estamos preparando.`);
    navigate({ to: "/billetera" });
  }

  if (items.length === 0) {
    return (
      <div className="mx-4 mt-10 flex flex-col items-center text-center">
        <span className="flex size-16 items-center justify-center rounded-full bg-primary-soft text-primary">
          <ShoppingBag className="size-8" />
        </span>
        <h1 className="mt-4 text-2xl font-extrabold">Tu pedido está vacío</h1>
        <p className="mt-1 text-muted-foreground">Agrega un jugo o algo para picar.</p>
        <Link to="/menu" className="mt-5 inline-flex h-12 items-center rounded-xl bg-primary px-6 font-bold text-primary-foreground">
          Ver el menú
        </Link>
      </div>
    );
  }

  return (
    <div className="px-4 pt-5">
      <h1 className="text-3xl font-extrabold">Tu pedido</h1>

      {!isOpen && (
        <div className="mt-4 flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-amber-950">
          <Clock className="mt-0.5 size-5 shrink-0 text-amber-700" />
          <div className="text-sm">
            <p className="font-extrabold">Naranja Truck está cerrado en este momento</p>
            <p className="mt-0.5 font-semibold text-amber-900">{reopenMessage}</p>
            <p className="mt-1 text-xs text-amber-900/85">
              Puedes dejar listo tu carrito o recargar tu{" "}
              <Link to="/billetera" className="font-bold underline">
                Billetera
              </Link>{" "}
              y confirmar apenas abramos.
            </p>
          </div>
        </div>
      )}

      <ul className="mt-4 space-y-3">
        {items.map((i) => (
          <li key={i.key} className="rounded-xl bg-card p-4 shadow-soft">
            <div className="flex items-start gap-3">
              <div className="flex-1">
                <p className="font-extrabold">
                  {i.name}
                  {i.sizeLabel && <span className="ml-1.5 font-semibold text-muted-foreground">{i.sizeLabel}</span>}
                </p>
                {i.vitaminNames.length > 0 && (
                  <p className="mt-0.5 text-sm text-muted-foreground">+ {i.vitaminNames.join(", ")}</p>
                )}
                <p className="mt-1 text-sm font-bold">{formatCOP(i.unitEstimate)} c/u</p>
              </div>
              <button
                aria-label={`Quitar ${i.name}`}
                onClick={() => cart.remove(i.key)}
                className="rounded-full p-2 text-muted-foreground hover:bg-muted"
              >
                <Trash2 className="size-5" />
              </button>
            </div>
            <div className="mt-3 flex items-center justify-between">
              <Stepper value={i.quantity} onChange={(n) => cart.setQty(i.key, n)} />
              <span className="text-lg font-extrabold">{formatCOP(i.unitEstimate * i.quantity)}</span>
            </div>
          </li>
        ))}
      </ul>

      <section className="mt-5 rounded-xl bg-card p-4 shadow-soft">
        <div className="flex justify-between text-muted-foreground">
          <span>Subtotal</span>
          <span className="font-bold">{formatCOP(subtotalFull)}</span>
        </div>
        {promoLines.map((l, idx) => (
          <div key={idx} className="mt-2 flex justify-between text-success">
            <span className="flex items-center gap-1.5 font-bold">
              <Sparkles className="size-4" /> Promo 6.º al 50%
              {l.quantity > 1 && ` ×${l.quantity}`}
            </span>
            <span className="font-extrabold">-{formatCOP((l.full_unit_price - l.unit_price) * l.quantity)}</span>
          </div>
        ))}
        <div className="mt-3 flex items-center justify-between border-t pt-3">
          <span className="text-lg font-extrabold">Total</span>
          <span className="flex items-center gap-2 text-2xl font-extrabold">
            {quoteQ.isFetching && <Loader2 className="size-4 animate-spin text-muted-foreground" />}
            {formatCOP(total)}
          </span>
        </div>
        {!session && (
          <p className="mt-2 text-sm text-muted-foreground">Entra para aplicar tus sellos y ver tu saldo.</p>
        )}
        {quoteQ.isError && <p className="mt-2 text-sm text-destructive">{friendlyError(quoteQ.error)}</p>}
      </section>

      <section className="mt-5">
        <h2 className="mb-2 font-extrabold">¿Cómo vas a pagar?</h2>
        <div className="grid grid-cols-2 gap-2">
          <PayOption
            active={method === "saldo"}
            onClick={() => setMethod("saldo")}
            icon={<Wallet className="size-5" />}
            title="Saldo"
            sub={balance != null ? `Tienes ${formatCOP(balance)}` : "Billetera"}
          />
          <PayOption
            active={method === "efectivo"}
            onClick={() => setMethod("efectivo")}
            icon={<Banknote className="size-5" />}
            title="Efectivo"
            sub="Pagas al recibir"
          />
        </div>
        {insufficient && (
          <p className="mt-2 text-sm font-semibold text-destructive">
            Tu saldo no alcanza.{" "}
            <Link to="/billetera" className="underline">
              Recargar
            </Link>
          </p>
        )}
      </section>

      <div className="mt-6">
        {session ? (
          <button
            onClick={confirm}
            disabled={submitting || insufficient || !isOpen}
            className="flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-primary text-lg font-extrabold text-primary-foreground shadow-soft disabled:opacity-50"
          >
            {submitting && <Loader2 className="size-5 animate-spin" />}
            {!isOpen
              ? reopenMessage
              : online
                ? `Confirmar pedido · ${formatCOP(total)}`
                : "Guardar pedido para enviar"}
          </button>
        ) : (
          <Link
            to="/auth"
            className="flex h-14 w-full items-center justify-center rounded-xl bg-primary text-lg font-extrabold text-primary-foreground"
          >
            Entra para confirmar
          </Link>
        )}
      </div>
    </div>
  );
}

function PayOption({
  active,
  onClick,
  icon,
  title,
  sub,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  title: string;
  sub: string;
}) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "rounded-xl border-2 bg-card p-3 text-left transition-colors",
        active ? "border-primary bg-primary-soft" : "border-border",
      )}
    >
      <span className="flex items-center gap-2 font-extrabold">
        {icon} {title}
      </span>
      <span className="mt-0.5 block text-sm text-muted-foreground">{sub}</span>
    </button>
  );
}