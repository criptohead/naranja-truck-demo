import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type ChatMessage = {
  id: string;
  user_id: string;
  sender_role: "client" | "admin";
  content: string;
  is_read: boolean;
  created_at: string;
};

export const NEQUI_TEXT =
  "Hola, puedes realizar tu recarga o pago por Nequi al número [NÚMERO NEQUI] a nombre de Naranja Truck y enviarnos el comprobante por aquí.";
export const READY_TEXT = "¡Hola! Tu pedido en Naranja Truck ya está listo. Puedes pasar a recogerlo.";

export function useConversation(userId: string | null) {
  return useQuery({
    queryKey: ["chat", "conv", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("chat_messages")
        .select("*")
        .eq("user_id", userId!)
        .order("created_at", { ascending: true })
        .limit(500);
      if (error) throw error;
      return data as ChatMessage[];
    },
  });
}

export async function sendChat(userId: string, role: "client" | "admin", content: string) {
  const text = content.trim().slice(0, 1000);
  if (!text) return;
  const { error } = await supabase.from("chat_messages").insert({ user_id: userId, sender_role: role, content: text });
  if (error) throw error;
}

export async function markRead(userId: string) {
  await supabase.rpc("mark_chat_read", { p_user_id: userId });
}
