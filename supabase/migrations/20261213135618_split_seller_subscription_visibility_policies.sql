-- Keep guest access limited to active subscription rows used by the public
-- membership projection. Do not call the private admin authorization function
-- from an anon RLS policy.
DROP POLICY IF EXISTS "Seller subscriptions visibility consolidated"
  ON public.seller_subscriptions;

CREATE POLICY "Public can view active seller subscriptions"
  ON public.seller_subscriptions
  FOR SELECT
  TO anon
  USING (
    status = 'active'
    AND expires_at IS NOT NULL
    AND expires_at > now()
  );

CREATE POLICY "Sellers and admins can view seller subscriptions"
  ON public.seller_subscriptions
  FOR SELECT
  TO authenticated
  USING (
    (
      status = 'active'
      AND expires_at IS NOT NULL
      AND expires_at > now()
    )
    OR seller_id = (SELECT auth.uid())
    OR private.is_sole_market_admin()
  );
