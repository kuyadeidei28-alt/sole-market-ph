-- Sellers may only insert products in the status assigned by the BEFORE INSERT trigger.
-- During temporary free-posting mode the trigger assigns approved; otherwise it assigns pending.
DROP POLICY IF EXISTS "Sellers can submit products under current mode" ON public.products;
CREATE POLICY "Sellers can submit products under current mode"
ON public.products
FOR INSERT
TO authenticated
WITH CHECK (
  seller_id = (SELECT auth.uid())
  AND public.sole_market_can_submit_product(seller_id)
  AND status = CASE
    WHEN EXISTS (
      SELECT 1 FROM public.subscription_settings
      WHERE id = 1 AND is_enabled = false
    ) THEN 'approved'
    ELSE 'pending'
  END
);

-- The My Products screen exposes a delete action, so allow owners to delete only their own listings.
DROP POLICY IF EXISTS "Sellers can delete own products" ON public.products;
CREATE POLICY "Sellers can delete own products"
ON public.products
FOR DELETE
TO authenticated
USING (seller_id = (SELECT auth.uid()));

-- The production QR bucket has a legacy spelling. Keep the existing bucket and its objects,
-- but grant signed-URL reads to authenticated users and remove stale policies for non-existent IDs.
DROP POLICY IF EXISTS "Authenticated users can view subscription QR 11klh9n_0" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can view subscription QR codes" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can view subscription QR codes correct buck" ON storage.objects;
CREATE POLICY "Authenticated users can view subscription QR codes"
ON storage.objects
FOR SELECT
TO authenticated
USING (bucket_id = 'subsciption-qr.');
