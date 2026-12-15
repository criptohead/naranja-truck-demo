ALTER TABLE public.products ADD COLUMN stock integer NOT NULL DEFAULT 0;
ALTER TABLE public.products ADD COLUMN image_url text;
ALTER TABLE public.products ADD COLUMN vitamins_included boolean NOT NULL DEFAULT false;
UPDATE public.products SET stock = 100 WHERE stock = 0;
UPDATE public.products SET vitamins_included = true WHERE name ILIKE 'Con todos los poderes%';
ALTER TABLE public.products ADD CONSTRAINT products_stock_nonneg CHECK (stock >= 0);

ALTER TABLE public.order_items DROP CONSTRAINT order_items_product_id_fkey;
ALTER TABLE public.order_items ADD CONSTRAINT order_items_product_id_fkey
  FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE SET NULL;

GRANT SELECT ON public.products TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.products TO authenticated;
GRANT ALL ON public.products TO service_role;
CREATE POLICY "Admins add products" ON public.products FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins delete products" ON public.products FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- Conductor role retired: staff access is admin only
DROP POLICY "Read own orders or staff" ON public.orders;
CREATE POLICY "Read own orders or admin" ON public.orders FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
DROP POLICY "Read items of visible orders" ON public.order_items;
CREATE POLICY "Read items of visible orders" ON public.order_items FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_items.order_id
    AND (o.user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'))));
DROP POLICY "Read own profile or staff" ON public.profiles;
CREATE POLICY "Read own profile or admin" ON public.profiles FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
COMMENT ON TYPE public.app_role IS 'Value conductor is DEPRECATED: no longer used by the app';

CREATE OR REPLACE FUNCTION public.mark_delivered(p_order_id uuid)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'No autorizado'; END IF;
  UPDATE public.orders SET status = 'entregado', delivered_at = now() WHERE id = p_order_id AND status = 'pedido';
  IF NOT FOUND THEN RAISE EXCEPTION 'El pedido ya no está pendiente'; END IF;
END;
$function$;

CREATE OR REPLACE FUNCTION public._price_order(p_uid uuid, p_items jsonb, p_order_id uuid, p_stamps integer)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  it jsonb; p public.products%ROWTYPE;
  v_size_idx int; v_size text; v_price int; v_vit_names text[]; v_vit_sum int; v_vit_ids uuid[];
  v_qty int; v_unit int; v_promo_unit int; v_normal int; v_promo int; i int;
  v_stamps int := p_stamps; v_total int := 0; v_lines jsonb := '[]'::jsonb;
BEGIN
  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'El pedido está vacío';
  END IF;
  IF jsonb_array_length(p_items) > 50 THEN RAISE EXCEPTION 'Demasiados productos'; END IF;

  FOR it IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    IF p_order_id IS NOT NULL THEN
      SELECT * INTO p FROM public.products WHERE id = (it->>'product_id')::uuid FOR UPDATE;
    ELSE
      SELECT * INTO p FROM public.products WHERE id = (it->>'product_id')::uuid;
    END IF;
    IF NOT FOUND THEN RAISE EXCEPTION 'Producto no disponible'; END IF;

    v_qty := COALESCE((it->>'quantity')::int, 0);
    IF v_qty < 1 OR v_qty > 30 THEN RAISE EXCEPTION 'Cantidad inválida'; END IF;

    IF p.stock < v_qty THEN
      IF p.stock = 0 THEN RAISE EXCEPTION 'Sin stock: % está agotado', p.name;
      ELSE RAISE EXCEPTION 'Sin stock: solo quedan % de %', p.stock, p.name; END IF;
    END IF;
    IF p_order_id IS NOT NULL THEN
      UPDATE public.products SET stock = stock - v_qty WHERE id = p.id;
    END IF;

    v_size_idx := COALESCE((it->>'size')::int, 1);
    IF v_size_idx = 2 AND p.price_2 IS NOT NULL THEN v_size := p.size_2; v_price := p.price_2;
    ELSE v_size := p.size_1; v_price := p.price_1; END IF;

    v_vit_names := '{}'; v_vit_sum := 0;
    IF p.is_juice AND NOT p.vitamins_included AND jsonb_typeof(it->'vitamin_ids') = 'array' AND jsonb_array_length(it->'vitamin_ids') > 0 THEN
      SELECT array_agg(DISTINCT (x)::uuid) INTO v_vit_ids FROM jsonb_array_elements_text(it->'vitamin_ids') x;
      SELECT COALESCE(array_agg(name ORDER BY sort_order), '{}'), COALESCE(SUM(dose_price),0)
        INTO v_vit_names, v_vit_sum FROM public.vitamins WHERE id = ANY(v_vit_ids);
    END IF;

    v_unit := v_price + v_vit_sum;
    v_normal := 0; v_promo := 0;
    IF p.has_promo THEN
      FOR i IN 1..v_qty LOOP
        IF v_stamps >= 5 THEN v_promo := v_promo + 1; v_stamps := v_stamps - 5;
        ELSE v_normal := v_normal + 1; v_stamps := v_stamps + 1; END IF;
      END LOOP;
    ELSE
      v_normal := v_qty;
    END IF;

    IF v_normal > 0 THEN
      v_total := v_total + v_unit * v_normal;
      v_lines := v_lines || jsonb_build_object('product_id', p.id, 'product_name', p.name, 'size', v_size,
        'vitamins', to_jsonb(v_vit_names), 'quantity', v_normal, 'unit_price', v_unit, 'subtotal', v_unit * v_normal,
        'is_promo', false, 'full_unit_price', v_unit);
      IF p_order_id IS NOT NULL THEN
        INSERT INTO public.order_items(order_id, product_id, product_name, size, vitamins, quantity, unit_price, subtotal, is_promo)
        VALUES (p_order_id, p.id, p.name, v_size, v_vit_names, v_normal, v_unit, v_unit * v_normal, false);
      END IF;
    END IF;
    IF v_promo > 0 THEN
      v_promo_unit := round(v_price * 0.5)::int + v_vit_sum;
      v_total := v_total + v_promo_unit * v_promo;
      v_lines := v_lines || jsonb_build_object('product_id', p.id, 'product_name', p.name, 'size', v_size,
        'vitamins', to_jsonb(v_vit_names), 'quantity', v_promo, 'unit_price', v_promo_unit, 'subtotal', v_promo_unit * v_promo,
        'is_promo', true, 'full_unit_price', v_unit);
      IF p_order_id IS NOT NULL THEN
        INSERT INTO public.order_items(order_id, product_id, product_name, size, vitamins, quantity, unit_price, subtotal, is_promo)
        VALUES (p_order_id, p.id, p.name, v_size, v_vit_names, v_promo, v_promo_unit, v_promo_unit * v_promo, true);
      END IF;
    END IF;
  END LOOP;

  RETURN jsonb_build_object('lines', v_lines, 'total', v_total, 'stamps_before', p_stamps, 'stamps_after', v_stamps);
END;
$function$;

CREATE POLICY "Product images public read" ON storage.objects FOR SELECT
  USING (bucket_id = 'product-images');
CREATE POLICY "Admins upload product images" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'product-images' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins update product images" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'product-images' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins delete product images" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'product-images' AND public.has_role(auth.uid(), 'admin'));