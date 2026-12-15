DROP POLICY IF EXISTS "Controlled read for product images" ON storage.objects;

DROP POLICY IF EXISTS "Menu product images readable" ON storage.objects;
CREATE POLICY "Menu product images readable" ON storage.objects
FOR SELECT TO anon, authenticated
USING (
  bucket_id = 'product-images'
  AND (
    EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.image_url = storage.objects.name
    )
    OR EXISTS (
      SELECT 1 FROM public.promo_popups pp
      WHERE pp.is_active = true
        AND pp.image_url = storage.objects.name
    )
  )
);