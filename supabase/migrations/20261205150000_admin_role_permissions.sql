-- SOLE MARKET PH: role-based admin authorization foundation.
-- Existing owner-only authorization remains unchanged until each legacy admin RPC
-- is migrated to private.has_admin_permission(...). Do not activate non-owner roles yet.

CREATE TABLE IF NOT EXISTS private.admin_role_assignments (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('owner','moderator','support')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','suspended')),
  assigned_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS private.admin_role_permissions (
  role text NOT NULL CHECK (role IN ('owner','moderator','support')),
  permission text NOT NULL,
  description text NOT NULL,
  PRIMARY KEY (role, permission)
);

REVOKE ALL ON TABLE private.admin_role_assignments FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE private.admin_role_permissions FROM PUBLIC, anon, authenticated;

INSERT INTO private.admin_role_permissions(role, permission, description) VALUES
 ('owner','dashboard.view','View the full admin dashboard'),
 ('owner','members.manage','Manage member accounts and access'),
 ('owner','products.review','Approve or reject marketplace listings'),
 ('owner','verifications.review','Review seller identity and business verification'),
 ('owner','payments.manage','Review subscription payments and memberships'),
 ('owner','referrals.manage','Manage partners, commissions and payouts'),
 ('owner','reports.manage','Review and resolve marketplace reports'),
 ('owner','support.manage','Manage support inbox requests'),
 ('owner','deletions.manage','Review account deletion requests'),
 ('owner','announcements.manage','Publish marketplace announcements'),
 ('owner','analytics.view','View marketplace analytics'),
 ('owner','audit.view','View admin activity logs'),
 ('owner','roles.manage','Assign admin roles and permissions'),
 ('owner','security.manage','Manage admin security settings'),
 ('moderator','dashboard.view','View the limited moderation dashboard'),
 ('moderator','products.review','Approve or reject marketplace listings'),
 ('moderator','verifications.review','Review seller identity and business verification'),
 ('moderator','reports.manage','Review and resolve marketplace reports'),
 ('moderator','audit.view','View admin activity logs'),
 ('support','dashboard.view','View the limited support dashboard'),
 ('support','support.manage','Manage support inbox requests'),
 ('support','deletions.manage','Review account deletion requests'),
 ('support','audit.view','View admin activity logs')
ON CONFLICT (role, permission) DO UPDATE
SET description = EXCLUDED.description;

-- Seed the current registered administrator as Owner; no new admin account is created.
INSERT INTO private.admin_role_assignments(user_id, role, status, assigned_by)
SELECT a.user_id, 'owner', 'active', a.user_id
FROM public.sole_market_admins a
ON CONFLICT (user_id) DO UPDATE
SET role = 'owner', status = 'active', updated_at = now();

CREATE OR REPLACE FUNCTION private.has_admin_permission(p_permission text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT
    auth.uid() IS NOT NULL
    AND coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
    AND EXISTS (
      SELECT 1
      FROM private.admin_role_assignments a
      JOIN private.admin_role_permissions p ON p.role = a.role
      WHERE a.user_id = auth.uid()
        AND a.status = 'active'
        AND p.permission = p_permission
    );
$$;

REVOKE ALL ON FUNCTION private.has_admin_permission(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.has_admin_permission(text) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_list_role_assignments()
RETURNS TABLE (
  user_id uuid,
  role text,
  status text,
  assigned_by uuid,
  created_at timestamptz,
  updated_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT private.has_admin_permission('roles.manage') THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  RETURN QUERY
  SELECT a.user_id, a.role, a.status, a.assigned_by, a.created_at, a.updated_at
  FROM private.admin_role_assignments a
  ORDER BY CASE a.role WHEN 'owner' THEN 0 WHEN 'moderator' THEN 1 ELSE 2 END,
           a.created_at ASC;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_list_role_assignments() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_role_assignments() TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_list_role_permissions()
RETURNS TABLE (
  role text,
  permission text,
  description text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT private.has_admin_permission('roles.manage') THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  RETURN QUERY
  SELECT p.role, p.permission, p.description
  FROM private.admin_role_permissions p
  ORDER BY CASE p.role WHEN 'owner' THEN 0 WHEN 'moderator' THEN 1 ELSE 2 END,
           p.permission;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_list_role_permissions() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_role_permissions() TO authenticated;

COMMENT ON TABLE private.admin_role_assignments IS
  'Admin role registry. Non-owner roles remain inactive for authorization until all legacy admin RPCs enforce granular permissions.';
COMMENT ON FUNCTION private.has_admin_permission(text) IS
  'AAL2-protected RBAC check. Call from every protected database operation; UI visibility alone is not authorization.';
