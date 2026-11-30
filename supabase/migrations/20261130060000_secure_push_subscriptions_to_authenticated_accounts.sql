-- Bind push endpoints to authenticated accounts and prevent anonymous registrations.
-- Legacy rows remain intact but are not sent to until a signed-in owner re-registers them.
ALTER TABLE public.push_subscriptions
  ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS push_subscriptions_user_id_idx
  ON public.push_subscriptions(user_id);

CREATE OR REPLACE FUNCTION public.register_push_subscription(
  p_endpoint text,
  p_p256dh text,
  p_auth text,
  p_user_agent text DEFAULT NULL
) RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  new_id uuid;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required to enable announcements.';
  END IF;

  IF p_endpoint IS NULL
    OR left(p_endpoint, 8) <> 'https://'
    OR length(p_endpoint) > 2048
    OR p_p256dh IS NULL
    OR length(p_p256dh) > 200
    OR p_auth IS NULL
    OR length(p_auth) > 200
  THEN
    RAISE EXCEPTION 'Invalid push subscription.';
  END IF;

  INSERT INTO public.push_subscriptions(user_id, endpoint, p256dh, auth, user_agent)
  VALUES (v_user_id, p_endpoint, p_p256dh, p_auth, left(p_user_agent, 500))
  ON CONFLICT (endpoint) DO UPDATE
    SET user_id = EXCLUDED.user_id,
        p256dh = EXCLUDED.p256dh,
        auth = EXCLUDED.auth,
        user_agent = EXCLUDED.user_agent,
        updated_at = now()
    WHERE public.push_subscriptions.user_id IS NULL
       OR public.push_subscriptions.user_id = EXCLUDED.user_id
  RETURNING id INTO new_id;

  IF new_id IS NULL THEN
    RAISE EXCEPTION 'This device endpoint is already registered to another account.';
  END IF;

  RETURN new_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_list_push_subscriptions()
RETURNS TABLE(id uuid, endpoint text, p256dh text, auth text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_sole_market_admin() THEN
    RAISE EXCEPTION 'Admin access required.';
  END IF;

  RETURN QUERY
    SELECT s.id, s.endpoint, s.p256dh, s.auth
    FROM public.push_subscriptions s
    WHERE s.user_id IS NOT NULL;
END;
$function$;

REVOKE ALL ON FUNCTION public.register_push_subscription(text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.register_push_subscription(text, text, text, text) TO authenticated;
REVOKE ALL ON FUNCTION public.admin_list_push_subscriptions() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_push_subscriptions() TO authenticated;

NOTIFY pgrst, 'reload schema';
