-- Enforce per-assignee access across records, documents, history, and correction requests.
DROP POLICY IF EXISTS "Verification admins can review seller verification" ON public.seller_verifications;
CREATE POLICY "Assigned verification admins can review seller verification"
ON public.seller_verifications FOR UPDATE TO authenticated
USING (
  private.has_admin_permission('verifications.review')
  AND (assigned_to=auth.uid() OR EXISTS (
    SELECT 1 FROM private.admin_role_assignments a
    WHERE a.user_id=auth.uid() AND a.role='owner' AND a.status='active'
  ))
)
WITH CHECK (
  private.has_admin_permission('verifications.review')
  AND (assigned_to=auth.uid() OR EXISTS (
    SELECT 1 FROM private.admin_role_assignments a
    WHERE a.user_id=auth.uid() AND a.role='owner' AND a.status='active'
  ))
);

DROP POLICY IF EXISTS "Sellers and verification admins can view edit requests" ON public.seller_verification_edit_requests;
CREATE POLICY "Sellers and assigned verification admins can view edit requests"
ON public.seller_verification_edit_requests FOR SELECT TO authenticated
USING (
  seller_id=auth.uid()
  OR EXISTS (
    SELECT 1 FROM public.seller_verifications v
    WHERE v.id=verification_id AND (
      v.assigned_to=auth.uid()
      OR EXISTS (SELECT 1 FROM private.admin_role_assignments a WHERE a.user_id=auth.uid() AND a.role='owner' AND a.status='active')
    )
  )
);

DROP POLICY IF EXISTS "Verification admins can update edit requests" ON public.seller_verification_edit_requests;
CREATE POLICY "Assigned verification admins can update edit requests"
ON public.seller_verification_edit_requests FOR UPDATE TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.seller_verifications v
    WHERE v.id=verification_id AND (
      v.assigned_to=auth.uid()
      OR EXISTS (SELECT 1 FROM private.admin_role_assignments a WHERE a.user_id=auth.uid() AND a.role='owner' AND a.status='active')
    )
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.seller_verifications v
    WHERE v.id=verification_id AND (
      v.assigned_to=auth.uid()
      OR EXISTS (SELECT 1 FROM private.admin_role_assignments a WHERE a.user_id=auth.uid() AND a.role='owner' AND a.status='active')
    )
  )
);

DROP POLICY IF EXISTS "Verification admins can delete verification edit requests" ON public.seller_verification_edit_requests;
CREATE POLICY "Assigned verification admins can delete edit requests"
ON public.seller_verification_edit_requests FOR DELETE TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.seller_verifications v
    WHERE v.id=verification_id AND (
      v.assigned_to=auth.uid()
      OR EXISTS (SELECT 1 FROM private.admin_role_assignments a WHERE a.user_id=auth.uid() AND a.role='owner' AND a.status='active')
    )
  )
);

DROP POLICY IF EXISTS "Verification admins view seller verification documents" ON storage.objects;
CREATE POLICY "Assigned verification admins view seller verification documents"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id='seller-verification-docs'
  AND private.has_admin_permission('verifications.review')
  AND (
    EXISTS (
      SELECT 1 FROM public.seller_verifications v
      WHERE v.seller_id::text=split_part(storage.objects.name,'/',1)
        AND v.assigned_to=auth.uid()
    )
    OR EXISTS (
      SELECT 1 FROM private.admin_role_assignments a
      WHERE a.user_id=auth.uid() AND a.role='owner' AND a.status='active'
    )
  )
);

DROP POLICY IF EXISTS "Admins delete seller verification documents" ON storage.objects;
DROP POLICY IF EXISTS "Verification admins delete seller verification documents" ON storage.objects;
CREATE POLICY "Assigned verification admins delete seller verification documents"
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id='seller-verification-docs'
  AND private.has_admin_permission('verifications.review')
  AND (
    EXISTS (
      SELECT 1 FROM public.seller_verifications v
      WHERE v.seller_id::text=split_part(storage.objects.name,'/',1)
        AND v.assigned_to=auth.uid()
    )
    OR EXISTS (
      SELECT 1 FROM private.admin_role_assignments a
      WHERE a.user_id=auth.uid() AND a.role='owner' AND a.status='active'
    )
  )
);

CREATE OR REPLACE FUNCTION public.admin_list_seller_verification_history(p_verification_id uuid)
RETURNS TABLE (
 id bigint, application_version integer, action text, previous_status text,
 new_status text, reason text, admin_note text, actor_id uuid, actor_name text,
 created_at timestamptz, assigned_to uuid
)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
 IF auth.uid() IS NULL OR NOT private.has_admin_permission('verifications.review') THEN
   RAISE EXCEPTION 'Not authorized';
 END IF;
 IF NOT EXISTS (
   SELECT 1 FROM public.seller_verifications v
   WHERE v.id=p_verification_id AND (
     v.assigned_to=auth.uid()
     OR EXISTS (SELECT 1 FROM private.admin_role_assignments a WHERE a.user_id=auth.uid() AND a.role='owner' AND a.status='active')
   )
 ) THEN RAISE EXCEPTION 'This application is not assigned to your verification queue'; END IF;

 RETURN QUERY
 SELECT h.id,h.application_version,h.action,h.previous_status,h.new_status,
   h.reason,h.admin_note,h.actor_id,coalesce(p.display_name,u.email,'Former admin'),
   h.created_at,h.assigned_to
 FROM private.seller_verification_review_history h
 LEFT JOIN public.profiles p ON p.id=h.actor_id
 LEFT JOIN auth.users u ON u.id=h.actor_id
 WHERE h.verification_id=p_verification_id
 ORDER BY h.created_at DESC,h.id DESC;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_list_seller_verification_history(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_seller_verification_history(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_claim_seller_verification(p_verification_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE v_seller_id uuid;
BEGIN
 IF auth.uid() IS NULL OR NOT private.has_admin_permission('verifications.review') THEN
   RAISE EXCEPTION 'Not authorized';
 END IF;
 UPDATE public.seller_verifications
 SET claimed_by=auth.uid(),claim_expires_at=now()+interval '10 minutes',updated_at=now()
 WHERE id=p_verification_id AND status='pending'
   AND (assigned_to=auth.uid() OR EXISTS (
     SELECT 1 FROM private.admin_role_assignments a
     WHERE a.user_id=auth.uid() AND a.role='owner' AND a.status='active'
   ))
   AND (claimed_by IS NULL OR claim_expires_at<now() OR claimed_by=auth.uid())
 RETURNING seller_id INTO v_seller_id;
 IF v_seller_id IS NULL THEN RAISE EXCEPTION 'This application is not assigned to you or is claimed by another admin'; END IF;
 INSERT INTO private.seller_verification_review_history(verification_id,seller_id,action,actor_id)
 VALUES(p_verification_id,v_seller_id,'claimed',auth.uid());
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
 SET claimed_by=NULL,claim_expires_at=NULL,updated_at=now()
 WHERE id=p_verification_id AND claimed_by=auth.uid()
   AND (assigned_to=auth.uid() OR EXISTS (
     SELECT 1 FROM private.admin_role_assignments a
     WHERE a.user_id=auth.uid() AND a.role='owner' AND a.status='active'
   ))
 RETURNING seller_id INTO v_seller_id;
 IF v_seller_id IS NOT NULL THEN
   INSERT INTO private.seller_verification_review_history(verification_id,seller_id,action,actor_id)
   VALUES(p_verification_id,v_seller_id,'claim_released',auth.uid());
 END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_release_seller_verification(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_release_seller_verification(uuid) TO authenticated;
