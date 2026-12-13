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
  IF v_policy IS NULL OR position('sole_market_can_submit_product' in v_policy)=0 THEN
    RAISE EXCEPTION 'Product update policy does not enforce seller eligibility.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='products' AND policyname='Sellers can delete own products' AND cmd='DELETE') THEN
    RAISE EXCEPTION 'Seller product deletion policy is missing.';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid='public.seller_verifications'::regclass AND tgname='validate_seller_verification_submission' AND NOT tgisinternal) THEN
    RAISE EXCEPTION 'Server-side seller verification validation trigger is missing.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname='Sellers delete unsubmitted verification documents') THEN
    RAISE EXCEPTION 'Verification document deletion is not locked after submission.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM storage.buckets WHERE id='seller-verification-docs' AND public=false) THEN
    RAISE EXCEPTION 'Seller verification document bucket must remain private.';
  END IF;

  SELECT with_check INTO v_policy FROM pg_policies
  WHERE schemaname='public' AND tablename='subscription_payments' AND policyname='Sellers and admins can insert subscription payments';
  IF v_policy IS NULL OR position('is_enabled' in v_policy)=0 THEN
    RAISE EXCEPTION 'Subscription payment inserts are not restricted to enabled subscriptions.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname='Authenticated users can view subscription QR codes' AND qual LIKE '%subsciption-qr.%') THEN
    RAISE EXCEPTION 'Subscription QR bucket access policy does not match the existing production bucket.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM storage.buckets WHERE id='subscription-receipts' AND public=false) THEN
    RAISE EXCEPTION 'Subscription receipts bucket must remain private.';
  END IF;

  SELECT with_check INTO v_policy FROM pg_policies
  WHERE schemaname='public' AND tablename='profiles' AND policyname='Users can insert their own profile';
  IF v_policy IS NULL OR position('role' in v_policy)=0 OR position('seller' in v_policy)=0 THEN
    RAISE EXCEPTION 'Profile insert policy does not restrict client-created profiles to seller role.';
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname='public' AND p.prosecdef
      AND has_function_privilege('anon',p.oid,'EXECUTE')
      AND NOT (
        (p.proname = 'public_seller_avatars' AND pg_get_function_identity_arguments(p.oid) = 'p_seller_ids uuid[]')
        OR (p.proname = 'get_shared_seller_store' AND pg_get_function_identity_arguments(p.oid) = 'p_token text')
      )
  ) THEN
    RAISE EXCEPTION 'An unexpected SECURITY DEFINER function is executable by anon.';
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='public' AND c.relkind IN ('r','p') AND NOT c.relrowsecurity
  ) THEN
    RAISE EXCEPTION 'A table in the exposed public schema has RLS disabled.';
  END IF;
END;
$checks$;
