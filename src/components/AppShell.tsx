import { Link, useRouterState } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ShoppingBag, UtensilsCrossed, Wallet, ShieldCheck, WifiOff, LogOut } from "lucide-react";
import type { ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { cartCount, useCart } from "@/lib/cart";
import { useOnline } from "@/lib/use-online";
import { useOrderQueueSync, useQueuedOrders } from "@/lib/order-queue";
import { ChatButton } from "@/components/chat/ChatButton";
import { PushPrompt } from "@/components/PushPrompt";
import { useAdminCounts, useLiveEvents } from "@/lib/live";
import { OnboardingDialog } from "@/components/OnboardingDialog";
import { cn } from "@/lib/utils";

type StoreStatusRow = {
  is_open: boolean;
  reopen_message: string;
};

export function AppShell({ children }: { children: ReactNode }) {
  const online = useOnline();
  const queued = useQueuedOrders();
  const { session, signOut, userId, roles } = useAuth();
  useOrderQueueSync();
  useLiveEvents(userId, roles.includes("admin"));

  const statusQ = useQuery({
    queryKey: ["store-status"],
    refetchInterval: 15_000,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("store_status")
        .select("*")
        .eq("id", 1)
        .single();
      if (error) return { is_open: true, reopen_message: "Abrimos mañana a las 5:00 AM" } as StoreStatusRow;
      return data as StoreStatusRow;
    },
  });

  const isOpen = statusQ.data?.is_open ?? true;
  const statusTitle = isOpen
    ? "Naranja Truck abierto"
    : statusQ.data?.reopen_message || "Naranja Truck cerrado";

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-2xl flex-col">
      <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b bg-background/95 px-4 py-3 backdrop-blur">
        <div className="flex min-w-0 items-center gap-2">
          <Link to="/menu" className="flex min-w-0 items-center gap-2">
            <img src="/icons/icon-192.png" alt="" width={36} height={36} className="size-9 shrink-0 rounded-lg" />
            <span className="truncate text-lg font-extrabold tracking-tight">Naranja Truck</span>
          </Link>
          <span
            title={statusTitle}
            aria-label={statusTitle}
            className={cn(
              "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-extrabold",
              isOpen
                ? "border-emerald-500/30 bg-emerald-500/15 text-emerald-700"
                : "border-red-500/30 bg-red-500/15 text-red-700",
            )}
          >
            <span
              className={cn(
                "size-2 rounded-full",
                isOpen ? "bg-emerald-600" : "bg-red-600",
              )}
            />
            {isOpen ? "Abierto" : "Cerrado"}
          </span>
        </div>
        {session ? (
          <button
            onClick={() => signOut()}
            className="flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-sm font-semibold text-muted-foreground hover:bg-muted"
          >
            <LogOut className="size-4" /> Salir
          </button>
        ) : (
          <Link
            to="/auth"
            className="shrink-0 rounded-full bg-primary px-4 py-1.5 text-sm font-bold text-primary-foreground"
          >
            Entrar
          </Link>
        )}
      </header>

      {!online && (
        <div className="flex items-center gap-2 bg-foreground px-4 py-2 text-sm font-semibold text-background">
          <WifiOff className="size-4" /> Sin conexión: puedes ver el menú y armar tu pedido.
        </div>
      )}
      {queued.length > 0 && (
        <div className="bg-primary-soft px-4 py-2 text-sm font-semibold">
          {queued.length === 1 ? "1 pedido" : `${queued.length} pedidos`} en espera: se enviará al volver la
          conexión.
        </div>
      )}

      <main className="flex-1 pb-40">{children}</main>
      <ChatButton />
      <BottomNav />
      <OnboardingDialog />
      <PushPrompt />
    </div>
  );
}

function BottomNav() {
  const { roles } = useAuth();
  const isAdmin = roles.includes("admin");
  const adminCounts = useAdminCounts(isAdmin);
  const items = useCart();
  const count = cartCount(items);
  const path = useRouterState({ select: (s) => s.location.pathname });

  const links: { to: "/menu" | "/carrito" | "/billetera" | "/admin"; label: string; icon: typeof Wallet; badge?: number; alert?: boolean }[] = [
    { to: "/menu", label: "Menú", icon: UtensilsCrossed },
    { to: "/carrito", label: "Carrito", icon: ShoppingBag, badge: count },
    { to: "/billetera", label: "Billetera", icon: Wallet },
  ];
  if (roles.includes("admin")) links.push({ to: "/admin", label: "Admin", icon: ShieldCheck, badge: adminCounts.data?.total ?? 0, alert: true });

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t bg-card pb-safe shadow-lift">
      <ul className="mx-auto flex max-w-2xl">
        {links.map((l) => {
          const active = path.startsWith(l.to);
          const Icon = l.icon;
          return (
            <li key={l.to} className="flex-1">
              <Link
                to={l.to}
                className={cn(
                  "relative flex flex-col items-center gap-0.5 py-2.5 text-xs font-bold",
                  active ? "text-primary" : "text-muted-foreground",
                )}
              >
                <Icon className="size-6" strokeWidth={active ? 2.5 : 2} />
                {l.label}
                {!!l.badge && (
                  <span
                    aria-label={l.alert ? `${l.badge} pendientes` : undefined}
                    className={cn(
                      "absolute right-[calc(50%-22px)] top-1 min-w-5 rounded-full px-1.5 text-center text-[11px] leading-5",
                      l.alert ? "bg-destructive font-bold text-destructive-foreground" : "bg-success text-success-foreground",
                    )}
                  >
                    {l.badge}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
