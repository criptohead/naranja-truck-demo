import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { MessageCircle } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { cartCount, useCart } from "@/lib/cart";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { ChatThread } from "@/components/chat/ChatThread";
import { cn } from "@/lib/utils";

/** Floating chat button for customers, above the bottom nav (and above the cart bar when it shows). */
export function ChatButton() {
  const { session, userId, roles } = useAuth();
  const [open, setOpen] = useState(false);
  const cartShown = cartCount(useCart()) > 0;
  const isAdmin = roles.includes("admin");

  const unreadQ = useQuery({
    queryKey: ["chat", "unread", userId],
    enabled: !!userId && !isAdmin,
    queryFn: async () => {
      const { count } = await supabase
        .from("chat_messages")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId!)
        .eq("sender_role", "admin")
        .eq("is_read", false);
      return count ?? 0;
    },
  });

  if (isAdmin) return null;
  const unread = unreadQ.data ?? 0;

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        aria-label={unread ? `Chat, ${unread} mensajes nuevos` : "Chat"}
        className={cn(
          "fixed right-4 z-40 flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lift",
          cartShown ? "bottom-[calc(148px+env(safe-area-inset-bottom))]" : "bottom-[calc(80px+env(safe-area-inset-bottom))]",
        )}
      >
        <MessageCircle className="size-7" />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 min-w-5 rounded-full bg-destructive px-1.5 text-center text-[11px] font-bold leading-5 text-destructive-foreground">
            {unread}
          </span>
        )}
      </button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="bottom" className="flex h-[85dvh] flex-col gap-0 rounded-t-xl p-0">
          <SheetHeader className="border-b p-4 text-left">
            <SheetTitle>Chat con Naranja Truck</SheetTitle>
            <SheetDescription>Pregúntanos por tu pedido o tu recarga.</SheetDescription>
          </SheetHeader>
          {session && userId ? (
            <ChatThread userId={userId} as="client" />
          ) : (
            <div className="p-6 text-center">
              <p className="text-muted-foreground">Inicia sesión para chatear con nosotros.</p>
              <Link to="/auth" onClick={() => setOpen(false)}
                className="mt-4 inline-flex h-12 items-center rounded-xl bg-primary px-6 font-bold text-primary-foreground">
                Entrar
              </Link>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}
