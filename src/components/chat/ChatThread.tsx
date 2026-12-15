import { useEffect, useRef, useState, type ReactNode } from "react";
import { Send, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { friendlyError } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { markRead, sendChat, useConversation } from "@/lib/chat";
import { cn } from "@/lib/utils";

/** Message list + composer for one conversation. `as` is who is typing. */
export function ChatThread({ userId, as, quick }: { userId: string; as: "client" | "admin"; quick?: ReactNode | ((fill: (t: string) => void) => ReactNode) }) {
  const q = useConversation(userId);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const msgs = q.data ?? [];
  const other = as === "client" ? "admin" : "client";
  const unread = msgs.some((m) => m.sender_role === other && !m.is_read);

  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [msgs.length]);
  const qc = useQueryClient();
  useEffect(() => {
    if (!unread) return;
    // Clear badges right away, then persist.
    qc.setQueryData(["chat", "conv", userId], (old: typeof msgs | undefined) =>
      old?.map((m) => (m.sender_role === other ? { ...m, is_read: true } : m)));
    void markRead(userId).then(() => {
      qc.invalidateQueries({ queryKey: ["chat"] });
      qc.invalidateQueries({ queryKey: ["admin-counts"] });
    });
  }, [unread, userId, other, qc]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    setBusy(true);
    try {
      await sendChat(userId, as, text);
      setText("");
      await q.refetch();
    } catch (err) {
      toast.error(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-3">
        {q.isLoading && <Loader2 className="mx-auto mt-6 size-6 animate-spin text-muted-foreground" />}
        {!q.isLoading && msgs.length === 0 && (
          <p className="mt-6 text-center text-sm text-muted-foreground">
            {as === "client" ? "Escríbenos: te respondemos desde el camión." : "Aún no hay mensajes."}
          </p>
        )}
        {msgs.map((m) => {
          const mine = m.sender_role === as;
          return (
            <div key={m.id} className={cn("flex", mine ? "justify-end" : "justify-start")}>
              <div className={cn("max-w-[80%] rounded-xl px-3 py-2 shadow-soft", mine ? "bg-primary text-primary-foreground" : "bg-card")}>
                <p className="whitespace-pre-wrap break-words text-sm">{m.content}</p>
                <p className={cn("mt-1 text-[11px]", mine ? "text-primary-foreground/80" : "text-muted-foreground")}>
                  {formatDateTime(m.created_at)}
                </p>
              </div>
            </div>
          );
        })}
        <div ref={end} />
      </div>
      <form onSubmit={send} className="border-t bg-background p-3">
        {typeof quick === "function" ? quick(setText) : quick}
        <div className="flex items-end gap-2">
          <textarea
            value={text}
            maxLength={1000}
            rows={2}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(e); }
            }}
            placeholder="Escribe un mensaje"
            aria-label="Mensaje"
            className="min-h-12 flex-1 resize-none rounded-xl border bg-card px-3 py-2 text-base outline-none focus:border-primary"
          />
          <button type="submit" aria-label="Enviar" disabled={busy || !text.trim()}
            className="flex size-12 items-center justify-center rounded-full bg-primary text-primary-foreground disabled:opacity-50">
            {busy ? <Loader2 className="size-5 animate-spin" /> : <Send className="size-5" />}
          </button>
        </div>
      </form>
    </div>
  );
}
