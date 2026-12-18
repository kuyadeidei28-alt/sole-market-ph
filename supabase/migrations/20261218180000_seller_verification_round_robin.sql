-- Automatic round-robin assignment for seller verification applications.
ALTER TABLE public.seller_verifications
  ADD COLUMN IF NOT EXISTS assigned_to uuid REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE private.seller_verification_review_history
  ADD COLUMN IF NOT EXISTS assigned_to uuid REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE private.seller_verification_review_history
  DROP CONSTRAINT IF EXISTS seller_verification_review_history_action_check;
ALTER TABLE private.seller_verification_review_history
  ADD CONSTRAINT seller_verification_review_history_action_check
  CHECK (action IN ('submitted','reapplied','claimed','claim_released','approved','rejected','admin_note','assigned','reassigned'));

CREATE TABLE IF NOT EXISTS private.seller_verification_assignment_state (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  last_assigned_created_at timestamptz,
  last_assigned_user_id uuid
);
INSERT INTO private.seller_verification_assignment_state(singleton)
VALUES (true) ON CONFLICT (singleton) DO NOTHING;
REVOKE ALL ON TABLE private.seller_verification_assignment_state FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION private.next_seller_verification_admin()
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_last_created_at timestamptz;
  v_last_user_id uuid;
  v_next_user_id uuid;
  v_next_created_at timestamptz;
BEGIN
  INSERT INTO private.seller_verification_assignment_state(singleton)
  VALUES (true) ON CONFLICT (singleton) DO NOTHING;

  SELECT last_assigned_created_at,last_assigned_user_id
    INTO v_last_created_at,v_last_user_id
  FROM private.seller_verification_assignment_state
  WHERE singleton = true FOR UPDATE;

  SELECT a.user_id,a.created_at
    INTO v_next_user_id,v_next_created_at
  FROM private.admin_role_assignments a
  WHERE a.role = 'verification' AND a.status = 'active'
    AND (v_last_created_at IS NULL OR (a.created_at,a.user_id) > (v_last_created_at,v_last_user_id))
  ORDER BY a.created_at,a.user_id
  LIMIT 1;

  IF v_next_user_id IS NULL THEN
    SELECT a.user_id,a.created_at
      INTO v_next_user_id,v_next_created_at
    FROM private.admin_role_assignments a
    WHERE a.role = 'verification' AND a.status = 'active'
    ORDER BY a.created_at,a.user_id
    LIMIT 1;
  END IF;

  IF v_next_user_id IS NOT NULL THEN
    UPDATE private.seller_verification_assignment_state
    SET last_assigned_created_at = v_next_created_at,
        last_assigned_user_id = v_next_user_id
    WHERE singleton = true;
  END IF;

  RETURN v_next_user_id;
END;
$$;
REVOKE ALL ON FUNCTION private.next_seller_verification_admin() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION private.assign_seller_verification_round_robin()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_admin_id uuid;
  v_action text;
  v_version integer;
BEGIN
  IF NEW.status = 'pending'
     AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'pending') THEN
    v_admin_id := private.next_seller_verification_admin();
    NEW.assigned_to := v_admin_id;
    NEW.claimed_by := NULL;
    NEW.claim_expires_at := NULL;

    IF v_admin_id IS NOT NULL THEN
      SELECT coalesce(max(h.application_version),1)
        INTO v_version
      FROM private.seller_verification_review_history h
      WHERE h.verification_id = NEW.id;

      v_action := CASE WHEN TG_OP = 'INSERT' THEN 'assigned' ELSE 'reassigned' END;
      INSERT INTO private.seller_verification_review_history
        (verification_id,seller_id,application_version,action,new_status,assigned_to,admin_note,created_at)
      VALUES
        (NEW.id,NEW.seller_id,coalesce(v_version,1),v_action,NEW.status,v_admin_id,
         'Automatically distributed by round-robin assignment.',now());
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION private.assign_seller_verification_round_robin() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS seller_verification_round_robin_assignment ON public.seller_verifications;
CREATE TRIGGER seller_verification_round_robin_assignment
BEFORE INSERT OR UPDATE OF status ON public.seller_verifications
FOR EACH ROW EXECUTE FUNCTION private.assign_seller_verification_round_robin();

-- Rebalance any existing pending queue when the fifth active verification admin is assigned.
CREATE OR REPLACE FUNCTION private.distribute_pending_seller_verifications()
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_admins uuid[];
  v_count integer;
  v_row record;
  v_index integer := 0;
  v_assigned uuid;
  v_admin_created_at timestamptz;
BEGIN
  PERFORM 1 FROM private.seller_verification_assignment_state
    WHERE singleton = true FOR UPDATE;

  SELECT array_agg(a.user_id ORDER BY a.created_at,a.user_id)
    INTO v_admins
  FROM private.admin_role_assignments a
  WHERE a.role='verification' AND a.status='active';

  v_count := coalesce(array_length(v_admins,1),0);
  IF v_count < 5 THEN RETURN 0; END IF;

  FOR v_row IN
    SELECT v.id,v.seller_id,v.status
    FROM public.seller_verifications v
    WHERE v.status='pending'
    ORDER BY v.created_at,v.id
  LOOP
    v_assigned := v_admins[(v_index % v_count)+1];
    UPDATE public.seller_verifications
      SET assigned_to=v_assigned,claimed_by=NULL,claim_expires_at=NULL
      WHERE id=v_row.id;

    INSERT INTO private.seller_verification_review_history
      (verification_id,seller_id,application_version,action,new_status,assigned_to,admin_note,created_at)
    SELECT v_row.id,v_row.seller_id,
      coalesce((SELECT max(h.application_version) FROM private.seller_verification_review_history h WHERE h.verification_id=v_row.id),1),
      'reassigned','pending',v_assigned,
      'Pending queue balanced across the five verification admins.',now();

    v_index := v_index + 1;
  END LOOP;

  IF v_index > 0 THEN
    SELECT a.created_at INTO v_admin_created_at
    FROM private.admin_role_assignments a WHERE a.user_id=v_assigned;
    UPDATE private.seller_verification_assignment_state
      SET last_assigned_created_at=v_admin_created_at,last_assigned_user_id=v_assigned
      WHERE singleton=true;
  END IF;

  RETURN v_index;
