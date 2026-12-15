CREATE TABLE public.categories (
  id text PRIMARY KEY,
  label text NOT NULL CHECK (char_length(btrim(label)) BETWEEN 1 AND 40),
  sort_order integer NOT NULL DEFAULT 0
);
INSERT INTO public.categories (id, label, sort_order) VALUES
  ('jugos','Jugos',1),('comidas','Comidas',2),('bebidas','Bebidas',3),('snacks','Snacks',4);
INSERT INTO public.categories (id, label, sort_order)
  SELECT DISTINCT category, initcap(category), 99 FROM public.products
  WHERE category NOT IN (SELECT id FROM public.categories);
GRANT SELECT ON public.categories TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.categories TO authenticated;
GRANT ALL ON public.categories TO service_role;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Categories are public" ON public.categories FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Admins add categories" ON public.categories FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE POLICY "Admins edit categories" ON public.categories FOR UPDATE TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE POLICY "Admins delete categories" ON public.categories FOR DELETE TO authenticated USING (public.has_role(auth.uid(),'admin'));
ALTER TABLE public.products ADD CONSTRAINT products_category_fkey FOREIGN KEY (category) REFERENCES public.categories(id) ON UPDATE CASCADE ON DELETE RESTRICT;

CREATE OR REPLACE FUNCTION public.get_admin_recharges(p_from timestamptz)
RETURNS TABLE(id uuid, created_at timestamptz, amount integer, status text, user_id uuid, full_name text, email text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Solo administradores'; END IF;
  RETURN QUERY
    SELECT r.id, r.created_at, r.amount, r.status, r.user_id, p.full_name, u.email::text
    FROM public.recharges r
    LEFT JOIN public.profiles p ON p.id = r.user_id
    LEFT JOIN auth.users u ON u.id = r.user_id
    WHERE p_from IS NULL OR r.created_at >= p_from
    ORDER BY r.created_at DESC
    LIMIT 2000;
END $$;
REVOKE ALL ON FUNCTION public.get_admin_recharges(timestamptz) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.get_admin_recharges(timestamptz) TO authenticated;

CREATE TABLE public.user_push_tokens (
  user_id uuid NOT NULL,
  token text NOT NULL CHECK (char_length(token) BETWEEN 10 AND 4096),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, token)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_push_tokens TO authenticated;
GRANT ALL ON public.user_push_tokens TO service_role;
ALTER TABLE public.user_push_tokens ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own push tokens" ON public.user_push_tokens FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Save own push tokens" ON public.user_push_tokens FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "Update own push tokens" ON public.user_push_tokens FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "Delete own push tokens" ON public.user_push_tokens FOR DELETE TO authenticated USING (user_id = auth.uid());

ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;
ALTER PUBLICATION supabase_realtime ADD TABLE public.recharges;