import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { IMAGE_BUCKET } from "@/lib/menu";

interface PromoData {
  id: string;
  title: string;
  image_url: string;
  cta_text: string;
  cta_url: string;
}

export function PromoModal() {
  const [promo, setPromo] = useState<PromoData | null>(null);
  const [resolvedUrl, setResolvedUrl] = useState<string>("");
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let active = true;
    (supabase as any)
      .from("promo_popups")
      .select("id, title, image_url, cta_text, cta_url")
      .eq("is_active", true)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(async ({ data }: { data: PromoData | null }) => {
        if (!active || !data) return;
        const dismissedId = sessionStorage.getItem("dismissed_promo_id");
        if (dismissedId === data.id) return;

        let finalUrl = data.image_url;
        const bucketMarker = `/object/public/${IMAGE_BUCKET}/`;
        const filePath = finalUrl.includes(bucketMarker)
          ? finalUrl.split(bucketMarker)[1]
          : !finalUrl.startsWith("http")
          ? finalUrl
          : null;

        if (filePath) {
          const { data: signed } = await supabase.storage
            .from(IMAGE_BUCKET)
            .createSignedUrl(filePath, 3600);
          if (signed?.signedUrl) {
            finalUrl = signed.signedUrl;
          }
        }

        if (!active) return;
        setPromo(data);
        setResolvedUrl(finalUrl);
        setOpen(true);
      });

    return () => {
      active = false;
    };
  }, []);

  if (!open || !promo) return null;

  const handleClose = () => {
    sessionStorage.setItem("dismissed_promo_id", promo.id);
    setOpen(false);
  };

  const handleAction = () => {
    sessionStorage.setItem("dismissed_promo_id", promo.id);
    setOpen(false);
    if (promo.cta_url.startsWith("http")) {
      window.open(promo.cta_url, "_blank", "noopener,noreferrer");
    } else {
      window.location.href = promo.cta_url;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-sm overflow-hidden rounded-2xl bg-card shadow-2xl border border-white/10">
        <button
          onClick={handleClose}
          aria-label="Cerrar promoción"
          className="absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-black/70 text-white shadow-md backdrop-blur-sm transition hover:bg-black"
        >
          <X className="h-5 w-5" />
        </button>

        <img
          src={resolvedUrl || promo.image_url}
          alt={promo.title}
          className="w-full max-h-[65vh] object-cover"
        />

        <div className="p-3 bg-card">
          <button
            onClick={handleAction}
            className="w-full rounded-xl bg-orange-500 py-3.5 px-4 text-center text-base font-extrabold text-white shadow-lg transition hover:bg-orange-600 active:scale-[0.98]"
          >
            {promo.cta_text}
          </button>
        </div>
      </div>
    </div>
  );
}
