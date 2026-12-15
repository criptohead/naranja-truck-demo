import { createFileRoute, Navigate } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth";

// QR entry (/?camion=01) lands here; keep the query string so the truck id is captured on /menu.
export const Route = createFileRoute("/")({
  component: EntryPage,
  head: () => ({
    meta: [
      { title: "Naranja Truck — jugos del camión" },
      { name: "description", content: "Pide jugos naturales del camión, paga con tu saldo y junta sellos." },
      { property: "og:title", content: "Naranja Truck — jugos del camión" },
      { property: "og:description", content: "Pide jugos naturales del camión, paga con tu saldo y junta sellos." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

function EntryPage() {
  const { ready } = useAuth();
  // Let the auth client consume the OAuth callback before changing the URL.
  if (!ready) return <p role="status" className="p-6 text-center">Comprobando tu sesión…</p>;
  return <Navigate to="/menu" search={(previous) => previous} replace />;
}
