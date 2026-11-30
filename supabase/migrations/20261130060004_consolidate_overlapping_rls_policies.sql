-- Consolidate overlapping RLS policies while preserving seller and admin permissions.

-- Announcements: anon users can only read published rows; authenticated users can also read all as admins.
DROP POLICY IF EXISTS "Admins can read all announcements" ON public.announcements;
DROP POLICY IF EXISTS "Public can read published announcements" ON public.announcements;
CREATE POLICY "Public can read published announcements"
ON public.announcements FOR SELECT TO anon
USING (published = true);
CREATE POLICY "Authenticated users can read published announcements and admin records"
ON public.announcements FOR SELECT TO authenticated
USING (published = true OR public.is_sole_market_admin());

-- Seller subscriptions: combine owner/admin SELECT and keep all write actions admin-only.
DROP POLICY IF EXISTS "Sole admin can manage all subscriptions" ON public.seller_subscriptions;
DROP POLICY IF EXISTS "Users can view own subscriptions" ON public.seller_subscriptions;
CREATE POLICY "Sellers and admins can view subscriptions"
ON public.seller_subscriptions FOR SELECT TO authenticated
USING (seller_id = (SELECT auth.uid()) OR public.is_sole_market_admin());
CREATE POLICY "Admins can insert seller subscriptions"
ON public.seller_subscriptions FOR INSERT TO authenticated
WITH CHECK (public.is_sole_market_admin());
CREATE POLICY "Admins can update seller subscriptions"
ON public.seller_subscriptions FOR UPDATE TO authenticated
USING (public.is_sole_market_admin())
WITH CHECK (public.is_sole_market_admin());
CREATE POLICY "Admins can delete seller subscriptions"
ON public.seller_subscriptions FOR DELETE TO authenticated
USING (public.is_sole_market_admin());

-- Verification edit requests: one SELECT policy and one INSERT policy; all changes remain admin-only.
DROP POLICY IF EXISTS "Admins can manage verification edit requests" ON public.seller_verification_edit_requests;
DROP POLICY IF EXISTS "Sellers can request verification edits" ON public.seller_verification_edit_requests;
DROP POLICY IF EXISTS "Sellers can view own verification edit requests" ON public.seller_verification_edit_requests;
CREATE POLICY "Sellers and admins can view verification edit requests"
ON public.seller_verification_edit_requests FOR SELECT TO authenticated
USING (seller_id = (SELECT auth.uid()) OR public.is_sole_market_admin());
CREATE POLICY "Sellers and admins can insert verification edit requests"
ON public.seller_verification_edit_requests FOR INSERT TO authenticated
WITH CHECK (
  public.is_sole_market_admin()
  OR (
    seller_id = (SELECT auth.uid())
    AND status = 'pending'
    AND EXISTS (
      SELECT 1 FROM public.seller_verifications v
      WHERE v.id = seller_verification_edit_requests.verification_id
        AND v.seller_id = (SELECT auth.uid())
    )
  )
);
CREATE POLICY "Admins can update verification edit requests"
ON public.seller_verification_edit_requests FOR UPDATE TO authenticated
USING (public.is_sole_market_admin())
WITH CHECK (public.is_sole_market_admin());
CREATE POLICY "Admins can delete verification edit requests"
ON public.seller_verification_edit_requests FOR DELETE TO authenticated
USING (public.is_sole_market_admin());

-- Subscription payments: combine seller/admin SELECT and INSERT, keep UPDATE/DELETE admin-only.
DROP POLICY IF EXISTS "Sole admin can manage all payments" ON public.subscription_payments;
DROP POLICY IF EXISTS "Sellers can submit own pending subscription payments" ON public.subscription_payments;
DROP POLICY IF EXISTS "Users can view own payments" ON public.subscription_payments;
CREATE POLICY "Sellers and admins can view subscription payments"
ON public.subscription_payments FOR SELECT TO authenticated
USING (seller_id = (SELECT auth.uid()) OR public.is_sole_market_admin());
CREATE POLICY "Sellers and admins can insert subscription payments"
ON public.subscription_payments FOR INSERT TO authenticated
WITH CHECK (
  public.is_sole_market_admin()
  OR (
    seller_id = (SELECT auth.uid())
    AND status = 'pending'
    AND subscription_id IS NULL
    AND amount = (
      SELECT s.monthly_price FROM public.subscription_settings s
      WHERE s.id = 1 AND s.is_enabled = true
    )
    AND NULLIF(trim(reference_number), '') IS NOT NULL
    AND proof_url LIKE ((SELECT auth.uid())::text || '/%')
  )
);
CREATE POLICY "Admins can update subscription payments"
ON public.subscription_payments FOR UPDATE TO authenticated
USING (public.is_sole_market_admin())
WITH CHECK (public.is_sole_market_admin());
CREATE POLICY "Admins can delete subscription payments"
ON public.subscription_payments FOR DELETE TO authenticated
USING (public.is_sole_market_admin());

-- Subscription settings are readable by authenticated users; only admins may write.
DROP POLICY IF EXISTS "Sole admin can manage subscription settings" ON public.subscription_settings;
DROP POLICY IF EXISTS "Authenticated users can view subscription settings" ON public.subscription_settings;
CREATE POLICY "Authenticated users can view subscription settings"
ON public.subscription_settings FOR SELECT TO authenticated
USING (true);
CREATE POLICY "Admins can insert subscription settings"
ON public.subscription_settings FOR INSERT TO authenticated
WITH CHECK (public.is_sole_market_admin());
CREATE POLICY "Admins can update subscription settings"
ON public.subscription_settings FOR UPDATE TO authenticated
USING (public.is_sole_market_admin())
WITH CHECK (public.is_sole_market_admin());
CREATE POLICY "Admins can delete subscription settings"
ON public.subscription_settings FOR DELETE TO authenticated
USING (public.is_sole_market_admin());
