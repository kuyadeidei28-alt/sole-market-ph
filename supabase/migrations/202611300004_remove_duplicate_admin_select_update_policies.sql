-- The ALL policies already grant the admin SELECT/UPDATE permissions.
-- Remove redundant narrower admin policies without changing intended access.
DROP POLICY IF EXISTS "Admins can view all seller subscriptions" ON public.seller_subscriptions;
DROP POLICY IF EXISTS "Sole admin can update subscription settings" ON public.subscription_settings;
