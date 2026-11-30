-- The browser can unsubscribe its own local PushSubscription directly.
-- Do not expose a public RPC that can delete any endpoint by supplying its URL.
-- Expired endpoints are removed by the admin sender after the push service returns 404/410.
REVOKE ALL ON FUNCTION public.unregister_push_subscription(text) FROM PUBLIC, anon, authenticated;
