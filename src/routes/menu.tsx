import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Plus, Sparkles, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { menuQuery, type Category, type Product } from "@/lib/menu";
import { formatCOP } from "@/lib/format";
import { cart } from "@/lib/cart";
import { JuiceBuilder } from "@/components/JuiceBuilder";
import { CartBar } from "@/components/CartBar";
import { cn } from "@/lib/utils";
import { PromoModal } from "@/components/PromoModal";

export const Route = createFileRoute("/menu")({
  loader: ({ context }) => context.queryClient.ensureQueryData(menuQuery),
  head: () => ({
    meta: [
      { title: "Menú — Naranja Truck" },
      { name: "description", content: "Jugos naturales, comidas, bebidas y snacks del camión Naranja Truck." },
      { property: "og:title", content: "Menú — Naranja Truck" },
      { property: "og:description", content: "Jugos naturales, comidas, bebidas y snacks del camión Naranja Truck." },
    ],
  }),
  component: MenuPage,
});

function MenuPage() {
  const { data } = useSuspenseQuery(menuQuery);
  const [tab, setTab] = useState<Category>("jugos");
  const [builder, setBuilder] = useState<Product | null>(null);
  const cats = data.categories.filter((c) => c.id === "jugos" || data.products.some((p) => p.category === c.id));
  const products = data.products.filter((p) => p.category === tab);

  function quickAdd(p: Product) {
    if (p.stock <= 0) return;
    cart.add({
      product_id: p.id,
      name: p.name,
      size: 1,
      sizeLabel: p.size_1,
      vitamin_ids: [],
      vitaminNames: [],
      quantity: 1,
      unitEstimate: p.price_1,
    });
    toast.success(`${p.name}${p.size_1 ? ` ${p.size_1}` : ""} agregado`);
  }

  return (
    <div>
      <PromoModal /> 
      <section className="px-4 pt-5">
        <h1 className="text-3xl font-extrabold leading-tight">¿Qué te provoca hoy?</h1>
        <p className="mt-1 text-muted-foreground">Jugos con vitaminas ideales para seguir tu camino</p>
        {data.offline && (
          <p className="mt-2 text-sm font-semibold text-muted-foreground">Mostrando el menú guardado.</p>
        )}
      </section>

      <div className="sticky top-[61px] z-20 mt-4 bg-background/95 px-4 pb-3 pt-1 backdrop-blur">
        <div role="tablist" className="flex gap-1 overflow-x-auto rounded-xl bg-muted p-1">
          {cats.map((c) => (
            <button
              key={c.id}
              role="tab"
              aria-selected={tab === c.id}
              onClick={() => setTab(c.id)}
              className={cn(
                "min-w-[4.5rem] flex-1 flex flex-col items-center justify-center text-center leading-tight rounded-lg px-1.5 py-2 text-xs sm:text-sm font-bold transition-colors",
                tab === c.id ? "bg-card text-foreground shadow-soft" : "text-muted-foreground",
              )}
            >
              {c.label.includes(" ") ? (
                <>
                  <span>{c.label.split(" ")[0]}</span>
                  <span>{c.label.split(" ").slice(1).join(" ")}</span>
                </>
              ) : (
                c.label
              )}
            </button>
          ))}
        </div>
      </div>

      <ul className="grid gap-3 px-4 sm:grid-cols-2">
        {products.map((p) =>
          p.is_juice ? (
            <li key={p.id}>
              <button
                onClick={() => setBuilder(p)}
                className={cn(
                  "flex w-full items-center gap-3 rounded-xl bg-card p-4 text-left shadow-soft active:scale-[0.99]",
                  p.has_promo && p.stock > 0 && "ring-2 ring-success",
                  p.stock <= 0 && "opacity-60",
                )}
              >
                <Thumb p={p} />
                <div className="flex-1">
                  <p className="text-lg font-extrabold">{p.name}</p>
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    {p.price_2 != null
                      ? `${p.size_1} ${formatCOP(p.price_1)} · ${p.size_2} ${formatCOP(p.price_2)}`
                      : `${p.size_1 ?? "Único"} ${formatCOP(p.price_1)}`}
                  </p>
                  {p.has_promo && (
                    <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-success-soft px-2.5 py-0.5 text-xs font-bold text-success">
                      <Sparkles className="size-3.5" /> 6.º al 50% con sellos
                    </span>
                  )}
                  {p.name === "Con todos los poderes" && (
                    <span className="mt-1.5 flex w-fit items-center gap-1 rounded-full bg-success-soft px-2.5 py-0.5 text-xs font-bold text-success">
                      <Sparkles className="size-3.5" /> El favorito de los conductores
                    </span>
                  )}
                </div>
                {p.stock <= 0 ? (
                  <SoldOut />
                ) : (
                  <span className="flex items-center gap-1 rounded-full bg-primary px-3 py-2 text-sm font-bold text-primary-foreground">
                    {p.vitamins_included ? "Pedir" : "Armar"} <ChevronRight className="size-4" />
                  </span>
                )}
              </button>
            </li>
          ) : (
            <li key={p.id} className={cn("flex items-center gap-3 rounded-xl bg-card p-4 shadow-soft", p.stock <= 0 && "opacity-60")}>
              <Thumb p={p} />
              <div className="flex-1">
                <p className="font-extrabold">
                  {p.name}
                  {p.size_1 && <span className="ml-1.5 font-semibold text-muted-foreground">{p.size_1}</span>}
                </p>
                <p className="text-sm font-bold text-muted-foreground">{formatCOP(p.price_1)}</p>
              </div>
              {p.stock <= 0 ? <SoldOut /> : <button
                onClick={() => quickAdd(p)}
                aria-label={`Agregar ${p.name}`}
                className="flex size-10 items-center justify-center rounded-full bg-primary text-primary-foreground active:scale-95"
              >
                <Plus className="size-5" strokeWidth={3} />
              </button>}
            </li>
          ),
        )}
      </ul>

      <JuiceBuilder product={builder} vitamins={data.vitamins} onClose={() => setBuilder(null)} />
      <CartBar />
    </div>
  );
}

function Thumb({ p }: { p: Product }) {
  if (!p.image) return null;
  return <img src={p.image} alt="" loading="lazy" className="size-16 shrink-0 rounded-lg object-cover" />;
}

function SoldOut() {
  return <span className="rounded-full bg-muted px-3 py-2 text-sm font-bold text-muted-foreground">Agotado</span>;
}
