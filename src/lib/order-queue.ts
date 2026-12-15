import { useEffect, useSyncExternalStore } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { friendlyError } from "@/lib/auth";

export type QueuedOrder = {
  id: string;
  items: { product_id: string; size: number; vitamin_ids: string[]; quantity: number }[];
  payment_method: "saldo" | "efectivo";
  truck_id: string;
  createdAt: number;
};

const KEY = "nt-order-queue-v1";
const listeners = new Set<() => void>();
let cache: QueuedOrder[] | null = null;
const EMPTY: QueuedOrder[] = [];

function read(): QueuedOrder[] {
  if (typeof window === "undefined") return EMPTY;
  if (cache) return cache;
  try {
    cache = JSON.parse(window.localStorage.getItem(KEY) || "[]") as QueuedOrder[];
  } catch {
    cache = [];
  }
  return cache;
}

function write(next: QueuedOrder[]) {
  cache = next;
  window.localStorage.setItem(KEY, JSON.stringify(next));
  listeners.forEach((l) => l());
}

export function enqueueOrder(o: Omit<QueuedOrder, "id" | "createdAt">) {
  write([...read(), { ...o, id: crypto.randomUUID(), createdAt: Date.now() }]);
}

export function useQueuedOrders() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    read,
    () => EMPTY,
  );
}

let syncing = false;

export async function flushQueue(onDone?: () => void) {
  if (syncing || typeof navigator === "undefined" || !navigator.onLine) return;
  const queue = read();
  if (queue.length === 0) return;
  const { data } = await supabase.auth.getSession();
  if (!data.session) return;
  syncing = true;
  try {
    for (const o of queue) {
      const { error } = await supabase.rpc("confirm_order", {
        p_items: o.items,
        p_payment_method: o.payment_method,
        p_truck_id: o.truck_id,
      });
      if (error && /Failed to fetch|NetworkError/i.test(error.message)) break;
      write(read().filter((q) => q.id !== o.id));
      if (error) toast.error(`Un pedido guardado sin conexión no se pudo enviar: ${friendlyError(error)}`);
      else toast.success("Tu pedido guardado sin conexión ya fue enviado");
    }
  } finally {
    syncing = false;
    onDone?.();
  }
}

/** Sends queued orders whenever the device comes back online. */
export function useOrderQueueSync() {
  const qc = useQueryClient();
  useEffect(() => {
    const run = () => flushQueue(() => qc.invalidateQueries());
    run();
    window.addEventListener("online", run);
    return () => window.removeEventListener("online", run);
  }, [qc]);
}
