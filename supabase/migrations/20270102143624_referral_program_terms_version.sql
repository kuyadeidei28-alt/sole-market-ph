-- Preserve all acceptance records. Register new referral terms version without
-- incorrectly converting old cached-client acceptance to the new version.
create or replace function sole_market_legal.record_signup_policy_acceptance()
returns trigger language plpgsql security definer set search_path='' as $$
declare acceptance jsonb:=new.raw_user_meta_data->'sole_market_legal_acceptance';
begin
 if acceptance->'terms_and_guidelines_accepted'='true'::jsonb
 and acceptance->'privacy_acknowledged'='true'::jsonb
 and acceptance->>'terms_version' in ('2027-01-01@308fb57976aff91eacab16a68490647db2b10209','2027-01-02@0eea6b0303ecf503f0d08c02d99e8947f696df07')
 and acceptance->>'privacy_version'='2027-01-01@a400b335a0245fbe280e17b8673914c4e02ad2a4'
 and acceptance->>'guidelines_version'='2027-01-01@0dac6633a133eb441603fb4048ee486f82328025'
 then insert into sole_market_legal.policy_acceptances(user_id,terms_version,privacy_version,guidelines_version,terms_and_guidelines_accepted,privacy_acknowledged)
 values(new.id,acceptance->>'terms_version',acceptance->>'privacy_version',acceptance->>'guidelines_version',true,true) on conflict do nothing;
 end if;
 return new;
end
$$;
