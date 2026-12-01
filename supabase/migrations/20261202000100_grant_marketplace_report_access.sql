-- The report table already has RLS policies, but authenticated clients also
-- need SQL table privileges before those policies can be evaluated.
-- Keep INSERT/SELECT constrained by the existing row-level security policies.
GRANT INSERT, SELECT ON TABLE public.marketplace_reports TO authenticated;

-- Explicitly keep anonymous users from submitting or reading reports.
REVOKE ALL ON TABLE public.marketplace_reports FROM anon;
