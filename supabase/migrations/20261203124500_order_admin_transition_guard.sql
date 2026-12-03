-- Admin order fulfillment must progress in sequence.
-- Payment-provider/service-role settlement remains the only path allowed to cancel
-- an order directly, because it is responsible for releasing reserved inventory.

CREATE OR REPLACE FUNCTION public.enforce_admin_order_progression()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.status IS NOT DISTINCT FROM OLD.status THEN
    RETURN NEW;
  END IF;

  -- Trusted payment and checkout functions run with the service role and own
  -- the atomic payment/stock settlement transitions.
  IF auth.role() = 'service_role' THEN
    RETURN NEW;
  END IF;

  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Only admins or payment settlement services may change order status';
  END IF;

  IF OLD.status = 'pending' AND NEW.status = 'processing' THEN
    IF NULLIF(BTRIM(NEW.payment_reference), '') IS NULL THEN
      RAISE EXCEPTION 'A payment reference is required before processing this order';
    END IF;
    RETURN NEW;
  END IF;

  IF OLD.status = 'processing' AND NEW.status = 'shipped' THEN
    RETURN NEW;
  END IF;

  IF OLD.status = 'shipped' AND NEW.status = 'delivered' THEN
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'Invalid order status transition: % -> %', OLD.status, NEW.status;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_admin_order_progression ON public.orders;
CREATE TRIGGER trg_enforce_admin_order_progression
BEFORE UPDATE OF status ON public.orders
FOR EACH ROW
EXECUTE FUNCTION public.enforce_admin_order_progression();
