-- Keep the public membership projection subject to caller permissions and RLS.
-- The anon role has only column-level SELECT on the four fields used by this view,
-- while the existing RLS policy limits visible rows to active subscriptions.
ALTER VIEW public.public_active_seller_memberships
  SET (security_invoker = true);

-- Cover the two foreign keys identified by the Supabase performance advisor.
CREATE INDEX IF NOT EXISTS admin_activity_logs_actor_id_idx
  ON private.admin_activity_logs (actor_id);

CREATE INDEX IF NOT EXISTS admin_role_assignments_assigned_by_idx
  ON private.admin_role_assignments (assigned_by);
