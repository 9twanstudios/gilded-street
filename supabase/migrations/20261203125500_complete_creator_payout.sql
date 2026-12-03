-- Complete a manually executed creator payout only after an admin enters
-- the actual M-Pesa/bank provider reference. This does not initiate a transfer.

CREATE OR REPLACE FUNCTION public.complete_withdrawal(
  _id uuid,
  _payment_reference text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  w public.withdrawals%ROWTYPE;
  entry_count integer;
  clean_reference text := NULLIF(BTRIM(_payment_reference), '');
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Only admins may complete creator payouts';
  END IF;
  IF clean_reference IS NULL OR LENGTH(clean_reference) > 120 THEN
    RAISE EXCEPTION 'Enter a valid payout provider reference';
  END IF;

  SELECT * INTO w
    FROM public.withdrawals
    WHERE id = _id
    FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Withdrawal not found';
  END IF;

  -- Allow a retry only when the same already-completed payout reference is used.
  IF w.status = 'completed' THEN
    IF EXISTS (
      SELECT 1 FROM public.ledger_entries
      WHERE idempotency_key = 'withdrawal-' || w.id::text
        AND type = 'payout'
        AND status = 'completed'
        AND reference = clean_reference
    ) THEN
      RETURN;
    END IF;
    RAISE EXCEPTION 'Withdrawal has already been completed';
  END IF;

  IF w.status <> 'approved' THEN
    RAISE EXCEPTION 'Only approved withdrawals can be marked as paid';
  END IF;

  UPDATE public.ledger_entries
    SET status = 'completed',
        reference = clean_reference,
        description = 'Payout sent — provider reference: ' || clean_reference
    WHERE idempotency_key = 'withdrawal-' || w.id::text
      AND user_id = w.user_id
      AND type = 'payout'
      AND amount = w.amount
      AND status = 'pending';
  GET DIAGNOSTICS entry_count = ROW_COUNT;

  IF entry_count <> 1 THEN
    RAISE EXCEPTION 'Pending payout ledger entry is missing or inconsistent';
  END IF;

  UPDATE public.withdrawals
    SET status = 'completed',
        processed_at = now(),
        admin_note = 'Payout provider reference: ' || clean_reference
    WHERE id = w.id;

  PERFORM public.log_admin_action(
    'withdrawal.completed',
    'withdrawal',
    w.id,
    jsonb_build_object('payment_reference', clean_reference)
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.complete_withdrawal(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.complete_withdrawal(uuid, text) TO authenticated;
