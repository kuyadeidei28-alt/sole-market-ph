-- Complete checkout and approval flow for Monthly, Silver, and Gold memberships.
-- Monthly remains the default for historical payments and subscriptions.

ALTER TABLE public.subscription_settings
  ADD COLUMN IF NOT EXISTS silver_price numeric(10,2) NOT NULL DEFAULT 299.00,
  ADD COLUMN IF NOT EXISTS gold_price numeric(10,2) NOT NULL DEFAULT 599.00;

ALTER TABLE public.seller_subscriptions
  ADD COLUMN IF NOT EXISTS membership_tier text NOT NULL DEFAULT 'monthly';

ALTER TABLE public.seller_subscriptions
  DROP CONSTRAINT IF EXISTS seller_subscriptions_membership_tier_check;
ALTER TABLE public.seller_subscriptions
  ADD CONSTRAINT seller_subscriptions_membership_tier_check
  CHECK (membership_tier IN ('monthly', 'silver', 'gold'));

ALTER TABLE public.subscription_payments
  ADD COLUMN IF NOT EXISTS membership_tier text NOT NULL DEFAULT 'monthly';

ALTER TABLE public.subscription_payments
  DROP CONSTRAINT IF EXISTS subscription_payments_membership_tier_check;
ALTER TABLE public.subscription_payments
  ADD CONSTRAINT subscription_payments_membership_tier_check
  CHECK (membership_tier IN ('monthly', 'silver', 'gold'));

DROP POLICY IF EXISTS "Sellers and admins can insert subscription payments" ON public.subscription_payments;
CREATE POLICY "Sellers and admins can insert subscription payments"
ON public.subscription_payments
FOR INSERT TO authenticated
WITH CHECK (
  private.is_sole_market_admin()
  OR (
    seller_id = (select auth.uid())
    AND status = 'pending'
    AND subscription_id IS NULL
    AND reference_number IS NOT NULL
    AND NULLIF(trim(reference_number), '') IS NOT NULL
    AND proof_url LIKE ((select auth.uid())::text || '/%')
    AND EXISTS (
      SELECT 1
      FROM public.subscription_settings s
      WHERE s.id = 1
        AND s.is_enabled = true
        AND amount = CASE membership_tier
          WHEN 'monthly' THEN s.monthly_price
          WHEN 'silver' THEN s.silver_price
          WHEN 'gold' THEN s.gold_price
          ELSE NULL
        END
    )
  )
);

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
  v_expected_amount numeric(10,2);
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

  SELECT CASE v_payment.membership_tier
    WHEN 'monthly' THEN monthly_price
    WHEN 'silver' THEN silver_price
    WHEN 'gold' THEN gold_price
    ELSE NULL
  END
  INTO v_expected_amount
  FROM public.subscription_settings
  WHERE id = 1;

  IF v_expected_amount IS NULL OR v_payment.amount <> v_expected_amount THEN
    RAISE EXCEPTION 'Payment amount does not match selected membership plan';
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

  INSERT INTO public.seller_subscriptions
    (seller_id, status, started_at, expires_at, membership_tier)
  VALUES
    (v_payment.seller_id, 'active', v_start, v_expiry, v_payment.membership_tier)
  RETURNING id INTO v_subscription_id;

  UPDATE public.subscription_payments
  SET status = 'approved',
      subscription_id = v_subscription_id,
      reviewed_at = now(),
      reviewed_by = auth.uid(),
      rejection_reason = NULL,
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
      v_rate := greatest(0, least(15, coalesce(v_rate, 0)));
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

DROP POLICY IF EXISTS "Public can read active seller membership tiers" ON public.seller_subscriptions;
CREATE POLICY "Public can read active seller membership tiers"
ON public.seller_subscriptions
FOR SELECT TO anon, authenticated
USING (status = 'active' AND expires_at IS NOT NULL AND expires_at > now());

GRANT SELECT (seller_id, membership_tier, status, expires_at)
ON public.seller_subscriptions TO anon, authenticated;
