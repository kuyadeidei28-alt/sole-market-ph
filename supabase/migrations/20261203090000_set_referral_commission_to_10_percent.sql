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


-- Ensure every valid invitee receives their own referral code at signup.
-- Explicitly set 10% because profiles may have a legacy default of 20%.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_code text;
  v_referrer_id uuid;
  v_invite_id uuid;
  v_new_code text;
  v_initial_partner boolean := false;
BEGIN
  v_code := upper(trim(coalesce(new.raw_user_meta_data ->> 'referral_code', '')));

  IF v_code <> '' THEN
    SELECT id INTO v_invite_id
    FROM public.referral_invites
    WHERE upper(token) = v_code AND claimed_at IS NULL
    FOR UPDATE;

    IF FOUND THEN
      v_initial_partner := true;
      UPDATE public.referral_invites
      SET claimed_by = new.id, claimed_at = now()
      WHERE id = v_invite_id;
    ELSE
      SELECT id INTO v_referrer_id
      FROM public.profiles
      WHERE upper(referral_code) = v_code AND is_referral_partner = true
      LIMIT 1;

      IF NOT FOUND THEN
        RAISE EXCEPTION 'Invalid or already-used invitation link';
      END IF;
      IF v_referrer_id = new.id THEN
        RAISE EXCEPTION 'You cannot use your own referral link';
      END IF;
    END IF;
  END IF;

  INSERT INTO public.profiles (id, display_name, referred_by)
  VALUES (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'display_name', split_part(coalesce(new.email, ''), '@', 1)),
    v_referrer_id
  )
  ON CONFLICT (id) DO NOTHING;

  IF v_initial_partner OR v_referrer_id IS NOT NULL THEN
    LOOP
      v_new_code := 'SM' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
      EXIT WHEN NOT EXISTS (
        SELECT 1 FROM public.profiles WHERE upper(referral_code) = v_new_code
      );
    END LOOP;

    UPDATE public.profiles
    SET is_referral_partner = true,
        referral_code = coalesce(referral_code, v_new_code),
        commission_rate = 10
    WHERE id = new.id;
  END IF;

  RETURN new;
END;
$$;
