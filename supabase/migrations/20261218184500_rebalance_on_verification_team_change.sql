-- Rebalance pending applications whenever the active verification team changes.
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
  IF v_count = 0 THEN RETURN 0; END IF;

  FOR v_row IN
    SELECT v.id,v.seller_id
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
      'Pending queue balanced across the currently active verification admins.',now();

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

CREATE OR REPLACE FUNCTION private.rebalance_on_verification_team_change()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  PERFORM private.distribute_pending_seller_verifications();
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION private.rebalance_on_verification_team_change() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS verification_team_membership_rebalance ON private.admin_role_assignments;
CREATE TRIGGER verification_team_membership_rebalance
AFTER UPDATE OF role,status ON private.admin_role_assignments
FOR EACH ROW
WHEN (OLD.role IS DISTINCT FROM NEW.role OR OLD.status IS DISTINCT FROM NEW.status)
EXECUTE FUNCTION private.rebalance_on_verification_team_change();
