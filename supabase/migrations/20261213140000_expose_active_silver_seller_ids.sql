CREATE OR REPLACE VIEW public.public_active_silver_sellers
WITH (security_barrier = true)
AS
SELECT DISTINCT s.seller_id
FROM public.seller_subscriptions AS s
WHERE s.status = 'active'
  AND s.membership_tier = 'silver'
  AND s.expires_at IS NOT NULL
  AND s.expires_at > now();

REVOKE ALL ON public.public_active_silver_sellers FROM PUBLIC;
GRANT SELECT ON public.public_active_silver_sellers TO anon, authenticated;
