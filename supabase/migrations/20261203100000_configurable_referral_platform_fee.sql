-- Configurable platform service fee for referral payouts; initial rate 5%.
ALTER TABLE public.subscription_settings
  ADD COLUMN IF NOT EXISTS platform_fee_rate numeric(5,2) NOT NULL DEFAULT 5;
ALTER TABLE public.subscription_settings
  DROP CONSTRAINT IF EXISTS subscription_settings_platform_fee_rate_check;
ALTER TABLE public.subscription_settings
  ADD CONSTRAINT subscription_settings_platform_fee_rate_check
  CHECK (platform_fee_rate >= 0 AND platform_fee_rate <= 100);
UPDATE public.subscription_settings SET platform_fee_rate = 5 WHERE id = 1;

CREATE OR REPLACE FUNCTION private.admin_mark_referral_period_paid(
  p_referrer_id uuid, p_period_start date, p_period_end date, p_gcash_reference text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_gross numeric(12,2);
  v_fee_rate numeric(5,2);
  v_fee numeric(12,2);
  v_net numeric(12,2);
  v_payout_id uuid;
BEGIN
  IF NOT public.is_sole_market_admin() THEN RAISE EXCEPTION 'Not authorized'; END IF;
  IF p_period_start IS NULL OR p_period_end IS NULL OR p_period_end < p_period_start THEN
    RAISE EXCEPTION 'Invalid payout period';
  END IF;
  IF trim(coalesce(p_gcash_reference, '')) = '' THEN RAISE EXCEPTION 'GCash reference required'; END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(p_referrer_id::text, 0));
  PERFORM id FROM public.referral_commissions
  WHERE referrer_id = p_referrer_id AND payout_id IS NULL
    AND created_at >= p_period_start::timestamptz
    AND created_at < (p_period_end + 1)::timestamptz
  FOR UPDATE;

  SELECT coalesce(sum(commission_amount), 0) INTO v_gross
  FROM public.referral_commissions
  WHERE referrer_id = p_referrer_id AND payout_id IS NULL
    AND created_at >= p_period_start::timestamptz
    AND created_at < (p_period_end + 1)::timestamptz;
  IF v_gross <= 0 THEN RAISE EXCEPTION 'No unpaid commissions found'; END IF;

  SELECT platform_fee_rate INTO v_fee_rate
  FROM public.subscription_settings WHERE id = 1;
  v_fee_rate := greatest(0, least(100, coalesce(v_fee_rate, 5)));
  v_fee := round(v_gross * v_fee_rate / 100, 2);
  v_net := v_gross - v_fee;

  INSERT INTO public.referral_payouts (
    referrer_id, period_start, period_end, gross_commission,
    platform_fee_amount, net_amount, gcash_reference, paid_by
  ) VALUES (
    p_referrer_id, p_period_start, p_period_end, v_gross,
    v_fee, v_net, trim(p_gcash_reference), auth.uid()
  ) RETURNING id INTO v_payout_id;

  UPDATE public.referral_commissions SET payout_id = v_payout_id
  WHERE referrer_id = p_referrer_id AND payout_id IS NULL
    AND created_at >= p_period_start::timestamptz
    AND created_at < (p_period_end + 1)::timestamptz;
  RETURN v_payout_id;
END;
$function$;
