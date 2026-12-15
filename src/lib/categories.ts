import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { CATEGORIES, slugify, type CategoryRow } from "@/lib/menu";

export function useCategories() {
  return useQuery({
    queryKey: ["categories"],
    queryFn: async () => {
      const { data, error } = await supabase.from("categories").select("*").order("sort_order").order("label");
      if (error) throw error;
      return data as CategoryRow[];
    },
    placeholderData: CATEGORIES,
  });
}

/** Creates a category (admin only by RLS) and returns its id. */
export async function createCategory(label: string, existing: CategoryRow[]) {
  const clean = label.trim().replace(/\s+/g, " ").slice(0, 40);
  if (!clean) throw new Error("Escribe el nombre de la categoría");
  if (existing.some((c) => c.label.toLowerCase() === clean.toLowerCase())) throw new Error("Esa categoría ya existe");
  let id = slugify(clean) || "categoria";
  if (existing.some((c) => c.id === id)) id = `${id}-${Date.now().toString(36).slice(-4)}`;
  const sort = Math.max(0, ...existing.map((c) => c.sort_order)) + 1;
  const { error } = await supabase.from("categories").insert({ id, label: clean, sort_order: sort });
  if (error) throw error;
  return id;
}
