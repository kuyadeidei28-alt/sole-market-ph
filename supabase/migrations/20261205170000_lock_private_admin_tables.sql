-- SOLE MARKET PH: lock private admin registries behind SECURITY DEFINER RPCs.
-- These tables intentionally have NO client-facing RLS policies.
-- Existing admin RPCs are SECURITY DEFINER, validate the caller (AAL2 + sole_market_admins
-- or private.has_admin_permission), and execute as the trusted function owner.
-- Do not add broad authenticated policies: direct table access must remain unavailable.

ALTER TABLE private.admin_activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.admin_role_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.admin_role_permissions ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE
  private.admin_activity_logs,
  private.admin_role_assignments,
  private.admin_role_permissions
FROM PUBLIC, anon, authenticated;

REVOKE ALL ON SEQUENCE private.admin_activity_logs_id_seq
FROM PUBLIC, anon, authenticated;

COMMENT ON TABLE private.admin_activity_logs IS
  'Private metadata-only admin audit trail. RLS enabled with no client policies; read through admin_list_activity_logs after admin authorization.';

COMMENT ON TABLE private.admin_role_assignments IS
  'Private admin role registry. RLS enabled with no client policies; access only through owner-authorized SECURITY DEFINER RPCs.';

COMMENT ON TABLE private.admin_role_permissions IS
  'Private admin permission catalog. RLS enabled with no client policies; access only through owner-authorized SECURITY DEFINER RPCs.';
