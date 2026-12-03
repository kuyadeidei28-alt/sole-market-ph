-- SOLE MARKET PH: set referral commission to 10% for the current program.
-- Every referred seller receives their own referral code; only their direct referrer earns commission.
-- Commission is created only after each approved monthly subscription payment/renewal.

UPDATE public.profiles
SET commission_rate = 10
WHERE is_referral_partner = true;

CREATE OR REPLACE FUNCTION private.admin_approve_subscription_payment(p_payment_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_payment public.subscription_payments%rowtype;
  v_subscription_id uuid;
  v_start timestamptz;
  v_expiry timestamptz;
  v_referrer_id uuid;
  v_rate numeric(5,2);
BEGIN
  IF NOT public.is_sole_market_admin() THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  SELECT * INTO v_payment
  FROM public.subscription_payments
  WHERE id = p_payment_id
  FOR UPDATE;

  IF NOT FOUND THEN RAISE EXCEPTION 'Payment not found'; END IF;
  IF v_payment.status <> 'pending' THEN RAISE EXCEPTION 'Payment is not pending'; END IF;

  IF v_payment.amount <> (
    SELECT monthly_price FROM public.subscription_settings WHERE id = 1
  ) THEN
    RAISE EXCEPTION 'Payment amount does not match monthly price';
  END IF;

  SELECT greatest(now(), coalesce(max(expires_at), now()))
  INTO v_start
  FROM public.seller_subscriptions
  WHERE seller_id = v_payment.seller_id
    AND status = 'active'
    AND expires_at > now();

  v_expiry := v_start + interval '30 days';

  UPDATE public.seller_subscriptions
  SET status = 'expired'
  WHERE seller_id = v_payment.seller_id
    AND status = 'active'
    AND expires_at <= now();

  INSERT INTO public.seller_subscriptions (seller_id, status, started_at, expires_at)
  VALUES (v_payment.seller_id, 'active', v_start, v_expiry)
  RETURNING id INTO v_subscription_id;

  UPDATE public.subscription_payments
  SET status = 'approved',
      subscription_id = v_subscription_id,
      reviewed_at = now(),
      reviewed_by = auth.uid(),
      rejection_reason = null,
      updated_at = now()
  WHERE id = p_payment_id;

  SELECT referred_by INTO v_referrer_id
  FROM public.profiles
  WHERE id = v_payment.seller_id;

  IF v_referrer_id IS NOT NULL THEN
    SELECT commission_rate INTO v_rate
    FROM public.profiles
    WHERE id = v_referrer_id
      AND is_referral_partner = true;

    IF FOUND THEN
      v_rate := greatest(0, least(10, coalesce(v_rate, 0)));

      INSERT INTO public.referral_commissions (
        referrer_id, referred_seller_id, payment_id, subscription_id,
        payment_amount, commission_rate, commission_amount
      )
      VALUES (
        v_referrer_id, v_payment.seller_id, p_payment_id, v_subscription_id,
        v_payment.amount, v_rate,
        round(v_payment.amount * v_rate / 100, 2)
      )
      ON CONFLICT (payment_id) DO NOTHING;
    END IF;
  END IF;

  RETURN v_subscription_id;
END;
$function$;

CREATE OR REPLACE FUNCTION private.admin_set_referral_rate(p_referrer_id uuid, p_rate numeric)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
  IF NOT public.is_sole_market_admin() THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  IF p_rate < 0 OR p_rate > 10 THEN
    RAISE EXCEPTION 'Commission must be between 0 and 10';
  END IF;

  UPDATE public.profiles
  SET commission_rate = p_rate,
      referral_rate_reviewed_at = now()
  WHERE id = p_referrer_id
    AND is_referral_partner = true;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Referral partner not found';
  END IF;
END;
$function$;
