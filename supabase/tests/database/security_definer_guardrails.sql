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
    JOIN pg_namespace n ON n.oid = p.p¶»§q«^