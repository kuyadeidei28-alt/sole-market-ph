-- Limit verification admins to their own automatically assigned queue; Owner retains global visibility.
CREATE OR REPLACE FUNCTION private.admin_list_seller_verifications()
RETURNS TABLE (
 id uuid, seller_id uuid, seller_type text, legal_name text, phone text,
 email text, address text, facebook_url text, business_name text,
 registration_type text, id_document_path text, business_document_path text,
 status text, rejection_reason text, created_at timestamptz,
 automatic_check_status text, automatic_check_notes text,
 reviewed_by uuid, reviewed_at timestamptz, claimed_by uuid, claim_expires_at timestamptz,
 assigned_to uuid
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
   v.claimed_by,v.claim_expires_at,v.assigned_to
 FROM public.seller_verifications v
 WHERE v.assigned_to = auth.uid()
    OR EXISTS (
      SELECT 1 FROM private.admin_role_assignments a
      WHERE a.user_id=auth.uid() AND a.role='owner' AND a.status='active'
    )
 ORDER BY CASE WHEN v.status='pending' THEN 0 WHEN v.status='rejected' THEN 1 ELSE 2 END,
          v.created_at DESC;
END;
$$;
REVOKE ALL ON FUNCTION private.admin_list_seller_verifications() FROM PUBLIC, anon, authenticated;
