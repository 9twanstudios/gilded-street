-- Keep product/creator assets owner-scoped and limit uploads to supported image formats.
-- Profile and FitCheck images remain available to authenticated account owners.
-- The creators/ namespace is reserved for approved creators and ACP admins.

UPDATE storage.buckets
SET file_size_limit = 5242880,
    allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp']
WHERE id = 'product-images';

DROP POLICY IF EXISTS "product-images owner insert" ON storage.objects;
CREATE POLICY "product-images owner insert"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'product-images'
  AND (storage.foldername(name))[1] IN ('profiles', 'fits', 'creators')
  AND (storage.foldername(name))[2] = auth.uid()::text
  AND (
    (storage.foldername(name))[1] IN ('profiles', 'fits')
    OR public.has_role(auth.uid(), 'creator'::app_role)
    OR public.has_role(auth.uid(), 'admin'::app_role)
  )
);

DROP POLICY IF EXISTS "product-images owner update" ON storage.objects;
CREATE POLICY "product-images owner update"
ON storage.objects FOR UPDATE TO authenticated
USING (
  bucket_id = 'product-images'
  AND (storage.foldername(name))[1] IN ('profiles', 'fits', 'creators')
  AND (storage.foldername(name))[2] = auth.uid()::text
  AND (
    (storage.foldername(name))[1] IN ('profiles', 'fits')
    OR public.has_role(auth.uid(), 'creator'::app_role)
    OR public.has_role(auth.uid(), 'admin'::app_role)
  )
)
WITH CHECK (
  bucket_id = 'product-images'
  AND (storage.foldername(name))[1] IN ('profiles', 'fits', 'creators')
  AND (storage.foldername(name))[2] = auth.uid()::text
  AND (
    (storage.foldername(name))[1] IN ('profiles', 'fits')
    OR public.has_role(auth.uid(), 'creator'::app_role)
    OR public.has_role(auth.uid(), 'admin'::app_role)
  )
);

DROP POLICY IF EXISTS "product-images owner delete" ON storage.objects;
CREATE POLICY "product-images owner delete"
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'product-images'
  AND (storage.foldername(name))[1] IN ('profiles', 'fits', 'creators')
  AND (storage.foldername(name))[2] = auth.uid()::text
  AND (
    (storage.foldername(name))[1] IN ('profiles', 'fits')
    OR public.has_role(auth.uid(), 'creator'::app_role)
    OR public.has_role(auth.uid(), 'admin'::app_role)
  )
);
