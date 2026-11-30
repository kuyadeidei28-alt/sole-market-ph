-- Validate seller verification submissions in the database, not only in the browser.
CREATE OR REPLACE FUNCTION public.validate_seller_verification_submission()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_email text;
  v_id_duplicate boolean := false;
  v_business_duplicate boolean := false;
BEGIN
  -- Trusted service-role operations may import records; browser users must pass every check below.
  IF v_user_id IS NULL THEN
    RETURN NEW;
  END IF;

  IF NEW.seller_id IS DISTINCT FROM v_user_id THEN
    RAISE EXCEPTION 'You can submit verification only for your own account.';
  END IF;
  IF NEW.status <> 'pending' THEN
    RAISE EXCEPTION 'New seller verification must start as pending.';
  END IF;

  SELECT u.email INTO v_email FROM auth.users u WHERE u.id = v_user_id;
  IF v_email IS NULL OR lower(trim(NEW.email)) <> lower(v_email) THEN
    RAISE EXCEPTION 'Verification email must match your signed-in account.';
  END IF;

  IF length(trim(NEW.legal_name)) < 5 OR length(trim(NEW.legal_name)) > 160
     OR length(trim(NEW.phone)) < 7 OR length(trim(NEW.phone)) > 32
     OR length(trim(NEW.address)) < 8 OR length(trim(NEW.address)) > 300
     OR NEW.facebook_url IS NULL
     OR (left(lower(trim(NEW.facebook_url)), 8) <> 'https://' AND left(lower(trim(NEW.facebook_url)), 7) <> 'http://')
  THEN
    RAISE EXCEPTION 'Please provide complete and valid seller information.';
  END IF;

  IF NEW.id_document_path IS NULL
     OR split_part(NEW.id_document_path, '/', 1) <> v_user_id::text
     OR NOT EXISTS (
       SELECT 1 FROM storage.objects o
       WHERE o.bucket_id = 'seller-verification-docs'
         AND o.name = NEW.id_document_path
         AND o.metadata->>'mimetype' = ANY (ARRAY['image/jpeg','image/png','image/webp','application/pdf'])
     )
  THEN
    RAISE EXCEPTION 'A valid government ID file must be uploaded to your private verification folder.';
  END IF;

  IF NEW.id_document_hash IS NULL OR NEW.id_document_hash !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'The government ID fingerprint is invalid. Please reselect your document.';
  END IF;

  IF NEW.seller_type = 'business' THEN
    IF NEW.business_name IS NULL OR length(trim(NEW.business_name)) < 2
       OR NEW.registration_type IS NULL
       OR NEW.business_document_path IS NULL
       OR split_part(NEW.business_document_path, '/', 1) <> v_user_id::text
       OR NEW.business_document_hash IS NULL
       OR NEW.business_document_hash !~ '^[0-9a-f]{64}$'
       OR NOT EXISTS (
         SELECT 1 FROM storage.objects o
         WHERE o.bucket_id = 'seller-verification-docs'
           AND o.name = NEW.business_document_path
           AND o.metadata->>'mimetype' = ANY (ARRAY['image/jpeg','image/png','image/webp','application/pdf'])
       )
    THEN
      RAISE EXCEPTION 'A valid business registration document and business details are required.';
    END IF;
  ELSE
    IF NEW.business_document_path IS NOT NULL OR NEW.business_document_hash IS NOT NULL THEN
      RAISE EXCEPTION 'Personal seller verification must not include a business registration document.';
    END IF;
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.seller_verifications v
    WHERE v.seller_id <> v_user_id AND v.id_document_hash = NEW.id_document_hash
  ) INTO v_id_duplicate;

  IF NEW.seller_type = 'business' THEN
    SELECT EXISTS (
      SELECT 1 FROM public.seller_verifications v
      WHERE v.seller_id <> v_user_id AND v.business_document_hash = NEW.business_document_hash
    ) INTO v_business_duplicate;
  END IF;

  NEW.automatic_check_status := CASE
    WHEN v_id_duplicate OR v_business_duplicate THEN 'failed'
    ELSE 'passed'
  END;
  NEW.automatic_check_notes := CASE
    WHEN v_id_duplicate THEN 'The government ID fingerprint matches a document submitted by another account. Manual review is required and posting is locked.'
    WHEN v_business_duplicate THEN 'The business registration fingerprint matches a document submitted by another account. Manual review is required and posting is locked.'
    ELSE 'Basic server-side checks passed: account ownership, required uploaded files, allowed file types, required fields, and duplicate fingerprints. Document authenticity and identity have not been independently verified; administrator review is still required.'
  END;

  NEW.rejection_reason := NULL;
  NEW.reviewed_at := NULL;
  NEW.reviewed_by := NULL;
  NEW.updated_at := now();
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS validate_seller_verification_submission ON public.seller_verifications;
CREATE TRIGGER validate_seller_verification_submission
BEFORE INSERT ON public.seller_verifications
FOR EACH ROW EXECUTE FUNCTION public.validate_seller_verification_submission();
REVOKE ALL ON FUNCTION public.validate_seller_verification_submission() FROM PUBLIC, anon, authenticated;

