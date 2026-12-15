-- Roles
CREATE TYPE public.app_role AS ENUM ('cliente', 'conductor', 'admin');

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text,
  phone text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;

CREATE POLICY "Users read own roles" ON public.user_roles FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Read own profile or staff" ON public.profiles FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'conductor'));
CREATE POLICY "Insert own profile" ON public.profiles FOR INSERT TO authenticated WITH CHECK (id = auth.uid());
CREATE POLICY "Update own profile" ON public.profiles FOR UPDATE TO authenticated USING (id = auth.uid()) WITH CHECK (id = auth.uid());

-- Menu
CREATE TABLE public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  category text NOT NULL CHECK (category IN ('jugos','comidas','bebidas','snacks')),
  size_1 text,
  price_1 integer NOT NULL CHECK (price_1 >= 0),
  size_2 text,
  price_2 integer CHECK (price_2 >= 0),
  is_juice boolean NOT NULL DEFAULT false,
  has_promo boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0
);
GRANT SELECT ON public.products TO anon, authenticated;
GRANT UPDATE ON public.products TO authenticated;
GRANT ALL ON public.products TO service_role;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Menu is public" ON public.products FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Admins edit products" ON public.products FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.vitamins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  dose_price integer NOT NULL CHECK (dose_price >= 0),
  sort_order integer NOT NULL DEFAULT 0
);
GRANT SELECT ON public.vitamins TO anon, authenticated;
GRANT ALL ON public.vitamins TO service_role;
ALTER TABLE public.vitamins ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Vitamins are public" ON public.vitamins FOR SELECT TO anon, authenticated USING (true);

-- Orders
CREATE TABLE public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  truck_id text NOT NULL DEFAULT '01',
  status text NOT NULL DEFAULT 'pedido' CHECK (status IN ('pedido','entregado','cancelado')),
  total integer NOT NULL DEFAULT 0 CHECK (total >= 0),
  payment_method text NOT NULL CHECK (payment_method IN ('saldo','efectivo')),
  created_at timestamptz NOT NULL DEFAULT now(),
  delivered_at timestamptz
);
CREATE INDEX orders_user_idx ON public.orders(user_id, created_at DESC);
CREATE INDEX orders_status_idx ON public.orders(status, created_at DESC);
GRANT SELECT ON public.orders TO authenticated;
GRANT ALL ON public.orders TO service_role;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own orders or staff" ON public.orders FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'conductor'));

CREATE TABLE public.order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id uuid REFERENCES public.products(id) ON DELETE SET NULL,
  product_name text NOT NULL,
  size text,
  vitamins text[] NOT NULL DEFAULT '{}',
  quantity integer NOT NULL CHECK (quantity > 0),
  unit_price integer NOT NULL CHECK (unit_price >= 0),
  subtotal integer NOT NULL CHECK (subtotal >= 0),
  is_promo boolean NOT NULL DEFAULT false
);
CREATE INDEX order_items_order_idx ON public.order_items(order_id);
GRANT SELECT ON public.order_items TO authenticated;
GRANT ALL ON public.order_items TO service_role;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read items of visible orders" ON public.order_items FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND (o.user_id = auth.uid() OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'conductor'))));

-- Recharges
CREATE TABLE public.recharges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  amount integer NOT NULL CHECK (amount >= 1000 AND amount <= 2000000),
  status text NOT NULL DEFAULT 'pendiente' CHECK (status IN ('pendiente','aprobada','rechazada')),
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz
);
CREATE INDEX recharges_user_idx ON public.recharges(user_id, created_at DESC);
GRANT SELECT, INSERT ON public.recharges TO authenticated;
GRANT ALL ON public.recharges TO service_role;
ALTER TABLE public.recharges ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own recharges or admin" ON public.recharges FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Request own recharge" ON public.recharges FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND status = 'pendiente' AND reviewed_at IS NULL);

-- Stamps
CREATE TABLE public.stamp_counters (
  user_id uuid PRIMARY KEY,
  count integer NOT NULL DEFAULT 0 CHECK (count >= 0)
);
GRANT SELECT ON public.stamp_counters TO authenticated;
GRANT ALL ON public.stamp_counters TO service_role;
ALTER TABLE public.stamp_counters ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own stamps or admin" ON public.stamp_counters FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

-- New user: profile + cliente role
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id) VALUES (NEW.id) ON CONFLICT DO NOTHING;
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'cliente') ON CONFLICT DO NOTHING;
  INSERT INTO public.stamp_counters (user_id, count) VALUES (NEW.id, 0) ON CONFLICT DO NOTHING;
  RETURN NEW;
