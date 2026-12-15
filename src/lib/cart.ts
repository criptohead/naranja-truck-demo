import { useSyncExternalStore } from "react";

export type CartItem = {
  key: string;
  product_id: string;
  name: string;
  size: 1 | 2;
  sizeLabel: string | null;
  vitamin_ids: string[];
  vitaminNames: string[];
  quantity: number;
  /** Display estimate only; the server recomputes every price. */
  unitEstimate: number;
};

const KEY = "nt-cart-v1";
const listeners = new Set<() => void>();
let items: CartItem[] = [];
let loaded = false;

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) items = JSON.parse(raw) as CartItem[];
  } catch {
    items = [];
  }
}

function commit(next: CartItem[]) {
  items = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(items));
  } catch {
    /* storage full or unavailable */
  }
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  load();
  listeners.add(l);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      loaded = false;
      load();
      l();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", onStorage);
  };
}

const EMPTY: CartItem[] = [];

export function useCart() {
  return useSyncExternalStore(
    subscribe,
    () => {
      load();
      return items;
    },
    () => EMPTY,
  );
}

export function itemKey(product_id: string, size: number, vitamin_ids: string[]) {
  return `${product_id}|${size}|${[...vitamin_ids].sort().join(",")}`;
}

export const cart = {
  add(item: Omit<CartItem, "key">) {
    load();
    const key = itemKey(item.product_id, item.size, item.vitamin_ids);
    const existing = items.find((i) => i.key === key);
    if (existing) {
      commit(
        items.map((i) =>
          i.key === key ? { ...i, quantity: Math.min(30, i.quantity + item.quantity) } : i,
        ),
      );
    } else {
      commit([...items, { ...item, key }]);
    }
  },
  setQty(key: string, qty: number) {
    load();
    if (qty <= 0) return cart.remove(key);
    commit(items.map((i) => (i.key === key ? { ...i, quantity: Math.min(30, qty) } : i)));
  },
  remove(key: string) {
    load();
    commit(items.filter((i) => i.key !== key));
  },
  clear() {
    commit([]);
  },
  toPayload(list: CartItem[]) {
    return list.map((i) => ({
      product_id: i.product_id,
      size: i.size,
      vitamin_ids: i.vitamin_ids,
      quantity: i.quantity,
    }));
  },
};

export function cartCount(list: CartItem[]) {
  return list.reduce((a, i) => a + i.quantity, 0);
}

export function cartEstimate(list: CartItem[]) {
  return list.reduce((a, i) => a + i.unitEstimate * i.quantity, 0);
}
