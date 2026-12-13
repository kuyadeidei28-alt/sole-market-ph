-- Read-only production guardrail checks for SOLE MARKET PH.
-- Run through the Supabase SQL Editor or MCP after applying migrations.
DO $checks$
DECLARE
  v_policy text;
BEGIN
  IF has_function_privilege('anon', 'public.register_push_subscription(text,text,text,text)'::regprocedure, 'EXECUTE') THEN
    RAISE EXCEPTION 'Anonymous users can still register push subscriptions.';
  END IF;
  IF NOT has_function_privilege('authenticated', 'public.register_push_subscription(text,text,text,text)'::regprocedure, 'EXECUTE') THEN
    RAISE EXCEPTION 'Authenticated users cannot register push subscriptions.';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='push_subscriptions' AND column_name='user_id'
  ) THEN
    RAISE EXCEPTION 'Push subscriptions are not associated with user accounts.';
  END IF;

  SELECT with_check INTO v_policy FROM pg_policies
  WHERE schemaname='public' AND tablename='products' AND policyname='Sellers can submit products under current mode';
  IF v_policy IS NULL OR position('sole_market_can_submit_product' in v_policy)=0 OR position('status' in v_policy)=0 THEN
    RAISE EXCEPTION 'Product insert policy does not enforce eligibility and trigger-assigned status.';
  END IF;
  SELECT with_check INTO v_policy FROM pg_policies
  WHERE schemaname='public' AND tablename='products' AND policyname='Sellers can edit own products for review';
  IF v_policy IS NULL OR position('sole_market_can_submit_p¶»§q«^