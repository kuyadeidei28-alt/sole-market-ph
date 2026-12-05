-- SOLE MARKET PH: admin activity audit trail
-- Records metadata only (no row snapshots, documents, payment proofs, or message bodies).
-- Admin-only writes are captured after the transaction's table mutation.

CREATE TABLE IF NOT EXISTS private.admin_activity_logs (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  action text NOT NULL,
  target_table text NOT NULL,
  target_id text,
  changed_columns text[] NOT NULL DEFAULT '{}'::text[],
  created_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE private.admin_activity_logs IS
  'Metadata-only audit trail for mutations performed by authenticated SOLE MARKET PH admins.';

REVOKE ALL ON TABLE private.admin_activity_logs FROM PUBLIC, anon, authenticated;
REVOKE ALL ON SEQUENCE private.admin_activity_logs_id_seq FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION private.capture_admin_activity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_old jsonb := CASE WHEN TG_OP IN ('UPDATE','DELETE') THEN to_jsonb(OLD) ELSE '{}'::jsonb END;
  v_new jsonb := CASE WHEN TG_OP IN ('INSERT','UPDATE') THEN to_jsonb(NEW) ELSE '{}'::jsonb END;
  v_target_id text;
  v_changed_columns text[] := '{}'::text[];
BEGIN
  -- Preserve the existing AAL2 + sole_market_admins authorization boundary.
  IF auth.uid() IS NULL OR NOT private.is_sole_market_admin() THEN
    IF TG_OP = 'DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
  END IF;

  v_target_id := coalesce(
    v_new ->> 'id', v_new ->> 'user_id', v_new ->> 'seller_id',
    v_old ->> 'id', v_old ->> 'user_id', v_old ->> 'seller_id'
  );

  IF TG_OP = 'UPDATE' THEN
    SELECT coalesce(array_agg(coalesce(n.key, o.key) ORDER BY coalesce(n.key, o.key)), '{}'::text[])
      INTO v_changed_columns
    FROM jsonb_each(v_new) AS n(key, value)
    FULL JOIN jsonb_each(v_old) AS o(key, value) USING (key)
    WHERE n.value IS DISTINCT FROM o.value;
  ELSIF TG_OP = 'INSERT' THEN
    SELECT coalesce(array_agg(key_name ORDER BY key_name), '{}'::text[])
      INTO v_changed_columns
    FROM jsonb_object_keys(v_new) AS keys(key_name);
  ELSE
    SELECT coalesce(array_agg(key_name ORDER BY key_name), '{}'::text[])
      INTO v_changed_columns
    FROM jsonb_object_keys(v_old) AS keys(key_name);
  END IF;

  INSERT INTO private.admin_activity_logs
    (actor_id, action, target_table, target_id, changed_columns)
  VALUES
    (auth.uid(), lower(TG_OP), TG_TABLE_NAME, v_target_id, v_changed_columns);

  IF TG_OP = 'DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END;
$$;

REVOKE ALL ON FUNCTION private.capture_admin_activity() FROM PUBLIC, anon, authenticated;

DO $$
DECLARE
  v_table text;
  v_tables text[] := ARRAY[
    'products',
    'subscription_payments',
    'seller_subscriptions',
    'seller_verifications',
    'marketplace_reports',
    'support_requests',
    'account_deletion_requests',
    'announcements',
    'referral_payouts',
    'referral_commissions',
    'sole_market_admins'
  ];
BEGIN
  FOREACH v_table IN ARRAY v_tables LOOP
    IF to_regclass(format('public.%I', v_table)) IS NOT NULL THEN
      EXECUTE format('DROP TRIGGER IF EXISTS capture_admin_activity ON public.%I', v_table);
      EXECUTE format(
        'CREATE TRIGGER capture_admin_activity AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION private.capture_admin_activity()',
        v_table
      );
    END IF;
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_list_activity_logs(
  p_limit integer DEFAULT 100,
  p_before timestamptz DEFAULT NULL
)
RETURNS TABLE (
  id bigint,
  actor_id uuid,
  action text,
  target_table text,
  target_id text,
  changed_columns text[],
  created_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT private.is_sole_market_admin() THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  RETURN QUERY
  SELECT l.id, l.actor_id, l.action, l.target_table, l.target_id,
         l.changed_columns, l.created_at
  FROM private.admin_activity_logs AS l
  WHERE p_before IS NULL OR l.created_at < p_before
  ORDER BY l.created_at DESC, l.id DESC
  LIMIT greatest(1, least(coalesce(p_limit, 100), 200));
END;
$$;

REVOKE ALL ON FUNCTION public.admin_list_activity_logs(integer, timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_activity_logs(integer, timestamptz) TO authenticated;
