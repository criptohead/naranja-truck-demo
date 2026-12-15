import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type Category = string;
export type CategoryRow = { id: string; label: string; sort_order: number };

export type Product = {
  id: string;
  name: string;
  category: Category;
  size_1: string | null;
  price_1: number;
  size_2: string | null;
  price_2: number | null;
  is_juice: boolean;
  has_promo: boolean;
  sort_order: number;
  stock: number;
  image_url: string | null;
  vitamins_included: boolean;
  /** Signed link to the image, filled in when the menu loads. */
  image?: string | null | undefined;
};

export type Vitamin = { id: string; name: string; dose_price: number; sort_order: number };

export type Menu = { products: Product[]; vitamins: Vitamin[]; categories: CategoryRow[]; cachedAt: number; offline?: boolean };

const CACHE_KEY = "nt-menu-v3";
export const IMAGE_BUCKET = "product-images";

/** Adds signed image links (bucket is private) to products that have an image path. */
export async function withImages(products: Product[]): Promise<Product[]> {
  const paths = products.map((p) => p.image_url).filter((x): x is string => !!x);
  if (!paths.length) return products;
  let data: { path: string; signedUrl: string | null }[] = [];
  try {
    const { data: signed } = await supabase.storage
      .from(IMAGE_BUCKET)
      .createSignedUrls([...new Set(paths)], 60 * 60 * 24 * 7);
    data = (signed ?? []).filter((x) => x.path && x.signedUrl).map((x) => ({ path: x.path as string, signedUrl: x.signedUrl }));
  } catch {
    /* offline or unavailable: show products without photos */
  }
  const map = new Map(data.map((d) => [d.path, d.signedUrl]));
  return products.map((p) => ({ ...p, image: p.image_url ? (map.get(p.image_url) ?? null) : null }));
}

/** Fallback when categories have not loaded yet. */
export const CATEGORIES: CategoryRow[] = [
  { id: "jugos", label: "Jugos", sort_order: 1 },
  { id: "comidas", label: "Comidas", sort_order: 2 },
  { id: "bebidas", label: "Bebidas", sort_order: 3 },
  { id: "snacks", label: "Snacks", sort_order: 4 },
];

function readCache(): Menu | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    return raw ? (JSON.parse(raw) as Menu) : null;
  } catch {
    return null;
  }
}

async function fetchMenu(): Promise<Menu> {
  try {
    const [p, v, c] = await Promise.all([
      supabase.from("products").select("*").order("sort_order"),
      supabase.from("vitamins").select("*").order("sort_order"),
      supabase.from("categories").select("*").order("sort_order").order("label"),
    ]);
    if (p.error) throw p.error;
    if (v.error) throw v.error;
    const menu: Menu = {
      products: await withImages(p.data as Product[]),
      vitamins: v.data as Vitamin[],
      categories: c.error ? CATEGORIES : (c.data as CategoryRow[]),
      cachedAt: Date.now(),
    };
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(CACHE_KEY, JSON.stringify(menu));
      } catch {
        /* ignore */
      }
    }
    return menu;
  } catch (err) {
    const cached = readCache();
    if (cached) return { ...cached, categories: cached.categories ?? CATEGORIES, offline: true };
    throw err;
  }
}

export const menuQuery = queryOptions({
  queryKey: ["menu"],
  queryFn: fetchMenu,
  staleTime: 60_000,
});

export function sizeOptions(p: Product) {
  const opts: { idx: 1 | 2; label: string | null; price: number }[] = [
    { idx: 1, label: p.size_1, price: p.price_1 },
  ];
  if (p.price_2 != null) opts.push({ idx: 2, label: p.size_2, price: p.price_2 });
  return opts;
}

/** Turns a label into a stable category id ("Postres fríos" -> "postres-frios"). */
export function slugify(label: string) {
  return label.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
}