END;
$$;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Balance (computed, never stored)
CREATE OR REPLACE FUNCTION public.get_balance(p_user_id uuid)
RETURNS integer LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_in bigint; v_out bigint;
BEGIN
  IF auth.uid() IS NULL OR (p_user_id <> auth.uid() AND NOT public.has_role(auth.uid(), 'admin')) THEN
    RAISE EXCEPTION 'No autorizado';
  END IF;
  SELECT COALESCE(SUM(amount),0) INTO v_in FROM public.recharges WHERE user_id = p_user_id AND status = 'aprobada';
  SELECT COALESCE(SUM(total),0) INTO v_out FROM public.orders
    WHERE user_id = p_user_id AND status IN ('pedido','entregado') AND payment_method = 'saldo';
  RETURN (v_in - v_out)::integer;
END;
$$;

-- Core pricing engine (internal). Prices come only from the DB.
-- p_items: [{ "product_id": uuid, "size": 1|2, "vitamin_ids": [uuid], "quantity": int }]
CREATE OR REPLACE FUNCTION public._price_order(p_uid uuid, p_items jsonb, p_order_id uuid, p_stamps integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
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
    SELECT * INTO p FROM public.products WHERE id = (it->>'product_id')::uuid;
    IF NOT FOUND THEN RAISE EXCEPTION 'Producto no disponible'; END IF;

    v_qty := COALESCE((it->>'quantity')::int, 0);
    IF v_qty < 1 OR v_qty > 30 THEN RAISE EXCEPTION 'Cantidad inválida'; END IF;

    v_size_idx := COALESCE((it->>'size')::int, 1);
    IF v_size_idx = 2 AND p.price_2 IS NOT NULL THEN v_size := p.size_2; v_price := p.price_2;
    ELSE v_size := p.size_1; v_price := p.price_1; END IF;

    v_vit_names := '{}'; v_vit_sum := 0;
    IF p.is_juice AND jsonb_typeof(it->'vitamin_ids') = 'array' AND jsonb_array_length(it->'vitamin_ids') > 0 THEN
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
$$;
REVOKE ALL ON FUNCTION public._price_order(uuid, jsonb, uuid, integer) FROM PUBLIC, anon, authenticated;

-- Read-only quote for the cart (same engine as checkout)
CREATE OR REPLACE FUNCTION public.quote_order(p_items jsonb)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_stamps int := 0; v_res jsonb;
BEGIN
  IF auth.uid() IS NOT NULL THEN
    SELECT count INTO v_stamps FROM public.stamp_counters WHERE user_id = auth.uid();
    v_stamps := COALESCE(v_stamps, 0);
  END IF;
  v_res := public._price_order(auth.uid(), p_items, NULL, v_stamps);
  IF auth.uid() IS NOT NULL THEN
    v_res := v_res || jsonb_build_object('balance', public.get_balance(auth.uid()));
  END IF;
  RETURN v_res;
END;
$$;
GRANT EXECUTE ON FUNCTION public.quote_order(jsonb) TO anon, authenticated;

-- Atomic checkout: order + items + stamps + balance validation
CREATE OR REPLACE FUNCTION public.confirm_order(p_items jsonb, p_payment_method text, p_truck_id text DEFAULT '01')
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_uid uuid := auth.uid(); v_order uuid; v_stamps int; v_res jsonb; v_total int; v_balance int;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Debes iniciar sesión'; END IF;
  IF p_payment_method NOT IN ('saldo','efectivo') THEN RAISE EXCEPTION 'Método de pago inválido'; END IF;

  PERFORM pg_advisory_xact_lock(hashtext('order:' || v_uid::text));
  INSERT INTO public.stamp_counters(user_id, count) VALUES (v_uid, 0) ON CONFLICT DO NOTHING;
  SELECT count INTO v_stamps FROM public.stamp_counters WHERE user_id = v_uid FOR UPDATE;

  INSERT INTO public.orders(user_id, truck_id, status, total, payment_method)
  VALUES (v_uid, left(COALESCE(NULLIF(trim(p_truck_id), ''), '01'), 10), 'pedido', 0, p_payment_method)
  RETURNING id INTO v_order;

  v_res := public._price_order(v_uid, p_items, v_order, v_stamps);
  v_total := (v_res->>'total')::int;

  IF p_payment_method = 'saldo' THEN
    v_balance := public.get_balance(v_uid); -- this order still counts as 0 here
    IF v_balance < v_total THEN
      RAISE EXCEPTION 'Saldo insuficiente';
    END IF;
  END IF;

  UPDATE public.orders SET total = v_total WHERE id = v_order;
  UPDATE public.stamp_counters SET count = (v_res->>'stamps_after')::int WHERE user_id = v_uid;

  RETURN jsonb_build_object('order_id', v_order, 'total', v_total,
    'stamps', (v_res->>'stamps_after')::int, 'balance', public.get_balance(v_uid));
END;
$$;
GRANT EXECUTE ON FUNCTION public.confirm_order(jsonb, text, text) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.confirm_order(jsonb, text, text) FROM anon;

-- Driver: mark delivered
CREATE OR REPLACE FUNCTION public.mark_delivered(p_order_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT (public.has_role(auth.uid(), 'conductor') OR public.has_role(auth.uid(), 'admin')) THEN
    RAISE EXCEPTION 'No autorizado';
  END IF;
  UPDATE public.orders SET status = 'entregado', delivered_at = now() WHERE id = p_order_id AND status = 'pedido';
  IF NOT FOUND THEN RAISE EXCEPTION 'El pedido ya no está pendiente'; END IF;
END;
$$;
GRANT EXECUTE ON FUNCTION public.mark_delivered(uuid) TO authenticated;

-- Admin: approve / reject recharge
CREATE OR REPLACE FUNCTION public.review_recharge(p_recharge_id uuid, p_approve boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'No autorizado'; END IF;
  UPDATE public.recharges SET status = CASE WHEN p_approve THEN 'aprobada' ELSE 'rechazada' END, reviewed_at = now()
  WHERE id = p_recharge_id AND status = 'pendiente';
  IF NOT FOUND THEN RAISE EXCEPTION 'La recarga ya fue revisada'; END IF;
END;
$$;
GRANT EXECUTE ON FUNCTION public.review_recharge(uuid, boolean) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.get_balance(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.get_balance(uuid) TO authenticated;

-- Seed menu
INSERT INTO public.products (name, category, size_1, price_1, size_2, price_2, is_juice, has_promo, sort_order) VALUES
('Naranja','jugos','10oz',4000,'14oz',6000,true,false,1),
('Zanahoria','jugos','10oz',5000,'14oz',7000,true,false,2),
('Combinado','jugos','10oz',5000,'14oz',7000,true,false,3),
('Con todos los poderes','jugos','Único',20000,NULL,NULL,true,true,4),
('Empanada','comidas',NULL,3000,NULL,NULL,false,false,1),
('Pastel','comidas',NULL,3000,NULL,NULL,false,false,2),
('Papa rellena','comidas',NULL,3000,NULL,NULL,false,false,3),
('Arepa de huevo','comidas',NULL,3000,NULL,NULL,false,false,4),
('Arepa boyacense','comidas',NULL,3000,NULL,NULL,false,false,5),
('Almojábana','comidas',NULL,3000,NULL,NULL,false,false,6),
('Coca-Cola','bebidas','1500ml',8000,NULL,NULL,false,false,1),
('Coca-Cola','bebidas','400ml',4000,NULL,NULL,false,false,2),
('Pony Malta','bebidas','400ml',4000,NULL,NULL,false,false,3),
('Gatorade','bebidas','500ml',5000,NULL,NULL,false,false,4),
('Sporade','bebidas','500ml',4000,NULL,NULL,false,false,5),
('Agua','bebidas','600ml',2500,NULL,NULL,false,false,6),
('Agua con gas','bebidas','600ml',3500,NULL,NULL,false,false,7),
('Agua saborizada','bebidas','600ml',3500,NULL,NULL,false,false,8),
('Vive 100','bebidas','350ml',3500,NULL,NULL,false,false,9),
('Speed','bebidas','250ml',2500,NULL,NULL,false,false,10),
('Electrolit','bebidas','600ml',5000,NULL,NULL,false,false,11),
('Quatro','bebidas','400ml',3500,NULL,NULL,false,false,12),
('Jugo Hit','bebidas','600ml',4000,NULL,NULL,false,false,13),
('Postobón','bebidas','1500ml',6000,NULL,NULL,false,false,14),
('Gala','snacks',NULL,3000,NULL,NULL,false,false,1),
('Gansito','snacks',NULL,3000,NULL,NULL,false,false,2),
('Chocoso','snacks',NULL,3000,NULL,NULL,false,false,3),
('Festival','snacks',NULL,2000,NULL,NULL,false,false,4),
('Club Social','snacks',NULL,1500,NULL,NULL,false,false,5),
('Club Social integral','snacks',NULL,1500,NULL,NULL,false,false,6),
('Bocadillo combinado','snacks',NULL,1500,NULL,NULL,false,false,7),
('Bocadillo veleño','snacks',NULL,1000,NULL,NULL,false,false,8),
('Bombombum','snacks',NULL,800,NULL,NULL,false,false,9),
('Maní sal','snacks',NULL,4000,NULL,NULL,false,false,10),
('Maní tradicional','snacks',NULL,4000,NULL,NULL,false,false,11),
('Maní dulce','snacks',NULL,4000,NULL,NULL,false,false,12),
('Maní uvas','snacks',NULL,4000,NULL,NULL,false,false,13);

INSERT INTO public.vitamins (name, dose_price, sort_order) VALUES
('Vitacerebrina',2000,1),('Gingoviloba',2000,2),('Todo en uno',2000,3),('Meromacho',2000,4),
('Vitafer',2000,5),('180',2000,6),('Shilaji',2000,7),('Vino nutricional',2000,8),
('Multicelular',2000,9),('Defensis',2000,10),('Complejo B',2000,11),('Tarrito rojo',1000,12);