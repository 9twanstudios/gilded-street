-- ACP catalog reliability: keep product↔drop assignment atomic and clean references on deletion.
-- Product rows remain protected by the existing admin RLS and moderation trigger.

CREATE OR REPLACE FUNCTION public.admin_assign_product_to_drop(_product_id uuid, _drop_id uuid DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Only admins may assign products to drops';
  END IF;

  PERFORM 1 FROM public.products WHERE id = _product_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Product not found';
  END IF;

  IF _drop_id IS NOT NULL THEN
    PERFORM 1 FROM public.drops WHERE id = _drop_id FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Selected drop was not found';
    END IF;
  END IF;

  -- Remove the product from every old drop before attaching it to the selected one.
  UPDATE public.drops
     SET product_ids = array_remove(COALESCE(product_ids, ARRAY[]::uuid[]), _product_id)
   WHERE _product_id = ANY(COALESCE(product_ids, ARRAY[]::uuid[]));

  IF _drop_id IS NOT NULL THEN
    UPDATE public.drops
       SET product_ids = array_append(COALESCE(product_ids, ARRAY[]::uuid[]), _product_id)
     WHERE id = _drop_id
       AND NOT (_product_id = ANY(COALESCE(product_ids, ARRAY[]::uuid[])));
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_assign_product_to_drop(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_assign_product_to_drop(uuid, uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_delete_product(_product_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Only admins may delete products';
  END IF;

  PERFORM 1 FROM public.products WHERE id = _product_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Product not found or already deleted';
  END IF;

  -- Array membership is not a foreign key, so remove references explicitly.
  UPDATE public.drops
     SET product_ids = array_remove(COALESCE(product_ids, ARRAY[]::uuid[]), _product_id)
   WHERE _product_id = ANY(COALESCE(product_ids, ARRAY[]::uuid[]));

  -- If an order or another protected record references this product, the delete
  -- fails and the surrounding transaction rolls back the drop-array cleanup too.
  DELETE FROM public.products WHERE id = _product_id;

  INSERT INTO public.audit_logs (actor_id, action, target_type, target_id, meta)
  VALUES (auth.uid(), 'product.deleted', 'product', _product_id, '{"source":"admin_acp"}'::jsonb);
END;
$$;

REVOKE ALL ON FUNCTION public.admin_delete_product(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_delete_product(uuid) TO authenticated;


-- Replace a drop's product collection atomically. This keeps the one-drop-per-product
-- rule intact when an admin edits a drop directly (not only from the product form).
CREATE OR REPLACE FUNCTION public.admin_replace_drop_products(_drop_id uuid, _product_ids uuid[])
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  normalized_ids uuid[];
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Only admins may edit drop product assignments';
  END IF;

  SELECT COALESCE(array_agg(DISTINCT requested.id ORDER BY requested.id), ARRAY[]::uuid[])
    INTO normalized_ids
  FROM unnest(COALESCE(_product_ids, ARRAY[]::uuid[])) AS requested(id);

  IF EXISTS (
    SELECT 1
    FROM unnest(normalized_ids) AS requested(id)
    LEFT JOIN public.products p ON p.id = requested.id
    WHERE p.id IS NULL
  ) THEN
    RAISE EXCEPTION 'One or more selected products no longer exist';
  END IF;

  -- Match the product-first lock ordering used by admin_assign_product_to_drop.
  PERFORM p.id
    FROM public.products p
   WHERE p.id = ANY(normalized_ids)
   ORDER BY p.id
   FOR UPDATE;

  PERFORM 1 FROM public.drops WHERE id = _drop_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Drop not found';
  END IF;

  IF cardinality(normalized_ids) > 0 THEN
    UPDATE public.drops d
       SET product_ids = ARRAY(
         SELECT existing.id
           FROM unnest(COALESCE(d.product_ids, ARRAY[]::uuid[])) AS existing(id)
          WHERE NOT (existing.id = ANY(normalized_ids))
       )
     WHERE d.id <> _drop_id
       AND COALESCE(d.product_ids, ARRAY[]::uuid[]) && normalized_ids;
  END IF;

  UPDATE public.drops
     SET product_ids = normalized_ids
   WHERE id = _drop_id;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_replace_drop_products(uuid, uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_replace_drop_products(uuid, uuid[]) TO authenticated;
