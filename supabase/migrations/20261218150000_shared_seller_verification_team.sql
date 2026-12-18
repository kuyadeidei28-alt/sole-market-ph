-- Shared Seller Verification team workflow for SOLE MARKET PH.
-- Adds a dedicated least-privilege role, claim leases, and immutable application history.

ALTER TABLE private.admin_role_assignments
  DROP CONSTRAINT IF EXISTS admin_role_assignments_role_check;
ALTER TABLE private.admin_role_assignments
  ADD CONSTRAINT admin_role_assignments_role_check
  CHECK (role IN ('owner','moderator','support','verification'));

ALTER TABLE private.admin_role_permissions
  DROP CONSTRAINT IF EXISTS admin_role_permissions_role_check;
ALTER TABLE private.admin_role_permissions
  ADD CONSTRAINT admin_role_permissions_role_check
  CHECK (role IN ('owner','moderator','support','verification'));

INSERT INTO private.admin_role_permissions(role, permission, description) VALUES
 ('verification','dashboard.view','Open the admin workspace'),
 ('verification','verifications.review','Review, approve, reject and re-review seller verification applications')
ON CONFLICT (role, permission) DO UPDATE SET description = EXCLUDED.description;

ALTER TABLE public.seller_verifications
  ADD COLUMN IF NOT EXISTS claimed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS claim_expires_at timestamptz;

