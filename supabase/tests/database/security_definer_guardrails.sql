-- Regression guardrails for the reviewed SECURITY DEFINER RPC surface.
-- Read-only: safe to run against production or a staging database.
-- Expected current state: 9 authenticated SECURITY DEFINER functions and one
-- intentionally public lookup (public_seller_avatars) returning only published seller contact/avatar fields.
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
      AND NOT (p.proname = 'public_seller_avatars'
               AND pg_get_function_identity_arguments(p.oid) = 'p_seller_ids uuid[]')
  ) THEN
    RAISE EXCEPTION 'An unexpected public SECURITY DEFINER function is executable by anon.';
  END IF;

  IF NOT has_function_privilege('anon', 'public.public_seller_avatars(uuid[])', 'EXECUTE') THEN
    RAISE EXCEPTION 'The published seller avatar/contact lookup must remain available to anon.';
  END IF;

  IF has_function_privilege('anon', 'public.get_shared_seller_store(text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'get_shared_seller_store must require an authenticated buyer.';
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

  IF v_anon_count <> 1 THEN
    RAISE EXCEPTION 'Expected exactly one explicitly public SECURITY DEFINER lookup, found %.', v_anon_count;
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
