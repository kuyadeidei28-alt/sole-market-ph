-- Regression guardrails for the reviewed SECURITY DEFINER RPC surface.
-- Read-only: safe to run against production or a staging database.
-- Expected current state: 9 authenticated SECURITY DEFINER functions and two
-- intentionally public endpoints: published seller contact/avatar fields and
-- token-gated Silver seller stock sharing (get_shared_seller_store).
DO $checks$
DECLARE
  v_count integer;
  v_anon_count integer;
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.prosecdef
      AND has_function_privilege('anon', p.oid, 'EXECUTE')
      AND NOT (
        (p.proname = 'public_seller_avatars' AND pg_get_function_identity_arguments(p.oid) = 'p_seller_ids uuid[]')
        OR (p.proname = 'get_shared_seller_store' AND pg_get_function_identity_arguments(p.oid) = 'p_token text')
      )
  ) THEN
    RAISE EXCEPTION 'An unexpected public SECURITY DEFINER function is executable by anon.';
  END IF;

  IF NOT has_function_privilege('anon', 'public.public_seller_avatars(uuid[])', 'EXECUTE') THEN
    RAISE EXCEPTION 'The published seller avatar/contact lookup must remain available to anon.';
  END IF;

  IF NOT has_function_privilege('anon', 'public.get_shared_seller_store(text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'Token-gated shared seller stores must remain available to guest buyers.';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.prosecdef
      AND has_function_privilege('authenticated', p.oid, 'EXECUTE')
      AND NOT EXISTS (
        SELECT 1
        FROM unnest(coalesce(p.proconfig, ARRAY[]::text[])) AS setting
        WHERE setting LIKE 'search_path=%'
      )
  ) THEN
    RAISE EXCEPTION 'An authenticated SECURITY DEFINER function has no pinned search_path.';
  END IF;

  SELECT count(*) INTO v_count
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public'
    AND p.prosecdef
    AND has_function_privilege('authenticated', p.oid, 'EXECUTE');

  IF v_count <> 9 THEN
    RAISE EXCEPTION 'Reviewed SECURITY DEFINER RPC count changed: expected 9, found %.', v_count;
  END IF;

  SELECT count(*) INTO v_anon_count
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public'
    AND p.prosecdef
    AND has_function_privilege('anon', p.oid, 'EXECUTE');

  IF v_anon_count <> 2 THEN
    RAISE EXCEPTION 'Expected exactly two explicitly public SECURITY DEFINER endpoints, found %.', v_anon_count;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relname = 'public_active_seller_memberships'
      AND coalesce(c.reloptions, ARRAY[]::text[]) @> ARRAY['security_invoker=true']
  ) THEN
    RAISE EXCEPTION 'Public seller membership view must run with caller permissions.';
  END IF;

  IF NOT (
    has_column_privilege('anon', 'public.seller_subscriptions', 'seller_id', 'SELECT')
    AND has_column_privilege('anon', 'public.seller_subscriptions', 'membership_tier', 'SELECT')
    AND has_column_privilege('anon', 'public.seller_subscriptions', 'status', 'SELECT')
    AND has_column_privilege('anon', 'public.seller_subscriptions', 'expires_at', 'SELECT')
  ) THEN
    RAISE EXCEPTION 'Guest membership projection column grants are incomplete.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'seller_subscriptions'
      AND policyname = 'Public can view active seller subscriptions'
      AND roles @> ARRAY['anon']::name[]
      AND cmd = 'SELECT'
      AND position('is_sole_market_admin' in coalesce(qual, '')) = 0
  ) THEN
    RAISE EXCEPTION 'Guest subscription RLS policy must not call private admin authorization.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'seller_subscriptions'
      AND policyname = 'Sellers and admins can view seller subscriptions'
      AND roles @> ARRAY['authenticated']::name[]
      AND cmd = 'SELECT'
      AND position('is_sole_market_admin' in coalesce(qual, '')) > 0
  ) THEN
    RAISE EXCEPTION 'Authenticated subscription visibility policy is missing admin access.';
  END IF;
END;
$checks$;

SELECT
  count(*) FILTER (WHERE p.prosecdef AND has_function_privilege('authenticated', p.oid, 'EXECUTE')) AS authenticated_security_definer_functions,
  count(*) FILTER (WHERE p.prosecdef AND has_function_privilege('anon', p.oid, 'EXECUTE')) AS anon_security_definer_functions,
  count(*) FILTER (
    WHERE p.prosecdef
      AND has_function_privilege('authenticated', p.oid, 'EXECUTE')
      AND EXISTS (
        SELECT 1 FROM unnest(coalesce(p.proconfig, ARRAY[]::text[])) AS setting
        WHERE setting LIKE 'search_path=%'
      )
  ) AS pinned_search_path_functions
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public';
