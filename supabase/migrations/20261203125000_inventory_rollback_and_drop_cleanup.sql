-- Atomic stock rollback for checkout failures and cleanup of deleted products
-- from drop membership arrays. Both operations are server-side only.

CREATE OR REPLACE FUNCTION public.release_reserved_items(_items jsonb)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  it record;
  affected integer;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'Only the checkout service may release reserved stock';
  END IF;

  IF jsonb_typeof(_items) <> 'array' THEN
    RAISE EXCEPTION 'Items must be an array';
  END IF;

  FOR it IN
    SELECT
      (item->>'product_id')::uuid AS product_id,
      SUM((item->>'quantity')::integer)::integer AS quantity
    FROM jsonb_array_elements(_items) AS item
    GROUP BY (item->>'product_id')::uuid
  LOOP
    IF it.quantity IS NULL OR it.quantity <= 0 THEN
      RAISE EXCEPTION 'Invalid stock release quantity';
    END IF;

    UPDATE public.products
      SET stock_count = stock_count + it.quantity,
          in_stock = true
      WHERE id = it.product_id
        AND stock_count IS NOT NULL;
    GET DIAGNOSTICS affected = ROW_COUNT;

    IF affected = 0 AND NOT EXISTS (
      SELECT 1 FROM public.products WHERE id = it.product_id
    ) THEN
      RAISE EXCEPTION 'Product % no longer exists while releasing reserved stock', it.product_id;
    END IF;
  END LOOP;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.release_reserved_items(jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.release_reserved_items(jsonb) TO service_role;

CREATE OR REPLACE FUNCTION public.remove_deleted_product_from_drops()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.drops
    SET product_ids = array_remove(product_ids, OLD.id)
    WHERE OLD.id = ANY(product_ids);
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_remove_deleted_product_from_drops ON public.products;
CREATE TRIGGER trg_remove_deleted_product_from_drops
AFTER DELETE ON public.products
FOR EACH ROW
EXECUTE FUNCTION public.remove_deleted_product_from_drops();
