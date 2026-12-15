CREATE OR REPLACE FUNCTION public.get_admin_clients()
RETURNS TABLE (
  user_id uuid,
  full_name text,
  email text,
  phone text,
  balance integer,
  stamps integer,
  lifetime_total integer
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'No autorizado';
  END IF;

  RETURN QUERY
  SELECT
    ur.user_id,
    p.full_name,
    u.email::text,
    p.phone,
    public.get_balance(ur.user_id) AS balance,
    COALESCE(sc.count, 0) AS stamps,
    COALESCE(SUM(o.total), 0)::integer AS lifetime_total
  FROM public.user_roles ur
  JOIN auth.users u ON u.id = ur.user_id
  LEFT JOIN public.profiles p ON p.id = ur.user_id
  LEFT JOIN public.stamp_counters sc ON sc.user_id = ur.user_id
  LEFT JOIN public.orders o
    ON o.user_id = ur.user_id
    AND o.status IN ('pedido', 'entregado')
  WHERE ur.role = 'cliente'
  GROUP BY ur.user_id, p.full_name, u.email, p.phone, sc.count;
END;
$function$;

REVOKE ALL ON FUNCTION public._price_order(uuid, jsonb, uuid, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_admin_clients() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_admin_clients() TO authenticated;

REVOKE ALL ON FUNCTION public.confirm_order(jsonb, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.confirm_order(jsonb, text, text) TO authenticated;
REVOKE ALL ON FUNCTION public.review_recharge(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.review_recharge(uuid, boolean) TO authenticated;
REVOKE ALL ON FUNCTION public.mark_delivered(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mark_delivered(uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.get_balance(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_balance(uuid) TO authenticated;
