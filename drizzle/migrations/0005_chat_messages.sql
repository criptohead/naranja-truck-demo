CREATE TABLE public.chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  sender_role text NOT NULL CHECK (sender_role IN ('client','admin')),
  content text NOT NULL CHECK (char_length(btrim(content)) BETWEEN 1 AND 1000),
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX chat_messages_user_created_idx ON public.chat_messages(user_id, created_at);
GRANT SELECT, INSERT ON public.chat_messages TO authenticated;
GRANT ALL ON public.chat_messages TO service_role;
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own chat or admin" ON public.chat_messages FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Client sends own messages" ON public.chat_messages FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND sender_role = 'client' AND is_read = false);
CREATE POLICY "Admin replies" ON public.chat_messages FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin') AND sender_role = 'admin' AND is_read = false);

CREATE OR REPLACE FUNCTION public.mark_chat_read(p_user_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Debes iniciar sesión'; END IF;
  IF public.has_role(auth.uid(), 'admin') AND p_user_id <> auth.uid() THEN
    UPDATE public.chat_messages SET is_read = true WHERE user_id = p_user_id AND sender_role = 'client' AND NOT is_read;
  ELSE
    UPDATE public.chat_messages SET is_read = true WHERE user_id = auth.uid() AND sender_role = 'admin' AND NOT is_read;
  END IF;
END $$;
REVOKE ALL ON FUNCTION public.mark_chat_read(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.mark_chat_read(uuid) TO authenticated;

ALTER PUBLICATION supabase_realtime ADD TABLE public.chat_messages;