import { Link } from "@tanstack/react-router";
import { ShoppingBag, ChevronRight } from "lucide-react";
import { cartCount, cartEstimate, useCart } from "@/lib/cart";
import { formatCOP } from "@/lib/format";

/** Floating bar above the bottom nav with item count and running total. */
export function CartBar() {
  const items = useCart();
  const count = cartCount(items);
  if (count === 0) return null;
  return (
    <div className="fixed inset-x-0 bottom-[calc(64px+env(safe-area-inset-bottom))] z-30 px-3">
      <Link
        to="/carrito"
        className="mx-auto flex max-w-2xl items-center gap-3 rounded-xl bg-primary px-4 py-3 text-primary-foreground shadow-lift"
      >
        <span className="flex size-9 items-center justify-center rounded-full bg-card text-foreground">
          <ShoppingBag className="size-5" />
        </span>
        <span className="flex-1 font-bold">
          {count} {count === 1 ? "producto" : "productos"}
        </span>
        <span className="text-lg font-extrabold">{formatCOP(cartEstimate(items))}</span>
        <ChevronRight className="size-5" />
      </Link>
    </div>
  );
}
