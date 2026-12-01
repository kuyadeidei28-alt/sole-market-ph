# SECURITY DEFINER hardening — staged implementation plan

## Scope and current production baseline
- Repository: `kuyadeidei28-alt/sole-market-ph`
- Production project: `wkyvumtdlikosgytyydv`
- Current reviewed surface: 29 public-schema SECURITY DEFINER functions executable by authenticated users.
- Current verified controls: 0 of those functions executable by anon; all 29 have a pinned search_path; all 21 public tables have RLS enabled; seller subscription mode is OFF.
- Existing UI uses direct Supabase RPCs in admin pages, seller verification, referrals, announcements/push, referral self-service, push registration, chat and seller directory. Do not revoke authenticated EXECUTE globally.

## Target architecture
1. Keep user-scoped RPCs as authenticated database functions when they strictly bind access to auth.uid() and return only caller-authorized data. Examples to preserve and separately test: get_my_referral_summary, register_push_subscription, start_direct_conversation, is_chat_member, check_seller_verification_duplicates, sole_market_can_submit_product.
2. Move admin-only operations behind authenticated Next.js server route handlers. Each handler must:
   - Create a Supabase server client using the caller's cookie/session (never trust a client-supplied user ID).
   - Resolve the user with getUser() and independently check membership in sole_market_admins using the caller-scoped client.
   - Validate request schema, UUIDs, allowed statuses, text lengths and upload metadata.
   - Call a narrowly scoped database operation only after authorization. Never expose the service-role key to browser code.
   - Return least-privilege response fields and safe error messages.
3. Migrate admin RPC consumers one feature group at a time: product/payment administration; seller verification; referrals; reports/support/deletion requests; announcements/push management.
4. Keep public_seller_directory inaccessible to anon unless product requirements explicitly change. If directory is retired from public navigation, remove UI usage separately; do not infer that from security work.
5. After every feature group is switched and tested, revoke authenticated EXECUTE only from the specific legacy admin RPC signatures no longer used. Keep an inventory of retained user-scoped RPCs and required grants.

## Rollout gates (all required before production)
- Work on this branch and open a reviewable PR; never commit this refactor directly to main.
- Add server-side Supabase client/session helpers and route handlers with no service-role key in client bundles.
- Unit/integration tests: unauthenticated request -> 401; signed-in non-admin -> 403; admin -> expected result; forged user IDs ignored; malformed payload -> 400; database failures -> safe 5xx.
- Regression tests for every existing admin action and each user-scoped RPC consumer.
- Run TypeScript checks, lint, production build, SQL guardrails and Supabase security advisors.
- Test on staging with representative admin, seller and buyer accounts. Verify product moderation, verification review/document replacement, payment/referral flows, reports, support, deletion requests, push announcements, chat and seller directory.
- Confirm subscription_settings.is_enabled remains false and no seller/product/payment rows are altered by migration.
- Only after passing all gates, deploy during a controlled window, run smoke tests, and retain a rollback commit/migration plan.

## Explicit non-goals
- No blanket revoke of authenticated EXECUTE.
- No schema-wide move or function signature changes in one migration.
- No change to seller subscription mode, pricing, storage bucket names, RLS policies or existing seller data as part of this plan.
- No production deployment until staged tests pass.
