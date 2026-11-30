-- Trigger-only function. Existing BEFORE INSERT trigger continues to invoke it;
-- browser roles must not be able to call it directly through the Supabase RPC API.
REVOKE ALL ON FUNCTION public.set_product_status_by_subscription_mode() FROM PUBLIC, anon, authenticated;
