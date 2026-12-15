import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Loader2, Search, MessageSquarePlus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { formatDateTime } from "@/lib/format";
import { NEQUI_TEXT, READY_TEXT, type ChatMessage } from "@/lib/chat";
import { ChatThread } from "@/components/chat/ChatThread";
import { cn } from "@/lib/utils";

type Conv = {
  user_id: string;
  name: string;
  phone: string | null;
  email?: string | null;
  last: ChatMessage | null;
  unread: number;
};

export function AdminChat() {
  const [sel, setSel] = useState<Conv | null>(null);
  const [search, setSearch] = useState("");

  const q = useQuery({
    queryKey: ["chat", "inbox"],
    queryFn: async () => {
      const [messagesRes, profilesRes] = await Promise.all([
        supabase
          .from("chat_messages")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(2000),
        supabase
          .from("profiles")
          .select("*")
          .order("full_name", { ascending: true }),
      ]);

      if (messagesRes.error) throw messagesRes.error;
      if (profilesRes.error) throw profilesRes.error;

      const map = new Map<string, Conv>();

      // 1. Cargar primero todos los perfiles registrados para poder iniciar chat con cualquiera
      for (const p of (profilesRes.data ?? []) as any[]) {
        map.set(p.id, {
          user_id: p.id,
          name: p.full_name || p.email || "Cliente",
          phone: p.phone ?? null,
          email: p.email ?? null,
          last: null,
          unread: 0,
        });
      }

      // 2. Asociar los mensajes existentes y contar los no leídos
      for (const m of (messagesRes.data ?? []) as ChatMessage[]) {
        const existing = map.get(m.user_id);
        if (existing) {
          if (!existing.last) existing.last = m;
          if (m.sender_role === "client" && !m.is_read) existing.unread++;
        } else {
          map.set(m.user_id, {
            user_id: m.user_id,
            name: "Cliente",
            phone: null,
            last: m,
            unread: m.sender_role === "client" && !m.is_read ? 1 : 0,
          });
        }
      }

      // 3. Ordenar: primero no leídos, luego conversaciones recientes, y luego clientes sin mensajes alfabéticamente
      return [...map.values()].sort((a, b) => {
        if (b.unread !== a.unread) return b.unread - a.unread;
        if (a.last && b.last) {
          return new Date(b.last.created_at).getTime() - new Date(a.last.created_at).getTime();
        }
        if (a.last && !b.last) return -1;
        if (!a.last && b.last) return 1;
        return a.name.localeCompare(b.name);
      });
    },
  });

  if (sel)
    return (
      <div className="flex h-[70dvh] flex-col overflow-hidden rounded-xl bg-muted shadow-soft">
        <div className="flex items-center gap-2 border-b bg-card p-3">
          <button aria-label="Volver" onClick={() => setSel(null)} className="rounded-full p-2 hover:bg-muted">
            <ArrowLeft className="size-5" />
          </button>
          <div>
            <p className="font-extrabold">{sel.name}</p>
            {(sel.phone || sel.email) && (
              <p className="text-sm text-muted-foreground">{sel.phone || sel.email}</p>
            )}
          </div>
        </div>
        <ChatThread
          userId={sel.user_id}
          as="admin"
          quick={(fill) => (
            <div className="mb-2 flex gap-2">
              <button type="button" onClick={() => fill(NEQUI_TEXT)} className="rounded-full bg-primary-soft px-3 py-1.5 text-sm font-bold">
                Enviar Nequi
              </button>
              <button type="button" onClick={() => fill(READY_TEXT)} className="rounded-full bg-success-soft px-3 py-1.5 text-sm font-bold text-success">
                Pedido listo
              </button>
            </div>
          )}
        />
      </div>
    );

  if (q.isLoading) return <Loader2 className="mx-auto mt-6 size-6 animate-spin text-muted-foreground" />;

  const term = search.trim().toLowerCase();
  const list = (q.data ?? []).filter((c) => {
    if (!term) return true;
    return (
      c.name.toLowerCase().includes(term) ||
      (c.phone ?? "").toLowerCase().includes(term) ||
      (c.email ?? "").toLowerCase().includes(term)
    );
  });

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar cliente por nombre, teléfono o correo..."
          className="w-full rounded-xl border bg-card py-2.5 pl-9 pr-3 text-sm shadow-soft outline-none focus:border-primary"
        />
      </div>

      {!list.length ? (
        <p className="rounded-xl bg-card p-6 text-center text-muted-foreground shadow-soft">
          No se encontraron clientes.
        </p>
      ) : (
        <ul className="divide-y rounded-xl bg-card shadow-soft">
          {list.map((c) => (
            <li key={c.user_id}>
              <button
                onClick={() => setSel(c)}
                className={cn("flex w-full items-center gap-3 p-3 text-left hover:bg-muted/40", c.unread > 0 && "bg-primary-soft")}
              >
                <div className="min-w-0 flex-1">
                  <p className={cn("truncate", c.unread ? "font-extrabold" : "font-bold")}>
                    {c.name}
                    {c.phone && <span className="ml-2 text-xs font-normal text-muted-foreground">({c.phone})</span>}
                  </p>
                  {c.last ? (
                    <p className="truncate text-sm text-muted-foreground">
                      {c.last.sender_role === "admin" ? "Tú: " : ""}
                      {c.last.content}
                    </p>
                  ) : (
                    <p className="truncate text-xs text-muted-foreground">
                      Sin mensajes aún · Toca para iniciar chat
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  {c.last ? (
                    <>
                      <span className="text-xs text-muted-foreground">{formatDateTime(c.last.created_at)}</span>
                      {c.unread > 0 && (
                        <span className="min-w-5 rounded-full bg-destructive px-1.5 text-center text-[11px] font-bold leading-5 text-destructive-foreground">
                          {c.unread}
                        </span>
                      )}
                    </>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-xs font-bold text-foreground">
                      <MessageSquarePlus className="size-3.5" />
                      Escribir
                    </span>
                  )}
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}