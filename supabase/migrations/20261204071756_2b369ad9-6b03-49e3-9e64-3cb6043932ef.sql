-- Restrict financial settings to authenticated admins.
DROP POLICY IF EXISTS "Anyone can read settings" ON public.platform_settings;
CREATE POLICY "Admins can read settings"
  ON public.platform_settings
  FOR SELECT
  TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));

DROP POLICY IF EXISTS "Admins can update settings" ON public.platform_settings;
CREATE POLICY "Admins can update settings"
  ON public.platform_settings
  FOR UPDATE
  TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
  WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));

-- Keep public product reviews readable without exposing reviewer account IDs.
DROP POLICY IF EXISTS "Anyone can view reviews" ON public.reviews;
CREATE POLICY "Admins can view all reviews"
  ON public.reviews
  FOR SELECT
  TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));
CREATE POLICY "Users can view own reviews"
  ON public.reviews
  FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE OR REPLACE VIEW public.public_product_reviews
  WITH (security_barrier = true)
AS
  SELECT r.id, r.product_id, r.rating, r.comment, r.created_at
  FROM public.reviews AS r
  JOIN public.products AS p ON p.id = r.product_id
  WHERE p.approved IS TRUE
    AND p.status = 'approved'::public.product_status;

REVOKE SELECT ON TABLE public.reviews FROM PUBLIC, anon;
GRANT SELECT ON TABLE public.public_product_reviews TO anon, authenticated, service_role;

-- FitCheck only needs a signed-in user's own like records; public counts remain on fits.
DROP POLICY IF EXISTS "Anyone view fit likes" ON public.fit_likes;
CREATE POLICY "Users view own fit likes"
  ON public.fit_likes
  FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- The legacy fits bucket does not exist, so remove only the flagged public-read rule.
DROP POLICY IF EXISTS "fits public read" ON storage.objects;