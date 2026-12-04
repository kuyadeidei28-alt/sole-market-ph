-- Publicly expose only the active seller membership tier needed for marketplace card styling.
-- Payment references, receipts, and other subscription details remain private.

ALTER TABLE public.seller_subscriptions
  ADD COLUMN IF NOT EXISTS membership_tier text NOT NULL DEFAULT 'monthly';

ALTER TABLE public.seller_subscriptions
  DROP CONSTRAINT IF EXISTS seller_subscriptions_membership_tier_check;

ALTER TABLE public.seller_subscriptions
  ADD CONSTRAINT seller_subscriptions_membership_tier_check
  CHECK (membership_tier IN ('monthly', 'silver', 'gold'));

DROP POLICY IF EXISTS "Public can read active seller membership tiers" ON public.seller_subscriptions;

CREATE POLICY "Public can read active seller membership tiers"
ON public.seller_subscriptions
FOR SELECT
TO anon, authenticated
USING (status = 'active' AND expires_at IS NOT NULL AND expires_at > now());

GRANT SELECT (seller_id, membership_tier, status, expires_at)
ON public.seller_subscriptions
TO anon, authenticated;
