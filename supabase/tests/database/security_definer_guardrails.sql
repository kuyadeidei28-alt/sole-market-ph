-- Regression guardrails for the reviewed SECURITY DEFINER RPC surface.
-- Read-only: safe to run against production or a staging database.
-- Expected current state: 29 authenticated SECURITY DEFINER functions, zero anon-executable.
DO $checks$
DECLARE
  v_count integer;
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.prosecdef
      AND has_function_privilege('anon', p.oid, 'EXECUTE')
  ) THEN
    RAISE EXCEPTION 'A public SECURITY DEFINER function is executable by anon.';
  END IF;

  IF has_function_privilege('anon', 'public.public_seller_directory()', 'EXECUTE') THEN
    RAISE EXCEPTION 'public_seller_directory must remain unavailable to anon.';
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

  IF v_count <> 29 THEN
    RAISE EXCEPTION 'Reviewed SECURITY DEFINER RPC count changed: expected 29, found %.', v_count;
  END IF;

  IF coalesce((SELECT is_enabled FROM public.subscription_settings WHERE id = 1), true) THEN
    RAISE EXCEPTION 'Seller subscriptions must remain OFF during this security work.';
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
