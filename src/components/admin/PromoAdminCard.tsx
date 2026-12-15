import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { IMAGE_BUCKET } from "@/lib/menu";
import { toast } from "sonner";
import { ImagePlus, Megaphone } from "lucide-react";

export function PromoAdminCard() {
  const [promoId, setPromoId] = useState<string | null>(null);
  const [storagePath, setStoragePath] = useState("");
  const [previewUrl, setPreviewUrl] = useState("");
  const [ctaText, setCtaText] = useState("¡Pedir combo ahora!");
  const [ctaUrl, setCtaUrl] = useState("/menu");
  const [isActive, setIsActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const resolveSignedPreview = async (rawPath: string) => {
    if (!rawPath) return "";
    const marker = `/object/public/${IMAGE_BUCKET}/`;
    const cleanPath = rawPath.includes(marker) ? (rawPath.split(marker)[1] ?? rawPath) : rawPath;
    if (cleanPath.startsWith("http")) return cleanPath;

    const { data } = await supabase.storage
      .from(IMAGE_BUCKET)
      .createSignedUrl(cleanPath, 3600);
    return data?.signedUrl || "";
  };

  useEffect(() => {
    (supabase as any)
      .from("promo_popups")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(async ({ data }: any) => {
        if (data) {
          setPromoId(data.id);
          setCtaText(data.cta_text || "¡Pedir combo ahora!");
          setCtaUrl(data.cta_url || "/menu");
          setIsActive(Boolean(data.is_active));

          const raw = data.image_url || "";
          const marker = `/object/public/${IMAGE_BUCKET}/`;
          const clean = raw.includes(marker) ? (raw.split(marker)[1] ?? raw) : raw;
          setStoragePath(clean);

          const signed = await resolveSignedPreview(clean);
          setPreviewUrl(signed);
        }
      });
  }, []);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
      const fileName = `promo-${crypto.randomUUID()}.${ext}`;
      const { error: uploadError } = await supabase.storage
        .from(IMAGE_BUCKET)
        .upload(fileName, file, { contentType: file.type, upsert: true });

      if (uploadError) throw uploadError;

      setStoragePath(fileName);
      const signed = await resolveSignedPreview(fileName);
      setPreviewUrl(signed);
      toast.success("Imagen subida correctamente");
    } catch (err: any) {
      toast.error(err.message || "Error al subir la imagen");
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async () => {
    if (!storagePath) {
      toast.error("Primero sube una imagen para la promoción");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        title: "Promoción Naranja Truck",
        image_url: storagePath,
        cta_text: ctaText,
        cta_url: ctaUrl,
        is_active: isActive,
      };

      if (promoId) {
        const { error } = await (supabase as any)
          .from("promo_popups")
          .update(payload)
          .eq("id", promoId);
        if (error) throw error;
      } else {
        const { data, error } = await (supabase as any)
          .from("promo_popups")
          .insert(payload)
          .select()
          .single();
        if (error) throw error;
        setPromoId(data.id);
      }
      toast.success(isActive ? "Promoción activada en la app" : "Promoción guardada (apagada)");
    } catch (err: any) {
      toast.error(err.message || "No se pudo guardar");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-2xl border bg-card p-4 shadow-soft space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Megaphone className="h-5 w-5 text-orange-500" />
          <h3 className="font-bold text-base">Anuncio Promocional</h3>
        </div>
        <label className="flex items-center gap-2 text-sm font-semibold cursor-pointer">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
            className="h-5 w-5 accent-orange-500 rounded"
          />
          {isActive ? "Activo" : "Apagado"}
        </label>
      </div>

      <label className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-muted-foreground/30 p-3 cursor-pointer hover:bg-muted/40 transition">
        {previewUrl ? (
          <img src={previewUrl} alt="Vista previa" className="max-h-40 rounded-lg object-cover" />
        ) : (
          <ImagePlus className="h-8 w-8 text-muted-foreground" />
        )}
        <span className="text-sm font-semibold text-orange-600">
          {uploading ? "Subiendo foto..." : previewUrl ? "Cambiar foto de promo" : "Subir foto desde galería"}
        </span>
        <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
      </label>

      <div className="space-y-2">
        <label className="text-xs font-bold text-muted-foreground">Texto del botón</label>
        <input
          type="text"
          value={ctaText}
          onChange={(e) => setCtaText(e.target.value)}
          placeholder="Ej. ¡Recargar mi Billetera!"
          className="w-full rounded-xl border bg-background px-3 py-2 text-sm"
        />
      </div>

      <div className="space-y-2">
        <label className="text-xs font-bold text-muted-foreground">¿A dónde lleva el botón?</label>
        <select
          value={ctaUrl}
          onChange={(e) => setCtaUrl(e.target.value)}
          className="w-full rounded-xl border bg-background px-3 py-2 text-sm"
        >
          <option value="/menu">Ir al Menú</option>
          <option value="/billetera">Ir a Billetera (Recargar)</option>
          <option value="/carrito">Ir al Carrito</option>
        </select>
      </div>

      <button
        onClick={handleSave}
        disabled={saving || uploading}
        className="w-full rounded-xl bg-orange-500 py-3 font-bold text-white shadow hover:bg-orange-600 disabled:opacity-50"
      >
        {saving ? "Guardando..." : "Guardar promoción"}
      </button>
    </div>
  );
}
