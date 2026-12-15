import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { friendlyError } from "@/lib/auth";
import { sortClientsByBalance, type AdminClient } from "@/lib/admin-clients";
import { formatCOP } from "@/lib/format";

export function AdminClients() {
  const q = useQuery({
    queryKey: ["admin-clients"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_admin_clients");
      if (error) throw error;
      return sortClientsByBalance((data ?? []) as AdminClient[]);
    },
  });

  if (q.isLoading) return <Loader2 className="mx-auto mt-6 size-6 animate-spin text-muted-foreground" />;
  if (q.error)
    return (
      <p role="alert" className="rounded-xl bg-card p-6 text-center text-muted-foreground shadow-soft">
        {friendlyError(q.error)}
      </p>
    );
  if (!q.data?.length)
    return <p className="rounded-xl bg-card p-6 text-center text-muted-foreground shadow-soft">Aún no hay clientes registrados.</p>;

  return (
    <div className="overflow-x-auto rounded-xl bg-card shadow-soft">
      <table className="w-full min-w-[640px] table-fixed text-left text-xs sm:text-sm" aria-label="Clientes">
        <thead className="bg-muted text-muted-foreground">
          <tr>
            <th className="p-2 break-words font-bold">Nombre</th>
            <th className="p-2 break-words font-bold">Correo</th>
            <th className="p-2 break-words font-bold">Teléfono</th>
            <th className="p-2 break-words text-right font-bold">Saldo</th>
            <th className="p-2 break-words text-center font-bold">Sellos</th>
            <th className="p-2 break-words text-right font-bold">Total comprado</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {q.data.map((client) => (
            <tr key={client.user_id}>
              <td className="p-2 break-words font-bold">{client.full_name || "Cliente sin nombre"}</td>
              <td className="p-2 break-words">{client.email || "—"}</td>
              <td className="p-2 break-words">{client.phone || "—"}</td>
              <td className="p-2 break-words text-right font-extrabold">{formatCOP(client.balance)}</td>
              <td className="p-2 break-words text-center font-bold text-success">{client.stamps}/5</td>
              <td className="p-2 break-words text-right font-extrabold">{formatCOP(client.lifetime_total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
