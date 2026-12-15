/** Formats a COP amount as "$ 4.000" (no decimals, dot thousands separator). */
export function formatCOP(value: number): string {
  const n = Math.round(Number.isFinite(value) ? value : 0);
  const sign = n < 0 ? "-" : "";
  const digits = Math.abs(n)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${sign}$ ${digits}`;
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("es-CO", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("es-CO", { hour: "numeric", minute: "2-digit" });
}

/** Display-only estimate for the juice builder. The final price always comes from the database. */
export function estimateLine(sizePrice: number, vitaminPrices: number[], qty: number): number {
  return (sizePrice + vitaminPrices.reduce((a, b) => a + b, 0)) * qty;
}
