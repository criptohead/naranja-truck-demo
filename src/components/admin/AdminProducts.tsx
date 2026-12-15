import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ImagePlus, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { friendlyError } from "@/lib/auth";
import { formatCOP } from "@/lib/format";
import { IMAGE_BUCKET, withImages, type Category, type Product } from "@/lib/menu";
import { createCategory, useCategories } from "@/lib/categories";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

type Draft = {
  id?: string;
  name: string;
  category: Category;
  size_1: string;
  price_1: string;
  size_2: string;
  price_2: string;
  stock: string;
  is_juice: boolean;
  vitamins_included: boolean;
  image_url: string | null;
  image?: string | null | undefined;
};

const empty: Draft = {
  name: "", category: "jugos", size_1: "", price_1: "", size_2: "", price_2: "", stock: "0",
  is_juice: true, vitamins_included: false, image_url: null,
};

function toDraft(p: Product): Draft {
  return {
    id: p.id, name: p.name, category: p.category, size_1: p.size_1 ?? "", price_1: String(p.price_1),
    size_2: p.size_2 ?? "", price_2: p.price_2 != null ? String(p.price_2) : "", stock: String(p.stock),
    is_juice: p.is_juice, vitamins_included: p.vitamins_included, image_url: p.image_url, image: p.image,
  };
}