END;
$$;
REVOKE ALL ON FUNCTION private.distribute_pending_seller_verifications() FROM PUBLIC, anon, authenticated;

-- Keep owner assignment capability, and balance the backlog once all five seats are active.
CREATE OR REPLACE FUNCTION public.admin_assign_verification_admin(p_email text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE v_user_id uuid;
BEGIN
  IF NOT private.has_admin_permission('roles.manage') THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  SELECT u.id INTO v_user_id FROM auth.users u
  WHERE lower(u.email)=lower(trim(p_email)) AND u.email_confirmed_at IS NOT NULL
  LIMIT 1;
  IF v_user_id IS NULL THEN RAISE EXCEPTION 'No registered account found for that email'; END IF;
  IF EXISTS (SELECT 1 FROM private.admin_role_assignments a WHERE a.user_id=v_user_id AND a.role='owner' AND a.status='active') THEN
    RAISE EXCEPTION 'This account is already the Owner';
  END IF;

  INSERT INTO private.admin_role_assignments(user_id,role,status,assigned_by)
  VALUES(v_user_id,'verification','active',auth.uid())
  ON CONFLICT(user_id) DO UPDATE
    SET role='verification',status='active',assigned_by=auth.uid(),updated_at=now();

  PERFORM private.distribute_pending_seller_verifications();
  RETURN v_user_id;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_assign_verification_admin(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_assign_verification_admin(text) TO authenticated;

-- Expose assignment identity to the existing verification queue RPC.
DROP FUNCTION IF EXISTS public.admin_list_seller_verifications();
DROP FUNCTION IF EXISTS private.admin_list_seller_verifications();
CREATE FUNCTION private.admin_list_seller_verifications()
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
 reviewed_by uuid, reviewed_at timestamptz, claimed_by uuid, claim_expires_at timestamptz,
 assigned_to uuid
)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$ BEGIN RETURN QUERY SELECT * FROM private.admin_list_seller_verifications(); END; $$;
REVOKE ALL ON FUNCTION public.admin_list_seller_verifications() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_seller_verifications() TO authenticated;

-- Only the assigned reviewer (or Owner) may approve/reject an application.
CREATE OR REPLACE FUNCTION public.admin_review_seller_verification(
 p_verification_id uuid, p_approve boolean, p_reason text DEFAULT NULL
)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE v_seller_id uuid; v_old_status text; v_version integer; v_assigned_to uuid;
BEGIN
 IF auth.uid() IS NULL OR NOT private.has_admin_permission('verifications.review') THEN
   RAISE EXCEPTION 'Not authorized';
 END IF;
 IF NOT p_approve AND nullif(trim(p_reason),'') IS NULL THEN
   RAISE EXCEPTION 'A rejection reason is required';
 END IF;

 SELECT seller_id,status,assigned_to
 INTO v_seller_id,v_old_status,v_assigned_to
 FROM public.seller_verifications WHERE id=p_verification_id FOR UPDATE;

 IF v_seller_id IS NULL OR v_old_status <> 'pending' THEN
   RAISE EXCEPTION 'This application is no longer pending review';
 END IF;

 IF v_assigned_to IS NOT NULL AND v_assigned_to <> auth.uid()
    AND NOT EXISTS (
      SELECT 1 FROM private.admin_role_assignments a
      WHERE a.user_id=auth.uid() AND a.role='owner' AND a.status='active'
    ) THEN
   RAISE EXCEPTION 'This application is assigned to another verification admin';
 END IF;

 SELECT coalesce(max(h.application_version),1) INTO v_version
 FROM private.seller_verification_review_history h WHERE h.verification_id=p_verification_id;

 INSERT INTO private.seller_verification_review_history
   (verification_id,seller_id,application_version,action,previous_status,new_status,reason,actor_id,assigned_to)
 VALUES
   (p_verification_id,v_seller_id,v_version,CASE WHEN p_approve THEN 'approved' ELSE 'rejected' END,
    v_old_status,CASE WHEN p_approve THEN 'verified' ELSE 'rejected' END,
    CASE WHEN p_approve THEN NULL ELSE trim(p_reason) END,auth.uid(),v_assigned_to);

 UPDATE public.seller_verifications
 SET status=CASE WHEN p_approve THEN 'verified' ELSE 'rejected' END,
     rejection_reason=CASE WHEN p_approve THEN NULL ELSE trim(p_reason) END,
     reviewed_at=now(),reviewed_by=auth.uid(),
     claimed_by=NULL,claim_expires_at=NULL,updated_at=now()
 WHERE id=p_verification_id AND status='pending';

 IF NOT FOUND THEN RAISE EXCEPTION 'Application status changed; refresh and try again'; END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_review_seller_verification(uuid,boolean,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_review_seller_verification(uuid,boolean,text) TO authenticated;

-- Include the assigned admin in the permanent history RPC.
DROP FUNCTION IF EXISTS public.admin_list_seller_verification_history(uuid);
CREATE FUNCTION public.admin_list_seller_verification_history(p_verification_id uuid)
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
