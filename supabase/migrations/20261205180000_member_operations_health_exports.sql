-- SOLE MARKET PH: member restrictions, operational health, and safe export RPCs.
-- Suspensions do not disable Supabase Auth or prevent login.

CREATE TABLE IF NOT EXISTS private.member_restrictions (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'suspended' CHECK (status IN ('suspended')),
  reason text NOT NULL CHECK (char_length(reason) BETWEEN 8 AND 500),
  restricted_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  restricted_at timestamptz NOT NULL DEFAULT now(),
  restored_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  restored_at timestamptz
);

ALTER TABLE private.member_restrictions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.member_restrictions FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION private.is_member_restricted(p_user_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM private.member_restrictions r
    WHERE r.user_id = p_user_id AND r.restored_at IS NULL
  );
$$;
REVOKE ALL ON FUNCTION private.is_member_restricted(uuid) FROM PUBLIC, anon, authenticated;

-- Preserve existing seller verification and subscription rules, adding only suspension.
CREATE OR REPLACE FUNCTION private.sole_market_can_submit_product(p_seller_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = 'public'
AS $$
  SELECT
    p_seller_id = (SELECT auth.uid())
    AND NOT private.is_member_restricted(p_seller_id)
    AND EXISTS (
      SELECT 1 FROM public.seller_verifications v
      WHERE v.seller_id = p_seller_id
        AND v.id_document_path IS NOT NULL
        AND (v.seller_type <> 'business' OR v.business_document_path IS NOT NULL)
        AND v.status IN ('pending', 'verified')
        AND coalesce(v.automatic_check_status, 'needs_review') <> 'failed'
    )
    AND (
      EXISTS (SELECT 1 FROM public.subscription_settings s WHERE s.id = 1 AND s.is_enabled = false)
      OR (
        EXISTS (
          SELECT 1 FROM public.seller_verifications v
          WHERE v.seller_id = p_seller_id AND v.status = 'verified'
            AND v.id_document_path IS NOT NULL
            AND (v.seller_type <> 'business' OR v.business_document_path IS NOT NULL)
            AND coalesce(v.automatic_check_status, 'needs_review') <> 'failed'
        )
        AND EXISTS (
          SELECT 1 FROM public.seller_subscriptions ss
          WHERE ss.seller_id = p_seller_id AND ss.status = 'active' AND ss.expires_at > now()
        )
      )
    );
$;

-- A restricted member cannot attach new images to marketplace listings.
DROP POLICY IF EXISTS "Sellers can add images to own products" ON public.product_images;
CREATE POLICY "Active sellers can add images to own products"
ON public.product_images FOR INSERT TO authenticated
WITH CHECK (
  seller_id = (SELECT auth.uid())
  AND NOT private.is_member_restricted((SELECT auth.uid()))
  AND EXISTS (
    SELECT 1 FROM public.products p
    WHERE p.id = product_images.product_id AND p.seller_id = (SELECT auth.uid())
  )
);

CREATE OR REPLACE FUNCTION public.admin_list_members(p_search text DEFAULT NULL, p_limit integer DEFAULT 100)
RETURNS TABLE (
  user_id uuid, display_name text, role text, created_at timestamptz,
  is_suspended boolean, restriction_reason text, restricted_at timestamptz
)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT private.has_admin_permission('members.manage') THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  RETURN QUERY
  SELECT p.id, p.display_name, p.role, p.created_at,
         (r.user_id IS NOT NULL AND r.restored_at IS NULL),
         CASE WHEN r.restored_at IS NULL THEN r.reason ELSE NULL END,
         CASE WHEN r.restored_at IS NULL THEN r.restricted_at ELSE NULL END
  FROM public.profiles p
  LEFT JOIN private.member_restrictions r ON r.user_id = p.id
  WHERE p_search IS NULL OR p_search = ''
     OR coalesce(p.display_name,'') ILIKE '%' || left(p_search,80) || '%'
     OR p.id::text = p_search
  ORDER BY p.created_at DESC
  LIMIT greatest(1, least(coalesce(p_limit,100),200));
END;
$$;
REVOKE ALL ON FUNCTION public.admin_list_members(text,integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_members(text,integer) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_suspend_member(p_user_id uuid, p_reason text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT private.has_admin_permission('members.manage') THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  IF p_user_id IS NULL OR p_user_id = auth.uid() THEN
    RAISE EXCEPTION 'Invalid member selection';
  END IF;
  IF p_reason IS NULL OR char_length(btrim(p_reason)) < 8 OR char_length(p_reason) > 500 THEN
    RAISE EXCEPTION 'A reason between 8 and 500 characters is required';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = p_user_id) THEN
    RAISE EXCEPTION 'Member not found';
  END IF;
  INSERT INTO private.member_restrictions(user_id, reason, restricted_by, restricted_at, restored_by, restored_at)
  VALUES (p_user_id, btrim(p_reason), auth.uid(), now(), NULL, NULL)
  ON CONFLICT (user_id) DO UPDATE SET
    reason = EXCLUDED.reason, restricted_by = auth.uid(),
    restricted_at = now(), restored_by = NULL, restored_at = NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_suspend_member(uuid,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_suspend_member(uuid,text) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_restore_member(p_user_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT private.has_admin_permission('members.manage') THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  UPDATE private.member_restrictions
  SET restored_by = auth.uid(), restored_at = now()
  WHERE user_id = p_user_id AND restored_at IS NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_restore_member(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_restore_member(uuid) TO authenticated;

-- Metadata-only operational snapshot. No secrets, payment proofs, or message bodies.
CREATE OR REPLACE FUNCTION public.admin_system_health_snapshot()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE v jsonb;
BEGIN
  IF auth.uid() IS NULL OR NOT private.has_admin_permission('dashboard.view') THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  SELECT jsonb_build_object(
    'database','connected',
    'profiles', (SELECT count(*) FROM public.profiles),
    'products', (SELECT count(*) FROM public.products),
    'pending_products', (SELECT count(*) FROM public.products WHERE status='pending'),
    'pending_verifications', (SELECT count(*) FROM public.seller_verifications WHERE status='pending'),
    'open_reports', (SELECT count(*) FROM public.marketplace_reports WHERE status NOT IN ('resolved','dismissed')),
    'open_support', (SELECT count(*) FROM public.support_requests WHERE status NOT IN ('resolved','closed')),
    'open_deletion_requests', (SELECT count(*) FROM public.account_deletion_requests WHERE status='pending'),
    'storage_buckets', (SELECT count(*) FROM storage.buckets),
    'checked_at', now()
  ) INTO v;
  RETURN v;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_system_health_snapshot() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_system_health_snapshot() TO authenticated;

-- CSV-safe allowlisted export rows; excludes IDs, emails, proof URLs, documents, notes and message content.
CREATE OR REPLACE FUNCTION public.admin_export_summary(p_kind text)
RETURNS TABLE (metric text, value text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT private.has_admin_permission('dashboard.view') THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  IF p_kind = 'members' THEN
    RETURN QUERY SELECT 'total_members', count(*)::text FROM public.profiles
      UNION ALL SELECT 'total_sellers', count(*)::text FROM public.profiles WHERE role='seller'
      UNION ALL SELECT 'suspended_members', count(*)::text FROM private.member_restrictions WHERE restored_at IS NULL;
  ELSIF p_kind = 'marketplace' THEN
    RETURN QUERY SELECT 'total_listings', count(*)::text FROM public.products
      UNION ALL SELECT 'approved_listings', count(*)::text FROM public.products WHERE status='approved'
      UNION ALL SELECT 'pending_listings', count(*)::text FROM public.products WHERE status='pending'
      UNION ALL SELECT 'rejected_listings', count(*)::text FROM public.products WHERE status='rejected';
  ELSIF p_kind = 'payments' THEN
    RETURN QUERY SELECT 'payment_records', count(*)::text FROM public.subscription_payments
      UNION ALL SELECT 'pending_payments', count(*)::text FROM public.subscription_payments WHERE status='pending'
      UNION ALL SELECT 'approved_payments', count(*)::text FROM public.subscription_payments WHERE status='approved'
      UNION ALL SELECT 'rejected_payments', count(*)::text FROM public.subscription_payments WHERE status='rejected';
  ELSE
    RAISE EXCEPTION 'Unsupported export type';
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_export_summary(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_export_summary(text) TO authenticated;

-- Keep restriction actions in the existing metadata-only audit trail.
DROP TRIGGER IF EXISTS capture_admin_activity ON private.member_restrictions;
CREATE TRIGGER capture_admin_activity
AFTER INSERT OR UPDATE OR DELETE ON private.member_restrictions
FOR EACH ROW EXECUTE FUNCTION private.capture_admin_activity();

COMMENT ON TABLE private.member_restrictions IS
  'Admin-managed marketplace restrictions. Does not disable or ban the Supabase Auth account; active restrictions block listing submission through the existing database policy helper.';