export function AdminProducts() {
  const [editing, setEditing] = useState<Draft | null>(null);
  const cats = useCategories().data ?? [];
  const q = useQuery({
    queryKey: ["admin-products"],
    queryFn: async () => {
      const { data, error } = await supabase.from("products").select("*").order("category").order("sort_order");
      if (error) throw error;
      return withImages(data as Product[]);
    },
  });
  if (q.isLoading) return <Loader2 className="mx-auto mt-6 size-6 animate-spin text-muted-foreground" />;

  return (
    <div className="space-y-5">
      <button
        onClick={() => setEditing({ ...empty })}
        className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary font-extrabold text-primary-foreground"
      >
        <Plus className="size-5" /> Nuevo producto
      </button>
      {cats.map((c) => (
        <section key={c.id}>
          <h2 className="mb-2 font-extrabold">{c.label}</h2>
          <ul className="divide-y rounded-xl bg-card shadow-soft">
            {(q.data ?? []).filter((p) => p.category === c.id).map((p) => (
              <li key={p.id} className="flex items-center gap-3 p-3">
                {p.image ? (
                  <img src={p.image} alt="" className="size-12 rounded-lg object-cover" />
                ) : (
                  <div className="size-12 rounded-lg bg-muted" />
                )}
                <div className="flex-1">
                  <p className="font-bold">{p.name} {p.size_1 && <span className="text-muted-foreground">{p.size_1}</span>}</p>
                  <p className="text-sm text-muted-foreground">
                    {formatCOP(p.price_1)}{p.price_2 != null && ` · ${p.size_2} ${formatCOP(p.price_2)}`} ·{" "}
                    <span className={p.stock <= 0 ? "font-bold text-destructive" : ""}>
                      {p.stock <= 0 ? "Agotado" : `Stock ${p.stock}`}
                    </span>
                  </p>
                </div>
                <button aria-label={`Editar ${p.name}`} onClick={() => setEditing(toDraft(p))} className="flex size-10 items-center justify-center rounded-full bg-muted">
                  <Pencil className="size-4" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <ProductDialog draft={editing} onClose={() => setEditing(null)} />
    </div>
  );
}

function ProductDialog({ draft, onClose }: { draft: Draft | null; onClose: () => void }) {
  return (
    <Dialog open={!!draft} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto">
        {draft && <ProductForm key={draft.id ?? "new"} initial={draft} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

function ProductForm({ initial, onClose }: { initial: Draft; onClose: () => void }) {
  const qc = useQueryClient();
  const [d, setD] = useState<Draft>(initial);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(initial.image ?? null);
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<Draft>) => setD((x) => ({ ...x, ...patch }));
  const num = (v: string) => v.replace(/\D/g, "");
  const catsQ = useCategories();
  const cats = catsQ.data ?? [];
  const [newCat, setNewCat] = useState<string | null>(null);

  async function addCategory() {
    try {
      const id = await createCategory(newCat ?? "", cats);
      await catsQ.refetch();
      qc.invalidateQueries({ queryKey: ["menu"] });
      set({ category: id, is_juice: false });
      setNewCat(null);
      toast.success("Categoría creada");
    } catch (e) {
      toast.error(friendlyError(e));
    }
  }

  function refresh() {
    qc.invalidateQueries({ queryKey: ["admin-products"] });
    qc.invalidateQueries({ queryKey: ["menu"] });
    qc.invalidateQueries({ queryKey: ["categories"] });
  }

  async function save() {
    const p1 = Number(d.price_1);
    const p2 = d.price_2 === "" ? null : Number(d.price_2);
    const stock = Number(d.stock);
    if (!d.name.trim()) { toast.error("Escribe el nombre"); return; }
    if (d.price_1 === "" || p1 > 1_000_000 || (p2 != null && p2 > 1_000_000)) { toast.error("Escribe un precio válido"); return; }
    if (p2 != null && !d.size_2.trim()) { toast.error("Escribe el nombre del segundo tamaño"); return; }
    if (stock > 100_000) { toast.error("Stock demasiado alto"); return; }
    setBusy(true);
    try {
      let image_url = d.image_url;
      if (file) {
        const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
        const path = `${crypto.randomUUID()}.${ext}`;
        const up = await supabase.storage.from(IMAGE_BUCKET).upload(path, file, { contentType: file.type });
        if (up.error) throw up.error;
        if (d.image_url) await supabase.storage.from(IMAGE_BUCKET).remove([d.image_url]);
        image_url = path;
      }
      const row = {
        name: d.name.trim(), category: d.category,
        size_1: d.size_1.trim() || null, price_1: p1,
        size_2: p2 != null ? d.size_2.trim() : null, price_2: p2,
        stock, is_juice: d.is_juice, vitamins_included: d.is_juice && d.vitamins_included, image_url,
      };
      const res = d.id
        ? await supabase.from("products").update(row).eq("id", d.id)
        : await supabase.from("products").insert({ ...row, sort_order: 100 });
      if (res.error) throw res.error;
      toast.success(d.id ? "Producto actualizado" : "Producto creado");
      refresh();
      onClose();
    } catch (e) {
      toast.error(friendlyError(e));
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!d.id || !confirm(`¿Eliminar ${d.name}? Los pedidos anteriores se conservan.`)) return;
    setBusy(true);
    const { error } = await supabase.from("products").delete().eq("id", d.id);
    if (!error && d.image_url) await supabase.storage.from(IMAGE_BUCKET).remove([d.image_url]);
    setBusy(false);
    if (error) { toast.error(friendlyError(error)); return; }
    toast.success("Producto eliminado");
    refresh();
    onClose();
  }

  const field = "h-11 w-full rounded-lg border bg-background px-3 font-semibold outline-none focus:ring-2 focus:ring-ring";
  const label = "text-sm font-bold";

  return (
    <div className="space-y-3">
      <DialogTitle className="text-xl font-extrabold">{d.id ? "Editar producto" : "Nuevo producto"}</DialogTitle>
      <DialogDescription>Nombre, tamaños, precios, stock y foto.</DialogDescription>

      <label className="flex cursor-pointer items-center gap-3 rounded-xl border-2 border-dashed p-3">
        {preview ? <img src={preview} alt="" className="size-16 rounded-lg object-cover" /> : <ImagePlus className="size-8 text-muted-foreground" />}
        <span className="text-sm font-bold">{preview ? "Cambiar foto" : "Subir foto"}</span>
        <input
          type="file" accept="image/*" className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            if (f.size > 5 * 1024 * 1024) { toast.error("La foto debe pesar menos de 5 MB"); return; }
            setFile(f);
            setPreview(URL.createObjectURL(f));
          }}
        />
      </label>

      <div><p className={label}>Nombre</p><input className={field} value={d.name} maxLength={60} onChange={(e) => set({ name: e.target.value })} /></div>
      <div>
        <p className={label}>Categoría</p>
        {newCat === null ? (
          <select className={field} value={d.category} onChange={(e) => {
            const c = e.target.value as Category;
            if (c === "__new") { setNewCat(""); return; }
            set({ category: c, is_juice: c === "jugos" });
          }}>
            {cats.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            <option value="__new">+ Nueva categoría</option>
          </select>
        ) : (
          <div className="flex gap-2">
            <input autoFocus className={field} placeholder="Nombre de la categoría" maxLength={40} value={newCat}
              onChange={(e) => setNewCat(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void addCategory(); } }} />
            <button type="button" onClick={addCategory} className="shrink-0 rounded-xl bg-primary px-4 font-bold text-primary-foreground">Guardar</button>
            <button type="button" onClick={() => setNewCat(null)} className="shrink-0 rounded-xl border-2 px-3 font-bold">Cancelar</button>
          </div>
        )}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div><p className={label}>Tamaño 1</p><input className={field} placeholder="Ej. 10oz" value={d.size_1} maxLength={20} onChange={(e) => set({ size_1: e.target.value })} /></div>
        <div><p className={label}>Precio 1</p><input className={field} inputMode="numeric" value={d.price_1} onChange={(e) => set({ price_1: num(e.target.value) })} /></div>
        <div><p className={label}>Tamaño 2 (opcional)</p><input className={field} placeholder="Ej. 14oz" value={d.size_2} maxLength={20} onChange={(e) => set({ size_2: e.target.value })} /></div>
        <div><p className={label}>Precio 2</p><input className={field} inputMode="numeric" value={d.price_2} onChange={(e) => set({ price_2: num(e.target.value) })} /></div>
      </div>
      <div><p className={label}>Stock disponible</p><input className={field} inputMode="numeric" value={d.stock} onChange={(e) => set({ stock: num(e.target.value) })} /></div>
      {d.category === "jugos" && (
        <label className="flex items-center gap-2 text-sm font-bold">
          <input type="checkbox" className="size-5 accent-primary" checked={d.vitamins_included} onChange={(e) => set({ vitamins_included: e.target.checked })} />
          Vitaminas ya incluidas (no se eligen)
        </label>
      )}

      <div className="flex gap-2 pt-2">
        {d.id && (
          <button onClick={remove} disabled={busy} aria-label="Eliminar" className="flex h-12 w-12 items-center justify-center rounded-xl border-2 text-destructive">
            <Trash2 className="size-5" />
          </button>
        )}
        <button onClick={save} disabled={busy} className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-primary font-extrabold text-primary-foreground disabled:opacity-60">
          {busy && <Loader2 className="size-5 animate-spin" />} Guardar
        </button>
      </div>
    </div>
  );
}
