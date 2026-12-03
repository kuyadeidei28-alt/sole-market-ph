-- Set direct referral commissions to 15% and platform service fee to 10%.
-- Applies to future approved subscription payments and future payouts.
BEGIN;

DO $$
DECLARE
  v_def text;
BEGIN
  SELECT pg_get_functiondef('private.admin_set_referral_rate(uuid,numeric)'::regprocedure)
    INTO v_def;
  v_def := replace(v_def, 'p_rate > 10', 'p_rate > 15');
  v_def := replace(v_def, 'between 0 and 10', 'between 0 and 15');
  EXECUTE v_def;

  SELECT pg_get_functiondef('private.admin_approve_subscription_payment(uuid)'::regprocedure)
    INTO v_def;
  v_def := replace(v_def, 'least(10, coalesce(v_rate, 0))', 'least(15, coalesce(v_rate, 0))');
  EXECUTE v_def;

  SELECT pg_get_functiondef('public.handle_new_user()'::regprocedure)
    INTO v_def;
  v_def := replace(v_def, 'commission_rate = 10', 'commission_rate = 15');
  EXECUTE v_def;
END
$$;

UPDATE public.profiles
SET commission_rate = 15,
    referral_rate_reviewed_at = now()
WHERE is_referral_partner IS TRUE;

UPDATE public.subscription_settings
SET platform_fee_rate = 10
WHERE id = 1;

COMMIT;
