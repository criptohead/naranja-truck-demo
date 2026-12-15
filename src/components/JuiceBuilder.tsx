import { useEffect, useState } from "react";
import { Minus, Plus, Check, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { cart } from "@/lib/cart";
import { estimateLine, formatCOP } from "@/lib/format";
import { sizeOptions, type Product, type Vitamin } from "@/lib/menu";
import { cn } from "@/lib/utils";

type Props = {
  product: Product | null;
  vitamins: Vitamin[];
  onClose: () => void;
};

export function JuiceBuilder({ product, vitamins, onClose }: Props) {
  const [size, setSize] = useState<1 | 2>(1);
  const [selected, setSelected] = useState<string[]>([]);
  const [qty, setQty] = useState(1);

  useEffect(() => {
    if (product) {
      setSize(1);
      setSelected([]);
      setQty(1);
    }
  }, [product]);

  if (!product) return <Drawer open={false} onOpenChange={() => {}} />;

  const sizes = sizeOptions(product);
  const sizePrice = sizes.find((s) => s.idx === size)?.price ?? product.price_1;
  const included = product.vitamins_included;
  const soldOut = product.stock <= 0;
  const maxQty = Math.max(1, Math.min(30, product.stock));
  const chosen = included ? [] : vitamins.filter((v) => selected.includes(v.id));
  const total = estimateLine(sizePrice, chosen.map((v) => v.dose_price), qty);

  function toggle(id: string) {
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  }

  function add() {
    if (!product || soldOut) return;
    cart.add({
      product_id: product.id,
      name: product.name,
      size,
      sizeLabel: sizes.find((s) => s.idx === size)?.label ?? null,
      vitamin_ids: chosen.map((v) => v.id),
      vitaminNames: chosen.map((v) => v.name),
      quantity: qty,
      unitEstimate: estimateLine(sizePrice, chosen.map((v) => v.dose_price), 1),
    });
    toast.success(`${product.name} agregado al pedido`);
    onClose();
  }

  return (
    <Drawer open={!!product} onOpenChange={(o) => !o && onClose()} shouldScaleBackground={false}>
      <DrawerContent className="max-h-[92vh] bg-background">
        <div className="mx-auto w-full max-w-2xl overflow-y-auto px-5 pb-6 pt-3">
          {product.image && (
            <img src={product.image} alt={product.name} className="mb-3 aspect-[16/9] w-full rounded-xl object-cover" />
          )}
          <p className="text-sm font-bold text-primary">Arma tu jugo</p>
          <DrawerTitle className="text-2xl font-extrabold">{product.name}</DrawerTitle>
          <DrawerDescription className="mt-1">
            {included
              ? "Ya viene con todas las vitaminas incluidas."
              : "Elige el tamaño y agrégale los poderes que quieras."}
          </DrawerDescription>
          {product.has_promo && (
            <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-success-soft px-3 py-1 text-sm font-bold text-success">
              <Sparkles className="size-4" /> Junta 5 sellos y el 6.º va al 50%
            </p>
          )}

          {!included && (<>
          <section className="mt-5">
            <h3 className="mb-2 font-extrabold">Tamaño</h3>
            <div className="grid grid-cols-2 gap-2">
              {sizes.map((s) => (
                <button
                  key={s.idx}
                  onClick={() => setSize(s.idx)}
                  className={cn(
                    "rounded-xl border-2 bg-card px-3 py-3 text-left transition-colors",
                    size === s.idx ? "border-primary bg-primary-soft" : "border-border",
                  )}
                >
                  <span className="block font-bold">{s.label ?? "Único"}</span>
                  <span className="text-sm text-muted-foreground">{formatCOP(s.price)}</span>
                </button>
              ))}
            </div>
          </section>

          <section className="mt-5">
            <h3 className="mb-2 font-extrabold">Vitaminas</h3>
            <div className="flex flex-wrap gap-2">
              {vitamins.map((v) => {
                const on = selected.includes(v.id);
                return (
                  <button
                    key={v.id}
                    onClick={() => toggle(v.id)}
                    aria-pressed={on}
                    className={cn(
                      "flex items-center gap-1 rounded-full border-2 px-3 py-1.5 text-sm font-bold transition-colors",
                      on ? "border-success bg-success text-success-foreground" : "border-border bg-card",
                    )}
                  >
                    {on && <Check className="size-4" strokeWidth={3} />}
                    {v.name}
                    <span className={cn("font-semibold", on ? "opacity-90" : "text-muted-foreground")}>
                      +{formatCOP(v.dose_price)}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
          </>)}

          <section className="mt-5 flex items-center justify-between">
            <h3 className="font-extrabold">Cantidad</h3>
            <Stepper value={qty} onChange={setQty} max={maxQty} />
          </section>

          <button
            onClick={add}
            disabled={soldOut}
            className="mt-6 disabled:opacity-50 flex h-14 w-full items-center justify-between rounded-xl bg-primary px-5 text-lg font-extrabold text-primary-foreground shadow-soft active:scale-[0.99]"
          >
            <span>{soldOut ? "Agotado" : "Agregar al pedido"}</span>
            {!soldOut && <span>{formatCOP(total)}</span>}
          </button>
        </div>
      </DrawerContent>
    </Drawer>
  );
}

export function Stepper({ value, onChange, min = 1, max = 30 }: { value: number; onChange: (n: number) => void; min?: number; max?: number }) {
  return (
    <div className="flex items-center gap-1 rounded-full border bg-card p-1">
      <button
        aria-label="Quitar uno"
        onClick={() => onChange(Math.max(min, value - 1))}
        className="flex size-9 items-center justify-center rounded-full bg-muted disabled:opacity-40"
        disabled={value <= min}
      >
        <Minus className="size-4" />
      </button>
      <span className="w-8 text-center text-lg font-extrabold">{value}</span>
      <button
        aria-label="Agregar uno"
        onClick={() => onChange(Math.min(max, value + 1))}
        disabled={value >= max}
        className="flex size-9 items-center justify-center rounded-full bg-primary text-primary-foreground disabled:opacity-40"
      >
        <Plus className="size-4" />
      </button>
    </div>
  );
}
