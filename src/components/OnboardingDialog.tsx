import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { friendlyError, useAuth } from "@/lib/auth";

const schema = z.object({
  full_name: z.string().trim().min(2, "Escribe tu nombre").max(80),
  phone: z
    .string()
    .trim()
    .regex(/^[0-9+\s-]{7,20}$/, "Escribe un celular válido"),
});

/** First login: ask for name and phone. */
export function OnboardingDialog() {
  const { userId, profile, profileLoaded, refreshProfile } = useAuth();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [saving, setSaving] = useState(false);

  const open = !!userId && profileLoaded && !profile?.full_name;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const parsed = schema.safeParse({ full_name: name, phone });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Revisa los datos");
      return;
    }
    setSaving(true);
    const { error } = await supabase
      .from("profiles")
      .upsert({ id: userId!, ...parsed.data });
    setSaving(false);
    if (error) { toast.error(friendlyError(error)); return; }
    toast.success("¡Listo! Bienvenido a Naranja Truck");
    refreshProfile();
  }

  return (
    <Dialog open={open}>
      <DialogContent className="max-w-sm rounded-xl [&>button]:hidden" onInteractOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle className="text-xl font-extrabold">¡Hola! Cuéntanos de ti</DialogTitle>
          <DialogDescription>Así sabemos a quién entregarle el pedido en el camión.</DialogDescription>
        </DialogHeader>
        <form onSubmit={save} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="ob-name">Nombre</Label>
            <Input id="ob-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ob-phone">Celular</Label>
            <Input
              id="ob-phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              inputMode="tel"
              autoComplete="tel"
              placeholder="300 123 4567"
            />
          </div>
          <Button type="submit" className="h-12 w-full text-base font-bold" disabled={saving}>
            {saving ? "Guardando…" : "Guardar"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
