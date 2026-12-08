-- Keep platform finance settings admin-only.
DROP POLICY IF EXISTS "Anyone can read settings" ON public.platform_settings;
DROP POLICY IF EXISTS "Admins can read settings" ON public.platform_settings;
CREATE POLICY "Admins can read settings"
  ON public.platform_settings FOR SELECT TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));
DROP POLICY IF EXISTS "Admins can update settings" ON public.platform_settings;
CREATE POLICY "Admins can update settings"
  ON public.platform_settings FOR UPDATE TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
  WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));

-- Keep public review display data separate from reviewer account identifiers.
DROP POLICY IF EXISTS "Anyone can view reviews" ON public.reviews;
DROP POLICY IF EXISTS "Admins can view all reviews" ON public.reviews;
DROP POLICY IF EXISTS "Users can view own reviews" ON public.reviews;
DROP POLICY IF EXISTS "Review owners and admins can view reviews" ON public.reviews;
DROP POLICY IF EXISTS "Public can view approved product reviews" ON public.reviews;
CREATE POLICY "Review owners and admins can view reviews"
  ON public.reviews FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role));
CREATE POLICY "Public can view approved product reviews"
  ON public.reviews FOR SELECT TO anon
  USING (EXISTS (
    SELECT 1 FROM public.products AS p
    WHERE p.id = reviews.product_id
      AND p.approved IS TRUE
      AND p.status = 'approved'::public.product_status
  ));
CREATE OR REPLACE VIEW public.public_product_reviews
  WITH (security_barrier = true, security_invoker = true)
AS
  SELECT r.id, r.product_id, r.rating, r.comment, r.created_at
  FROM public.reviews AS r
  JOIN public.products AS p ON p.id = r.product_id
  WHERE p.approved IS TRUE
    AND p.status = 'approved'::public.product_status;
REVOKE SELECT ON TABLE public.reviews FROM PUBLIC, anon, authenticated;
GRANT SELECT (id, product_id, rating, comment, created_at) ON TABLE public.reviews TO anon, authenticated;
GRANT SELECT (user_id) ON TABLE public.reviews TO authenticated;
GRANT SELECT ON TABLE public.public_product_reviews TO anon, authenticated, service_role;

-- FitCheck counts remain public on fits; individual like rows are owner-only.
DROP POLICY IF EXISTS "Anyone view fit likes" ON public.fit_likes;
DROP POLICY IF EXISTS "Users view own fit likes" ON public.fit_likes;
CREATE POLICY "Users view own fit likes"
  ON public.fit_likes FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- Remove only the flagged policy; the legacy fits bucket is not present.
DROP POLICY IF EXISTS "fits public read" ON storage.objects;