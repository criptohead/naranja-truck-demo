import { createFileRoute, Navigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { friendlyError, useAuth } from "@/lib/auth";
import { SITE_URL } from "@/lib/site";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Entrar — Naranja Truck" },
      { name: "description", content: "Entra a Naranja Truck con un enlace de acceso enviado a tu correo." },
      { property: "og:title", content: "Entrar — Naranja Truck" },
      { property: "og:description", content: "Entra a Naranja Truck con un enlace de acceso enviado a tu correo." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const { session, ready } = useAuth();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSendLink(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithOtp({
        email: email.trim().toLowerCase(),
        options: {
          emailRedirectTo: SITE_URL,
        },
      });
      if (error) throw error;
      setSent(true);
      toast.success("Revisa tu correo para entrar");
    } catch (err) {
      toast.error(friendlyError(err));
    }
    setLoading(false);
  }

  if (!ready) return <p role="status" className="p-6 text-center">Comprobando tu sesión…</p>;
  if (session) return <Navigate to="/menu" replace />;

  return (
    <div className="mx-4 mt-8 rounded-xl bg-card p-6 text-center shadow-soft">
      <h1 className="text-2xl font-extrabold">Entra a Naranja Truck</h1>
      {sent ? (
        <div className="mt-4 space-y-4">
          <p className="text-sm text-muted-foreground">
            Enviamos un enlace de acceso directo a <strong>{email}</strong>. Abre tu correo y toca el botón <strong>Entrar</strong> para acceder automáticamente.
          </p>
          <button
            type="button"
            onClick={() => setSent(false)}
            className="text-xs font-medium text-primary underline"
          >
            Usar otro correo
          </button>
        </div>
      ) : (
        <form onSubmit={handleSendLink} className="mt-4 space-y-4">
          <p className="text-sm text-muted-foreground">
            Ingresa tu correo electrónico y te enviaremos un enlace directo para entrar sin contraseñas.
          </p>
          <input
            type="email"
            required
            placeholder="Tu correo electrónico"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="h-12 w-full rounded-xl border px-3 text-sm"
          />
          <button
            type="submit"
            disabled={loading}
            className="h-12 w-full rounded-xl bg-primary font-bold text-primary-foreground"
          >
            {loading ? "Enviando enlace…" : "Enviar enlace de acceso"}
          </button>
        </form>
      )}
    </div>
  );
}
