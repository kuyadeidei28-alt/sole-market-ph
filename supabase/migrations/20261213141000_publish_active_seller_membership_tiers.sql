DROP VIEW IF EXISTS public.public_active_silver_sellers;
CREATE OR REPLACE VIEW public.public_active_seller_memberships
WITH (security_barrier = true)
AS
SELECT DISTINCT ON (s.seller_id)
  s.seller_id,
  s.membership_tier
FROM public.seller_subscriptions AS s
WHERE s.status = 'active'
  AND s.membership_tier IN ('silver', 'gold')
  AND s.expires_at IS NOT NULL
  AND s.expires_at > now()
ORDER BY s.seller_id, s.expires_at DESC;

REVOKE ALL ON public.public_active_seller_memberships FROM PUBLIC;
GRANT SELECT ON public.public_active_seller_memberships TO anon, authenticated;
