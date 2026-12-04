-- Make review access policies role-scoped and avoid overlapping authenticated SELECT policies.
DROP POLICY IF EXISTS "Admins can view all reviews" ON public.reviews;
DROP POLICY IF EXISTS "Users can view own reviews" ON public.reviews;
CREATE POLICY "Review owners and admins can view reviews"
  ON public.reviews
  FOR SELECT
  TO authenticated
  USING (
    (SELECT auth.uid()) = user_id
    OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
  );

-- Anonymous access is limited to reviews for approved products; column grants below
-- prevent exposure of reviewer account IDs.
CREATE POLICY "Public can view approved product reviews"
  ON public.reviews
  FOR SELECT
  TO anon
  USING (
    EXISTS (
      SELECT 1
      FROM public.products AS p
      WHERE p.id = reviews.product_id
        AND p.approved IS TRUE
        AND p.status = 'approved'::public.product_status
    )
  );

CREATE OR REPLACE VIEW public.public_product_reviews
  WITH (security_barrier = true, security_invoker = true)
AS
  SELECT r.id, r.product_id, r.rating, r.comment, r.created_at
  FROM public.reviews AS r
  JOIN public.products AS p ON p.id = r.product_id
  WHERE p.approved IS TRUE
    AND p.status = 'approved'::public.product_status;

REVOKE SELECT ON TABLE public.reviews FROM authenticated;
GRANT SELECT (id, product_id, rating, comment, created_at) ON TABLE public.reviews TO anon, authenticated;
GRANT SELECT (user_id) ON TABLE public.reviews TO authenticated;
GRANT SELECT ON TABLE public.public_product_reviews TO anon, authenticated, service_role;