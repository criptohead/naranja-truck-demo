import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { friendlyError } from "@/lib/auth";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Nueva contraseña — Naranja Truck" },
      { name: "description", content: "Elige una nueva contraseña para tu cuenta de Naranja Truck." },
      { property: "og:title", content: "Nueva contraseña — Naranja Truck" },
      { property: "og:description", content: "Elige una nueva contraseña para tu cuenta de Naranja Truck." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ResetPassword,
});

function ResetPassword() {
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 6) { toast.error("La contraseña debe tener al menos 6 caracteres"); return; }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) { toast.error(friendlyError(error)); return; }
    toast.success("Contraseña actualizada");
    navigate({ to: "/menu" });
  }
  return (
    <form onSubmit={save} className="mx-4 mt-8 space-y-3 rounded-xl bg-card p-6 shadow-soft">
      <h1 className="text-2xl font-extrabold">Nueva contraseña</h1>
      <Label htmlFor="pw">Contraseña</Label>
      <Input id="pw" type="password" autoComplete="new-password" value={password}
        onChange={(e) => setPassword(e.target.value)} className="h-12 text-base" />
      <button disabled={busy} className="h-12 w-full rounded-xl bg-primary font-extrabold text-primary-foreground disabled:opacity-60">
        Guardar
      </button>
    </form>
  );
}