CREATE TABLE IF NOT EXISTS private.seller_verification_review_history (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  verification_id uuid NOT NULL,
  seller_id uuid NOT NULL,
  application_version integer NOT NULL DEFAULT 1,
  action text NOT NULL CHECK (action IN ('submitted','reapplied','claimed','claim_released','approved','rejected','admin_note')),
  previous_status text,
  new_status text,
  reason text,
  admin_note text,
  actor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS seller_verification_history_verification_idx
  ON private.seller_verification_review_history(verification_id, created_at DESC);
CREATE INDEX IF NOT EXISTS seller_verification_history_seller_idx
  ON private.seller_verification_review_history(seller_id, created_at DESC);
REVOKE ALL ON TABLE private.seller_verification_review_history FROM PUBLIC, anon, authenticated;
REVOKE ALL ON SEQUENCE private.seller_verification_review_history_id_seq FROM PUBLIC, anon, authenticated;

-- Backfill an initial submission event for existing applications.
INSERT INTO private.seller_verification_review_history
  (verification_id, seller_id, application_version, action, new_status, actor_id, created_at)
SELECT v.id, v.seller_id, 1, 'submitted', v.status, v.seller_id, v.created_at
FROM public.seller_verifications v
WHERE NOT EXISTS (
  SELECT 1 FROM private.seller_verification_review_history h
  WHERE h.verification_id = v.id
);

CREATE OR REPLACE FUNCTION private.capture_seller_verification_reapplication()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  next_version integer;
BEGIN
  IF OLD.status = 'rejected' AND NEW.status = 'pending' THEN
    SELECT coalesce(max(h.application_version), 1) + 1
      INTO next_version
      FROM private.seller_verification_review_history h
      WHERE h.verification_id = OLD.id;
    INSERT INTO private.seller_verification_review_history
      (verification_id, seller_id, application_version, action, previous_status, new_status, reason, actor_id)
    VALUES
      (OLD.id, OLD.seller_id, next_version, 'reapplied', OLD.status, NEW.status,
       OLD.rejection_reason, auth.uid());
    NEW.claimed_by := NULL;
    NEW.claim_expires_at := NULL;
    NEW.reviewed_at := NULL;
    NEW.reviewed_by := NULL;
    NEW.rejection_reason := NULL;
  END IF;
  RETURN NEW;
END;
$$;
CREATE OR REPLACE FUNCTION private.capture_seller_verification_submission()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $
BEGIN
  INSERT INTO private.seller_verification_review_history
    (verification_id,seller_id,application_version,action,new_status,actor_id,created_at)
  VALUES (NEW.id,NEW.seller_id,1,'submitted',NEW.status,NEW.seller_id,NEW.created_at);
  RETURN NEW;
END;
$;
DROP TRIGGER IF EXISTS seller_verification_submission_history ON public.seller_verifications;
CREATE TRIGGER seller_verification_submission_history
AFTER INSERT ON public.seller_verifications
FOR EACH ROW EXECUTE FUNCTION private.capture_seller_verification_submission();
REVOKE ALL ON FUNCTION private.capture_seller_verification_submission() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS seller_verification_reapplication_history ON public.seller_verifications;
CREATE TRIGGER seller_verification_reapplication_history
BEFORE UPDATE OF status ON public.seller_verifications
FOR EACH ROW EXECUTE FUNCTION private.capture_seller_verification_reapplication();
REVOKE ALL ON FUNCTION private.capture_seller_verification_reapplication() FROM PUBLIC, anon, authenticated;

-- Admin identity check now recognizes active, MFA-protected role assignments.
CREATE OR REPLACE FUNCTION public.is_sole_market_admin_identity()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT auth.uid() IS NOT NULL
    AND coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
    AND EXISTS (
      SELECT 1 FROM private.admin_role_assignments a
      WHERE a.user_id = auth.uid() AND a.status = 'active'
    );
$$;
REVOKE ALL ON FUNCTION public.is_sole_market_admin_identity() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_sole_market_admin_identity() TO authenticated;

-- Owner can assign a registered account to the verification-only team.
CREATE OR REPLACE FUNCTION public.admin_get_current_role()
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $
  SELECT a.role FROM private.admin_role_assignments a
  WHERE a.user_id = auth.uid() AND a.status = 'active'
    AND coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
  LIMIT 1;
$;
REVOKE ALL ON FUNCTION public.admin_get_current_role() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_get_current_role() TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_assign_verification_admin(p_email text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE v_user_id uuid;
BEGIN
  IF NOT private.has_admin_permission('roles.manage') THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  SELECT u.id INTO v_user_id FROM auth.users u
  WHERE lower(u.email) = lower(trim(p_email)) AND u.email_confirmed_at IS NOT NULL
  LIMIT 1;
  IF v_user_id IS NULL THEN RAISE EXCEPTION 'No registered account found for that email'; END IF;
  IF EXISTS (SELECT 1 FROM private.admin_role_assignments a WHERE a.user_id = v_user_id AND a.role = 'owner' AND a.status = 'active') THEN
    RAISE EXCEPTION 'This account is already the Owner';
  END IF;
  INSERT INTO private.admin_role_assignments(user_id, role, status, assigned_by)
  VALUES (v_user_id, 'verification', 'active', auth.uid())
  ON CONFLICT (user_id) DO UPDATE
    SET role = 'verification', status = 'active', assigned_by = auth.uid(), updated_at = now();
  RETURN v_user_id;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_assign_verification_admin(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_assign_verification_admin(text) TO authenticated;

-- Rebuild the private list RPC with claim and reviewer metadata.
DROP FUNCTION IF EXISTS public.admin_list_seller_verifications();
DROP FUNCTION IF EXISTS private.admin_list_seller_verifications();
CREATE FUNCTION private.admin_list_seller_verifications()
RETURNS TABLE (
 id uuid, seller_id uuid, seller_type text, legal_name text, phone text,
 email text, address text, facebook_url text, business_name text,
 registration_type text, id_document_path text, business_document_path text,
 status text, rejection_reason text, created_at timestamptz,
 automatic_check_status text, automatic_check_notes text,
 reviewed_by uuid, reviewed_at timestamptz, claimed_by uuid, claim_expires_at timestamptz
)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
 IF auth.uid() IS NULL OR NOT private.has_admin_permission('verifications.review') THEN
   RAISE EXCEPTION 'Not authorized';
 END IF;
 RETURN QUERY
 SELECT v.id,v.seller_id,v.seller_type,v.legal_name,v.phone,v.email,v.address,
   v.facebook_url,v.business_name,v.registration_type,v.id_document_path,
   v.business_document_path,v.status,v.rejection_reason,v.created_at,
   v.automatic_check_status,v.automatic_check_notes,v.reviewed_by,v.reviewed_at,
   v.claimed_by,v.claim_expires_at
 FROM public.seller_verifications v
 ORDER BY CASE WHEN v.status='pending' THEN 0 WHEN v.status='rejected' THEN 1 ELSE 2 END,
          v.created_at DESC;
END;
$$;
REVOKE ALL ON FUNCTION private.admin_list_seller_verifications() FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.admin_list_seller_verifications()
RETURNS TABLE (
 id uuid, seller_id uuid, seller_type text, legal_name text, phone text,
 email text, address text, facebook_url text, business_name text,
 registration_type text, id_document_path text, business_document_path text,
 status text, rejection_reason text, created_at timestamptz,
 automatic_check_status text, automatic_check_notes text,
 reviewed_by uuid, reviewed_at timestamptz, claimed_by uuid, claim_expires_at timestamptz
)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$ BEGIN RETURN QUERY SELECT * FROM private.admin_list_seller_verifications(); END; $$;
REVOKE ALL ON FUNCTION public.admin_list_seller_verifications() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_seller_verifications() TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_claim_seller_verification(p_verification_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE v_seller_id uuid;
BEGIN
 IF auth.uid() IS NULL OR NOT private.has_admin_permission('verifications.review') THEN
   RAISE EXCEPTION 'Not authorized';
 END IF;
 UPDATE public.seller_verifications
 SET claimed_by = auth.uid(), claim_expires_at = now() + interval '10 minutes', updated_at = now()
 WHERE id = p_verification_id AND status = 'pending'
   AND (claimed_by IS NULL OR claim_expires_at < now() OR claimed_by = auth.uid())
 RETURNING seller_id INTO v_seller_id;
 IF v_seller_id IS NULL THEN RAISE EXCEPTION 'This application is currently being reviewed by another admin'; END IF;
 INSERT INTO private.seller_verification_review_history
   (verification_id,seller_id,action,actor_id)
 VALUES (p_verification_id,v_seller_id,'claimed',auth.uid());
END;
$$;
REVOKE ALL ON FUNCTION public.admin_claim_seller_verification(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_claim_seller_verification(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_release_seller_verification(p_verification_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE v_seller_id uuid;
BEGIN
 IF auth.uid() IS NULL OR NOT private.has_admin_permission('verifications.review') THEN
   RAISE EXCEPTION 'Not authorized';
 END IF;
 UPDATE public.seller_verifications
 SET claimed_by = NULL, claim_expires_at = NULL, updated_at = now()
 WHERE id = p_verification_id AND claimed_by = auth.uid()
 RETURNING seller_id INTO v_seller_id;
 IF v_seller_id IS NOT NULL THEN
   INSERT INTO private.seller_verification_review_history
     (verification_id,seller_id,action,actor_id)
   VALUES (p_verification_id,v_seller_id,'claim_released',auth.uid());
 END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_release_seller_verification(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_release_seller_verification(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_review_seller_verification(
 p_verification_id uuid, p_approve boolean, p_reason text DEFAULT NULL
)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE v_seller_id uuid; v_old_status text; v_version integer;
BEGIN
 IF auth.uid() IS NULL OR NOT private.has_admin_permission('verifications.review') THEN
   RAISE EXCEPTION 'Not authorized';
 END IF;
 IF NOT p_approve AND nullif(trim(p_reason),'') IS NULL THEN
   RAISE EXCEPTION 'A rejection reason is required';
 END IF;
 SELECT seller_id,status INTO v_seller_id,v_old_status
 FROM public.seller_verifications WHERE id = p_verification_id FOR UPDATE;
 IF v_seller_id IS NULL OR v_old_status <> 'pending' THEN
   RAISE EXCEPTION 'This application is no longer pending review';
 END IF;
 IF EXISTS (
   SELECT 1 FROM public.seller_verifications v
   WHERE v.id = p_verification_id AND v.claimed_by IS NOT NULL
     AND v.claim_expires_at > now() AND v.claimed_by <> auth.uid()
 ) THEN RAISE EXCEPTION 'This application is claimed by another admin'; END IF;
 SELECT coalesce(max(h.application_version),1) INTO v_version
 FROM private.seller_verification_review_history h WHERE h.verification_id = p_verification_id;
 INSERT INTO private.seller_verification_review_history
   (verification_id,seller_id,application_version,action,previous_status,new_status,reason,actor_id)
 VALUES
   (p_verification_id,v_seller_id,v_version,CASE WHEN p_approve THEN 'approved' ELSE 'rejected' END,
    v_old_status,CASE WHEN p_approve THEN 'verified' ELSE 'rejected' END,
    CASE WHEN p_approve THEN NULL ELSE trim(p_reason) END,auth.uid());
 UPDATE public.seller_verifications
 SET status = CASE WHEN p_approve THEN 'verified' ELSE 'rejected' END,
     rejection_reason = CASE WHEN p_approve THEN NULL ELSE trim(p_reason) END,
     reviewed_at = now(), reviewed_by = auth.uid(),
     claimed_by = NULL, claim_expires_at = NULL, updated_at = now()
 WHERE id = p_verification_id AND status = 'pending';
 IF NOT FOUND THEN RAISE EXCEPTION 'Application status changed; refresh and try again'; END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_review_seller_verification(uuid,boolean,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_review_seller_verification(uuid,boolean,text) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_list_seller_verification_history(p_verification_id uuid)
RETURNS TABLE (
 id bigint, application_version integer, action text, previous_status text,
 new_status text, reason text, admin_note text, actor_id uuid, actor_name text,
 created_at timestamptz
)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
 IF auth.uid() IS NULL OR NOT private.has_admin_permission('verifications.review') THEN
   RAISE EXCEPTION 'Not authorized';
 END IF;
 RETURN QUERY
 SELECT h.id,h.application_version,h.action,h.previous_status,h.new_status,
   h.reason,h.admin_note,h.actor_id,coalesce(p.display_name,u.email,'Former admin'),
   h.created_at
 FROM private.seller_verification_review_history h
 LEFT JOIN public.profiles p ON p.id = h.actor_id
 LEFT JOIN auth.users u ON u.id = h.actor_id
 WHERE h.verification_id = p_verification_id
 ORDER BY h.created_at DESC,h.id DESC;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_list_seller_verification_history(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_seller_verification_history(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_list_verification_team()
RETURNS TABLE (user_id uuid, display_name text, email text, status text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
 IF auth.uid() IS NULL OR NOT private.has_admin_permission('verifications.review') THEN
   RAISE EXCEPTION 'Not authorized';
 END IF;
 RETURN QUERY
 SELECT a.user_id, coalesce(p.display_name,u.email), u.email, a.status
 FROM private.admin_role_assignments a
 JOIN auth.users u ON u.id = a.user_id
 LEFT JOIN public.profiles p ON p.id = a.user_id
 WHERE a.role = 'verification'
 ORDER BY a.created_at;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_list_verification_team() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_verification_team() TO authenticated;

-- Grant the verification-only role only the document and correction-request access it needs.
DROP POLICY IF EXISTS "Admins can review seller verification" ON public.seller_verifications;
CREATE POLICY "Verification admins can review seller verification"
ON public.seller_verifications FOR UPDATE TO authenticated
USING (private.has_admin_permission('verifications.review'))
WITH CHECK (private.has_admin_permission('verifications.review'));

DROP POLICY IF EXISTS "Sellers and admins can view verification edit requests" ON public.seller_verification_edit_requests;
CREATE POLICY "Sellers and verification admins can view edit requests"
ON public.seller_verification_edit_requests FOR SELECT TO authenticated
USING (seller_id = auth.uid() OR private.has_admin_permission('verifications.review'));

DROP POLICY IF EXISTS "Admins can update verification edit requests" ON public.seller_verification_edit_requests;
CREATE POLICY "Verification admins can update edit requests"
ON public.seller_verification_edit_requests FOR UPDATE TO authenticated
USING (private.has_admin_permission('verifications.review'))
WITH CHECK (private.has_admin_permission('verifications.review'));

DROP POLICY IF EXISTS "Admins can delete verification edit requests" ON public.seller_verification_edit_requests;
CREATE POLICY "Verification admins can delete verification edit requests"
ON public.seller_verification_edit_requests FOR DELETE TO authenticated
USING (private.has_admin_permission('verifications.review'));

DROP POLICY IF EXISTS "Admins view seller verification documents" ON storage.objects;
CREATE POLICY "Verification admins view seller verification documents"
ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'seller-verification-docs' AND private.has_admin_permission('verifications.review'));

DROP POLICY IF EXISTS "Admins delete seller verification documents" ON storage.objects;
CREATE POLICY "Verification admins delete seller verification documents"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'seller-verification-docs' AND private.has_admin_permission('verifications.review'));

CREATE OR REPLACE FUNCTION public.admin_count_seller_verification_reapplications()
RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
 IF auth.uid() IS NULL OR NOT private.has_admin_permission('verifications.review') THEN
   RAISE EXCEPTION 'Not authorized';
 END IF;
 RETURN (SELECT count(*) FROM private.seller_verification_review_history WHERE action = 'reapplied');
END;
$$;
REVOKE ALL ON FUNCTION public.admin_count_seller_verification_reapplications() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_count_seller_verification_reapplications() TO authenticated;
