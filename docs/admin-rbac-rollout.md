# Admin RBAC and security-warning rollout

## Current state
- The current production admin boundary remains `public.sole_market_admins` plus AAL2.
- The RBAC migration creates a private role registry, permission catalogue and an AAL2-aware permission-check helper.
- The current registered admin is seeded as `owner`.
- Moderator and Support permission sets are documented in the permission catalogue, but new assignments are deliberately not enabled yet.
- Existing admin RPCs and table policies still use the owner-only guard. Do not change the admin shell to treat a role assignment as sufficient until every protected RPC and direct table policy has a matching permission check.

## Permission rollout sequence
1. Migrate read-only functions first (dashboard counts, analytics, queue listings) to the narrowest matching permission.
2. Migrate write operations by domain: reports/support; product moderation; seller verification; announcements; referrals; payments/subscriptions; account deletion; role management.
3. For every operation, test logged-out -> denied, normal authenticated user -> denied, AAL1 admin -> denied, AAL2 wrong-role admin -> denied, and AAL2 allowed-role admin -> allowed.
4. Update route/page visibility only after the database function and RLS enforcement are in place.
5. Enable role assignment last, with Owner-only assignment and suspension operations, and record every change in the admin activity log.

## SECURITY DEFINER advisor findings reviewed on 2026-12-05

These findings are not blanket-revoked because they provide intentional, narrowly scoped product capabilities. Keep them under review and retain tests for their authorization boundaries.

| Function | Intended access | Guard / data boundary |
| --- | --- | --- |
| `get_shared_seller_store(text)` | anon + authenticated | Requires an unguessable high-entropy share token, checks expiry and revocation, returns only the shared seller profile fields and approved on-hand products |
| `public_seller_avatars(uuid[])` | anon + authenticated | Returns only avatar URLs for profiles with at least one approved product |
| `create_seller_store_link(text)` | authenticated | Requires auth.uid(), validates token format/length and stores only a SHA-256 token hash for the caller |
| `revoke_seller_store_links()` | authenticated | Revokes only unrevoked, unexpired links owned by auth.uid() |
| `is_sole_market_admin_identity()` | authenticated | Returns only a boolean membership check for the pre-MFA admin login flow; must never authorize privileged data or actions |
 
These SECURITY DEFINER functions use an empty pinned search_path. Do not remove anonymous access from the two public display/share functions without replacing the public store/share experience.

## Leaked-password protection
The Supabase Auth security advisor reports leaked-password protection disabled. The connected Supabase tool does not expose an Auth security configuration action in this workflow. Enable this setting in the Supabase Dashboard under Authentication security/password protection, then re-run the security advisor and test signup/password changes. Do not change user passwords or force password resets as part of this migration.

## Production safety
- This branch contains additive SQL and admin UI only.
- Migration validation is performed in a transaction that is rolled back.
- Do not apply migrations to production or merge the PR until staging tests pass.
- Seller subscription mode must remain OFF.
- Do not grant Moderator or Support any active assignment until the staged rollout sequence is complete.