DROP POLICY IF EXISTS "Sellers can submit own verification" ON public.seller_verifications;
CREATE POLICY "Sellers can submit own verification"
ON public.seller_verifications FOR INSERT TO authenticated
WITH CHECK (
  seller_id = (SELECT auth.uid())
  AND status = 'pending'
  AND id_document_path LIKE ((SELECT auth.uid())::text || '/%')
  AND (seller_type <> 'business' OR business_document_path LIKE ((SELECT auth.uid())::text || '/%'))
);

-- Prevent sellers from deleting or replacing documents after a verification record references them.
DROP POLICY IF EXISTS "Sellers delete own verification documents" ON storage.objects;
CREATE POLICY "Sellers delete unsubmitted verification documents"
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'seller-verification-docs'
  AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  AND NOT EXISTS (
    SELECT 1 FROM public.seller_verifications v
    WHERE v.seller_id = (SELECT auth.uid())
      AND (v.id_document_path = storage.objects.name OR v.business_document_path = storage.objects.name)
  )
);

DROP POLICY IF EXISTS "Sellers replace own verification documents" ON storage.objects;
CREATE POLICY "Sellers replace unsubmitted verification documents"
ON storage.objects FOR UPDATE TO authenticated
USING (
  bucket_id = 'seller-verification-docs'
  AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  AND NOT EXISTS (
    SELECT 1 FROM public.seller_verifications v
    WHERE v.seller_id = (SELECT auth.uid())
      AND (v.id_document_path = storage.objects.name OR v.business_document_path = storage.objects.name)
  )
)
WITH CHECK (
  bucket_id = 'seller-verification-docs'
  AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  AND NOT EXISTS (
    SELECT 1 FROM public.seller_verifications v
    WHERE v.seller_id = (SELECT auth.uid())
      AND (v.id_document_path = storage.objects.name OR v.business_document_path = storage.objects.name)
  )
);

-- A seller edit must pass the same document and subscription eligibility checks as a new listing.
DROP POLICY IF EXISTS "Sellers can edit own products for review" ON public.products;
CREATE POLICY "Sellers can edit own products for review"
ON public.products FOR UPDATE TO authenticated
USING (
  seller_id = (SELECT auth.uid())
  AND status = ANY (ARRAY['pending','approved','rejected'])
)
WITH CHECK (
  seller_id = (SELECT auth.uid())
  AND status = 'pending'
  AND public.sole_market_can_submit_product(seller_id)
);

-- Do not accept new subscription payments while the paid plan is disabled.
DROP POLICY IF EXISTS "Sellers can submit own pending subscription payments" ON public.subscription_payments;
CREATE POLICY "Sellers can submit own pending subscription payments"
ON public.subscription_payments FOR INSERT TO authenticated
WITH CHECK (
  seller_id = (SELECT auth.uid())
  AND status = 'pending'
  AND subscription_id IS NULL
  AND amount = (
    SELECT s.monthly_price FROM public.subscription_settings s
    WHERE s.id = 1 AND s.is_enabled = true
  )
  AND NULLIF(trim(reference_number), '') IS NOT NULL
  AND proof_url LIKE ((SELECT auth.uid())::text || '/%')
);

-- Browser-created profiles must never be able to grant themselves privileged roles or referral status.
DROP POLICY IF EXISTS "Users can insert their own profile" ON public.profiles;
CREATE POLICY "Users can insert their own profile"
ON public.profiles FOR INSERT TO authenticated
WITH CHECK (
  id = (SELECT auth.uid())
  AND role = 'seller'
  AND is_referral_partner = false
  AND referral_code IS NULL
  AND referred_by IS NULL
  AND commission_rate = 20
  AND referral_rate_reviewed_at IS NULL
);
