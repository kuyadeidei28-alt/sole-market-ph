-- Retire referral-specific promotional activity reporting. Preserve archived data and
-- all partner accounts, invitations, representatives, commissions and payouts.
revoke execute on function public.submit_referral_activity_report(text,date,text,text) from public,anon,authenticated;
revoke execute on function public.admin_list_referral_activity_reports() from public,anon,authenticated;
revoke execute on function private.admin_list_referral_activity_reports() from public,anon,authenticated;
revoke execute on function public.admin_review_referral_activity_report(uuid,text,text) from public,anon,authenticated;
revoke execute on function private.admin_review_referral_activity_report(uuid,text,text) from public,anon,authenticated;
revoke all on table public.referral_partner_activity_reports from public,anon,authenticated;
drop policy if exists "Partners submit own activity reports" on public.referral_partner_activity_reports;

-- Retain all previous acceptance records and recognize the updated Terms version.
CREATE OR REPLACE FUNCTION sole_market_legal.record_signup_policy_acceptance()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare acceptance jsonb:=new.raw_user_meta_data->'sole_market_legal_acceptance';
begin
 if acceptance->'terms_and_guidelines_accepted'='true'::jsonb
 and acceptance->'privacy_acknowledged'='true'::jsonb
 and acceptance->>'terms_version' in ('2027-01-01@308fb57976aff91eacab16a68490647db2b10209','2027-01-02@0eea6b0303ecf503f0d08c02d99e8947f696df07', '2027-01-02@fa04744d5098ba52b7b177f5ae42624a9b57ada9')
 and acceptance->>'privacy_version'='2027-01-01@a400b335a0245fbe280e17b8673914c4e02ad2a4'
 and acceptance->>'guidelines_version'='2027-01-01@0dac6633a133eb441603fb4048ee486f82328025'
 then insert into sole_market_legal.policy_acceptances(user_id,terms_version,privacy_version,guidelines_version,terms_and_guidelines_accepted,privacy_acknowledged)
 values(new.id,acceptance->>'terms_version',acceptance->>'privacy_version',acceptance->>'guidelines_version',true,true) on conflict do nothing;
 end if;
 return new;
end
$function$;
