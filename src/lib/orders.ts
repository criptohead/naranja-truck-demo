export type QuoteLine = {
  product_id: string;
  product_name: string;
  size: string | null;
  vitamins: string[];
  quantity: number;
  unit_price: number;
  subtotal: number;
  is_promo: boolean;
  full_unit_price: number;
};

export type Quote = {
  lines: QuoteLine[];
  total: number;
  stamps_before: number;
  stamps_after: number;
  balance?: number;
};

export type OrderItemRow = {
  id: string;
  product_name: string;
  size: string | null;
  vitamins: string[];
  quantity: number;
  unit_price: number;
  subtotal: number;
  is_promo: boolean;
};

export type OrderRow = {
  id: string;
  user_id: string;
  truck_id: string;
  status: "pedido" | "entregado" | "cancelado";
  total: number;
  payment_method: "saldo" | "efectivo";
  created_at: string;
  order_items?: OrderItemRow[];
};

export const STATUS_LABEL: Record<string, string> = {
  pedido: "En preparación",
  entregado: "Entregado",
  cancelado: "Cancelado",
  pendiente: "Pendiente",
  aprobada: "Aprobada",
  rechazada: "Rechazada",
};

export function itemLabel(i: { product_name: string; size: string | null; vitamins: string[] }) {
  const parts = [i.product_name];
  if (i.size) parts.push(i.size);
  let s = parts.join(" ");
  if (i.vitamins.length) s += ` + ${i.vitamins.join(", ")}`;
  return s;
}
