-- Transactional smoke test. All synthetic users, assignments, payments, receipts and audit rows
-- are rolled back in the nested exception block. Run as database administrator.
do $test$
declare
  v_admin uuid; v_partner uuid:=gen_random_uuid(); v_rep_user1 uuid:=gen_random_uuid(); v_rep_user2 uuid:=gen_random_uuid();
  v_rep_user3 uuid:=gen_random_uuid(); v_member uuid:=gen_random_uuid(); v_direct uuid:=gen_random_uuid();
  v_rep uuid; v_code text; v_direct_code text; v_payment uuid; v_ref text; v_amount numeric; v_dashboard jsonb;
  v_today date:=(now() at time zone 'Asia/Manila')::date; v_price numeric; v_denied boolean;
begin
  select user_id into v_admin from public.sole_market_admins limit 1;
  select monthly_price into v_price from public.subscription_settings where id=1;
  if v_admin is null or v_price<>99 then raise exception 'Test requires an admin and PHP 99 monthly plan'; end if;
  begin
    insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) select id,id::text||'@example.invalid',now(),'{}'::jsonb from unnest(array[v_partner,v_rep_user1,v_rep_user2,v_rep_user3]) id;
    perform set_config('request.jwt.claims',json_build_object('sub',v_admin,'role','authenticated','aal','aal2')::text,true);
    v_direct_code:=public.admin_issue_partner_invite(v_partner);
    v_dashboard:=public.referral_team_admin_dashboard();
    if not exists(select 1 from jsonb_array_elements(v_dashboard) t where t->>'user_id'=v_partner::text) then raise exception 'Admin cannot see activated partner'; end if;
    perform set_config('request.jwt.claims',json_build_object('sub',v_partner,'role','authenticated','aal','aal1')::text,true);
    if (public.referral_team_lookup_email(v_rep_user1::text||'@example.invalid')->>'user_id')<>v_rep_user1::text then raise exception 'Email lookup failed'; end if;
    v_rep:=public.referral_team_assign(v_rep_user1,3);
    perform public.referral_team_assign(v_rep_user2,0);
    v_denied:=false;
    begin perform public.referral_team_assign(v_rep_user3,2); exception when others then v_denied:=true; end;
    if not v_denied then raise exception 'Third slot incorrectly permitted'; end if;
    select code into v_code from private.referral_team_reps where id=v_rep;
    insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values(v_member,v_member::text||'@example.invalid',now(),jsonb_build_object('referral_code',v_code)),(v_direct,v_direct::text||'@example.invalid',now(),jsonb_build_object('referral_code',v_direct_code));
    if (select is_referral_partner from public.profiles where id=v_member) or (select is_referral_partner from public.profiles where id=v_direct) then raise exception 'Signup incorrectly activated referral privileges'; end if;
    if not exists(select 1 from private.referral_team_attributions where member_id=v_member and rep_id=v_rep) then raise exception 'Representative attribution missing'; end if;
    perform set_config('request.jwt.claims',json_build_object('sub',v_rep_user1,'role','authenticated','aal','aal1')::text,true);
    if public.referral_team_my_dashboard()->>'role'<>'representative' then raise exception 'Representative dashboard missing'; end if;
    v_denied:=false;
    begin perform public.referral_team_assign(v_rep_user3,1); exception when others then v_denied:=true; end;
    if not v_denied then raise exception 'Representative generated a link'; end if;
    v_denied:=false;
    begin perform public.referral_team_admin_dashboard(); exception when others then v_denied:=true; end;
    if not v_denied then raise exception 'Nonadmin accessed admin dashboard'; end if;
    perform set_config('request.jwt.claims',json_build_object('sub',v_admin,'role','authenticated','aal','aal2')::text,true);
    for i in 1..11 loop
      insert into public.subscription_payments(seller_id,payment_method,amount,status,membership_tier) values(v_member,'GCash',99,'pending','monthly') returning id into v_payment;
      perform public.admin_approve_subscription_payment(v_payment);
    end loop;
    select sum(commission_amount) into v_amount from public.referral_commissions where referrer_id=v_partner;
    if v_amount<>108.90 then raise exception 'Incorrect recurring 10 percent computation'; end if;
    select sum(amount) into v_amount from private.referral_team_shares where rep_id=v_rep;
    if v_amount<>32.67 then raise exception 'Incorrect representative share'; end if;
    perform public.referral_team_mark_owner_paid(v_partner,v_today,v_today,'test-owner-reference',108.90);
    if (select sum(net_amount) from public.referral_payouts where referrer_id=v_partner)<>108.90 then raise exception 'Owner payout not full gross'; end if;
    perform set_config('request.jwt.claims',json_build_object('sub',v_partner,'role','authenticated','aal','aal1')::text,true);
    v_ref:=v_partner::text||'/'||v_rep::text||'/test.png';
    insert into storage.objects(bucket_id,name) values('referral-team-proofs',v_ref);
    perform public.referral_team_record_rep_payout(v_rep,'test-rep-reference',v_ref,32.67);
    if (select sum(amount) from private.referral_team_rep_payouts where rep_id=v_rep)<>32.67 then raise exception 'Representative payout incorrect'; end if;
    if public.referral_team_my_dashboard()->>'role'<>'partner' then raise exception 'Partner dashboard missing'; end if;
    raise sqlstate 'P9999' using message='Rollback successful synthetic referral smoke test';
  exception when sqlstate 'P9999' then
    raise notice 'PASS: both slots, third denied, role separation, signup attribution, recurring commission and both payout records; fixtures rolled back';
  end;
end;
$test$;
