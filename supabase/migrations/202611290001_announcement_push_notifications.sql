-- SOLE MARKET PH announcements and web push subscriptions.
-- Applied to production on 2026-11-29; keep this migration in source control.

CREATE TABLE IF NOT EXISTS public.push_subscriptions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 endpoint text NOT NULL UNIQUE,
 p256dh text NOT NULL,
 auth text NOT NULL,
 user_agent text,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.announcements (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 80),
 body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 240),
 url text NOT NULL DEFAULT '/announcements',
 published boolean NOT NULL DEFAULT true,
 sent_count integer NOT NULL DEFAULT 0,
 failed_count integer NOT NULL DEFAULT 0,
 created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can read published announcements" ON public.announcements;
CREATE POLICY "Public can read published announcements"
ON public.announcements FOR SELECT TO anon, authenticated
USING (published = true);

DROP POLICY IF EXISTS "Admins can read all announcements" ON public.announcements;
CREATE POLICY "Admins can read all announcements"
ON public.announcements FOR SELECT TO authenticated
USING (public.is_sole_market_admin());

DROP POLICY IF EXISTS "Admins can update announcement delivery counts" ON public.announcements;
CREATE POLICY "Admins can update announcement delivery counts"
ON public.announcements FOR UPDATE TO authenticated
USING (public.is_sole_market_admin())
WITH CHECK (public.is_sole_market_admin());

GRANT SELECT ON public.announcements TO anon, authenticated;
GRANT UPDATE (sent_count, failed_count) ON public.announcements TO authenticated;

CREATE OR REPLACE FUNCTION public.register_push_subscription(
 p_endpoint text, p_p256dh text, p_auth text, p_user_agent text DEFAULT NULL
) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE new_id uuid;
BEGIN
 IF p_endpoint IS NULL OR left(p_endpoint,8) <> 'https://' OR length(p_endpoint)>2048
 OR p_p256dh IS NULL OR length(p_p256dh)>200 OR p_auth IS NULL OR length(p_auth)>200
 THEN RAISE EXCEPTION 'Invalid push subscription.'; END IF;
 INSERT INTO public.push_subscriptions(endpoint,p256dh,auth,user_agent)
 VALUES(p_endpoint,p_p256dh,p_auth,left(p_user_agent,500))
 ON CONFLICT(endpoint) DO UPDATE SET p256dh=excluded.p256dh,auth=excluded.auth,
 user_agent=excluded.user_agent,updated_at=now()
 RETURNING id INTO new_id;
 RETURN new_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.unregister_push_subscription(p_endpoint text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
 DELETE FROM public.push_subscriptions WHERE endpoint=p_endpoint;
 RETURN FOUND;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_list_push_subscriptions()
RETURNS TABLE(id uuid, endpoint text, p256dh text, auth text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
 IF auth.uid() IS NULL OR NOT public.is_sole_market_admin() THEN
   RAISE EXCEPTION 'Admin access required.';
 END IF;
 RETURN QUERY SELECT s.id,s.endpoint,s.p256dh,s.auth FROM public.push_subscriptions s;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_remove_push_subscription(p_endpoint text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
 IF auth.uid() IS NULL OR NOT public.is_sole_market_admin() THEN
   RAISE EXCEPTION 'Admin access required.';
 END IF;
 DELETE FROM public.push_subscriptions WHERE endpoint=p_endpoint;
 RETURN FOUND;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_create_announcement(
 p_title text, p_body text, p_url text DEFAULT '/announcements'
) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE new_id uuid;
BEGIN
 IF auth.uid() IS NULL OR NOT public.is_sole_market_admin() THEN
   RAISE EXCEPTION 'Admin access required.';
 END IF;
 IF length(trim(p_title)) NOT BETWEEN 1 AND 80 OR length(trim(p_body)) NOT BETWEEN 1 AND 240 THEN
   RAISE EXCEPTION 'Title or message length is invalid.';
 END IF;
 INSERT INTO public.announcements(title,body,url,published)
 VALUES(trim(p_title),trim(p_body),coalesce(nullif(p_url,''),'/announcements'),true)
 RETURNING id INTO new_id;
 RETURN new_id;
END;
$$;

REVOKE ALL ON FUNCTION public.register_push_subscription(text,text,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.register_push_subscription(text,text,text,text) TO anon, authenticated;
REVOKE ALL ON FUNCTION public.unregister_push_subscription(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.unregister_push_subscription(text) TO anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_list_push_subscriptions() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_push_subscriptions() TO authenticated;
REVOKE ALL ON FUNCTION public.admin_remove_push_subscription(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_remove_push_subscription(text) TO authenticated;
REVOKE ALL ON FUNCTION public.admin_create_announcement(text,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_create_announcement(text,text,text) TO authenticated;

NOTIFY pgrst, 'reload schema';
