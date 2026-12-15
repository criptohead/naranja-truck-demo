import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { friendlyError } from "@/lib/auth";
import { createCategory, useCategories } from "@/lib/categories";

export function AdminCategories() {
  const qc = useQueryClient();
  const cats = useCategories();
  const counts = useQuery({
    queryKey: ["categories", "counts"],
    queryFn: async () => {
      const { data, error } = await supabase.from("products").select("category");
      if (error) throw error;
      const m = new Map<string, number>();
      for (const p of data) m.set(p.category, (m.get(p.category) ?? 0) + 1);
      return m;
    },
  });
  const [editing, setEditing] = useState<{ id: string; label: string } | null>(null);
  const [adding, setAdding] = useState("");
  const [busy, setBusy] = useState(false);
  const list = cats.data ?? [];

  function refresh() {
    ["categories", "menu", "admin-products"].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
  }

  async function rename() {
    if (!editing) return;
    const label = editing.label.trim().replace(/\s+/g, " ");
    if (!label) { toast.error("Escribe el nombre"); return; }
    if (list.some((c) => c.id !== editing.id && c.label.toLowerCase() === label.toLowerCase())) { toast.error("Esa categoría ya existe"); return; }
    setBusy(true);
    const { error } = await supabase.from("categories").update({ label }).eq("id", editing.id);
    setBusy(false);
    if (error) { toast.error(friendlyError(error)); return; }
    toast.success("Categoría renombrada");
    setEditing(null);
    refresh();
  }

  async function remove(id: string, label: string) {
    const n = counts.data?.get(id) ?? 0;
    if (n > 0) {
      toast.error(`"${label}" tiene ${n} ${n === 1 ? "producto" : "productos"}. Pásalos a otra categoría antes de eliminarla.`);
      return;
    }
    if (!confirm(`¿Eliminar la categoría "${label}"?`)) return;
    setBusy(true);
    const { error } = await supabase.from("categories").delete().eq("id", id);
    setBusy(false);
    if (error) {
      toast.error(error.code === "23503" ? "Esta categoría todavía tiene productos. Pásalos a otra categoría primero." : friendlyError(error));
      return;
    }
    toast.success("Categoría eliminada");
    refresh();
  }

  async function add() {
    setBusy(true);
    try { await createCategory(adding, list); setAdding(""); toast.success("Categoría creada"); refresh(); }
    catch (e) { toast.error(friendlyError(e)); }
    finally { setBusy(false); }
  }

  if (cats.isLoading) return <Loader2 className="mx-auto mt-6 size-6 animate-spin text-muted-foreground" />;

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <input value={adding} onChange={(e) => setAdding(e.target.value)} maxLength={40} placeholder="Nueva categoría"
          onKeyDown={(e) => { if (e.key === "Enter") void add(); }}
          className="h-12 flex-1 rounded-xl border bg-card px-3 text-base outline-none focus:border-primary" />
        <button onClick={add} disabled={busy || !adding.trim()} className="flex h-12 items-center gap-1 rounded-xl bg-primary px-4 font-bold text-primary-foreground disabled:opacity-50">
          <Plus className="size-5" /> Agregar
        </button>
      </div>
      <ul className="divide-y rounded-xl bg-card shadow-soft">
        {list.map((c) => {
          const n = counts.data?.get(c.id) ?? 0;
          return (
            <li key={c.id} className="flex items-center gap-2 p-3">
              {editing?.id === c.id ? (
                <>
                  <input autoFocus value={editing.label} maxLength={40} onChange={(e) => setEditing({ ...editing, label: e.target.value })}
                    onKeyDown={(e) => { if (e.key === "Enter") void rename(); if (e.key === "Escape") setEditing(null); }}
                    className="h-10 flex-1 rounded-lg border bg-background px-3 text-base outline-none focus:border-primary" />
                  <button aria-label="Guardar" onClick={rename} disabled={busy} className="flex size-10 items-center justify-center rounded-full bg-success text-success-foreground"><Check className="size-5" /></button>
                  <button aria-label="Cancelar" onClick={() => setEditing(null)} className="flex size-10 items-center justify-center rounded-full bg-muted"><X className="size-5" /></button>
                </>
              ) : (
                <>
                  <div className="flex-1">
                    <p className="font-bold">{c.label}</p>
                    <p className="text-sm text-muted-foreground">{n === 1 ? "1 producto" : `${n} productos`}</p>
                  </div>
                  <button aria-label={`Renombrar ${c.label}`} onClick={() => setEditing({ id: c.id, label: c.label })} className="flex size-10 items-center justify-center rounded-full bg-muted"><Pencil className="size-4" /></button>
                  <button aria-label={`Eliminar ${c.label}`} onClick={() => remove(c.id, c.label)} disabled={busy} className="flex size-10 items-center justify-center rounded-full bg-muted text-destructive"><Trash2 className="size-4" /></button>
                </>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
