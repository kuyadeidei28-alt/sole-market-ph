-- Owner-selected referral teams. Existing partner codes and accounting history are preserved.
create table private.referral_team_partners (
  partner_id uuid primary key,
  code text not null unique,
  activated_at timestamptz not null default now(),
  activated_by uuid
);
create table private.referral_team_reps (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references private.referral_team_partners(partner_id),
  representative_id uuid not null unique,
  slot smallint not null check (slot between 1 and 2),
  code text not null unique,
  rate numeric(5,2) not null check (rate between 0 and 10),
  created_at timestamptz not null default now(),
  unique(partner_id,slot),
  check(partner_id<>representative_id)
);
create table private.referral_team_attributions (
  member_id uuid primary key,
  rep_id uuid not null references private.referral_team_reps(id)
);
create table private.referral_team_rep_payouts (
  id uuid primary key default gen_random_uuid(),
  rep_id uuid not null references private.referral_team_reps(id),
  amount numeric(12,2) not null check(amount>0),
  reference text not null,
  proof_path text not null unique,
  paid_at timestamptz not null default now(),
  paid_by uuid not null
);
create table private.referral_team_shares (
  commission_id uuid primary key references public.referral_commissions(id),
  rep_id uuid not null references private.referral_team_reps(id),
  rate numeric(5,2) not null check(rate between 0 and 10),
  amount numeric(12,2) not null check(amount>=0),
  rep_payout_id uuid references private.referral_team_rep_payouts(id)
);
alter table private.referral_team_partners enable row level security;
alter table private.referral_team_reps enable row level security;
alter table private.referral_team_attributions enable row level security;
alter table private.referral_team_rep_payouts enable row level security;
alter table private.referral_team_shares enable row level security;
revoke all on private.referral_team_partners,private.referral_team_reps,private.referral_team_attributions,private.referral_team_rep_payouts,private.referral_team_shares from public,anon,authenticated;
create index referral_team_attributions_rep_idx on private.referral_team_attributions(rep_id);
create index referral_team_shares_rep_idx on private.referral_team_shares(rep_id);
create index referral_team_shares_payout_idx on private.referral_team_shares(rep_payout_id);
create index referral_team_rep_payouts_rep_idx on private.referral_team_rep_payouts(rep_id);

-- Preserve explicitly reviewed partners; previously issued invitation codes continue working.
insert into private.referral_team_partners(partner_id,code,activated_at)
select id,coalesce(nullif(referral_code,''),public.generate_referral_code()),coalesce(referral_rate_reviewed_at,now())
from public.profiles where is_referral_partner and referral_rate_reviewed_at is not null
and not exists(select 1 from public.sole_market_admins a where a.user_id=profiles.id);
update public.profiles p set commission_rate=10,referral_code=t.code
from private.referral_team_partners t where p.id=t.partner_id;

create or replace function private.referral_team_lookup_email(p_email text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_user uuid:=auth.uid(); v_admin boolean; v_result jsonb;
begin
 if v_user is null then raise exception 'Authentication required'; end if;
 v_admin:=private.is_sole_market_admin();
 if not v_admin and not exists(select 1 from private.referral_team_partners t join public.profiles p on p.id=t.partner_id where t.partner_id=v_user and p.referral_partner_status<>'suspended') then
   raise exception 'Referral partner access required';
 end if;
 if length(trim(coalesce(p_email,'')))<5 or length(p_email)>254 or position('@' in p_email)=0 then raise exception 'Enter the exact registered email'; end if;
 select jsonb_build_object('user_id',p.id,'display_name',p.display_name,'email',u.email,
   'eligible',p.id<>v_user and not exists(select 1 from private.referral_team_reps r where r.representative_id=p.id)
   and not exists(select 1 from public.sole_market_admins a where a.user_id=p.id)
   and (v_admin or not exists(select 1 from private.referral_team_partners t where t.partner_id=p.id)),
   'is_partner',exists(select 1 from private.referral_team_partners t where t.partner_id=p.id))
 into v_result from auth.users u join public.profiles p on p.id=u.id
 where lower(u.email)=lower(trim(p_email)) and u.email_confirmed_at is not null limit 1;
 return v_result;
end $$;

create or replace function private.admin_issue_partner_invite(p_referrer_id uuid)
returns text language plpgsql security definer set search_path='' as $$
declare v_code text; v_profile public.profiles%rowtype;
begin
 if not private.is_sole_market_admin() then raise exception 'Admin MFA required'; end if;
 perform pg_advisory_xact_lock(82719312);
 if p_referrer_id=auth.uid() or exists(select 1 from public.sole_market_admins where user_id=p_referrer_id) then raise exception 'Select a non-admin member'; end if;
 if exists(select 1 from private.referral_team_reps where representative_id=p_referrer_id) then raise exception 'This member is already a representative'; end if;
 select * into v_profile from public.profiles where id=p_referrer_id and exists(select 1 from auth.users where id=p_referrer_id and email_confirmed_at is not null) for update;
 if not found then raise exception 'Confirmed registered account not found'; end if;
 select code into v_code from private.referral_team_partners where partner_id=p_referrer_id;
 if not found then
  v_code:=coalesce(nullif(v_profile.referral_code,''),public.generate_referral_code());
  insert into private.referral_team_partners(partner_id,code,activated_by) values(p_referrer_id,v_code,auth.uid());
 end if;
 update public.profiles set is_referral_partner=true,commission_rate=10,referral_code=v_code,referral_rate_reviewed_at=now() where id=p_referrer_id;
 return v_code;
end $$;
create or replace function private.admin_set_referral_rate(p_referrer_id uuid,p_rate numeric)
returns void language plpgsql security definer set search_path='' as $$
begin
 if not private.is_sole_market_admin() then raise exception 'Admin MFA required'; end if;
 if p_rate is distinct from 10 then raise exception 'Official partner rate is fixed at 10%%'; end if;
 perform private.admin_issue_partner_invite(p_referrer_id);
end $$;
create or replace function private.admin_create_referral_invite()
returns text language plpgsql security definer set search_path='' as $$
begin raise exception 'Select an existing registered account instead'; end $$;
create or replace function private.submit_referral_partner_application(p_full_name text,p_social_url text,p_promotion_plan text,p_gcash_number text)
returns text language plpgsql security definer set search_path='' as $$
begin raise exception 'Referral partners are selected by admin from registered accounts'; end $$;
drop policy if exists "Applicants can submit their own referral application" on public.referral_partner_applications;
create or replace function private.admin_review_referral_partner_application(p_application_id uuid,p_decision text)
returns void language plpgsql security definer set search_path='' as $$
declare v_user_id uuid;
begin
 if not private.is_sole_market_admin() then raise exception 'Admin MFA required'; end if;
 if p_decision not in ('approved','rejected') then raise exception 'Invalid application decision'; end if;
 select user_id into v_user_id from public.referral_partner_applications where id=p_application_id and status='pending' for update;
 if not found then raise exception 'Pending referral application not found'; end if;
 if p_decision='approved' then perform private.admin_issue_partner_invite(v_user_id); end if;
 update public.referral_partner_applications set status=p_decision,reviewed_at=now(),reviewed_by=auth.uid() where id=p_application_id;
end $$;

create or replace function private.referral_team_assign(p_representative_id uuid,p_rate numeric)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_user uuid:=auth.uid(); v_slot smallint; v_code text; v_id uuid;
begin
 if v_user is null then raise exception 'Authentication required'; end if;
 if p_rate is null or p_rate<0 or p_rate>10 or p_rate<>round(p_rate,2) then raise exception 'Commission must be 0 to 10%%, max two decimal places'; end if;
 perform pg_advisory_xact_lock(82719312);
 if not exists(select 1 from private.referral_team_partners t join public.profiles p on p.id=t.partner_id where t.partner_id=v_user and p.referral_partner_status<>'suspended') then raise exception 'Active official partner required'; end if;
 if p_representative_id is null or p_representative_id=v_user or exists(select 1 from public.sole_market_admins where user_id=p_representative_id) or exists(select 1 from private.referral_team_partners where partner_id=p_representative_id) or exists(select 1 from private.referral_team_reps where representative_id=p_representative_id) then raise exception 'Account not eligible for representative assignment'; end if;
 if not exists(select 1 from auth.users u join public.profiles p on p.id=u.id where u.id=p_representative_id and u.email_confirmed_at is not null) then raise exception 'Confirmed registered account not found'; end if;
 select s into v_slot from generate_series(1,2) s where not exists(select 1 from private.referral_team_reps r where r.partner_id=v_user and r.slot=s) order by s limit 1;
 if v_slot is null then raise exception 'Both lifetime representative slots have already been used'; end if;
 v_code:='SMREP'||upper(replace(gen_random_uuid()::text,'-',''));
 insert into private.referral_team_reps(partner_id,representative_id,slot,code,rate) values(v_user,p_representative_id,v_slot,v_code,p_rate) returning id into v_id;
 return v_id;
end $$;
create or replace function private.referral_team_set_rep_rate(p_rep_id uuid,p_rate numeric)
returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or p_rate is null or p_rate<0 or p_rate>10 or p_rate<>round(p_rate,2) then raise exception 'Invalid rate or authentication'; end if;
 update private.referral_team_reps r set rate=p_rate
 where r.id=p_rep_id and r.partner_id=auth.uid()
 and exists(select 1 from public.profiles p where p.id=r.partner_id and p.referral_partner_status<>'suspended');
 if not found then raise exception 'Active representative assignment not found'; end if;
end $$;
create or replace function private.referral_team_set_status(p_partner_id uuid,p_status text)
returns void language plpgsql security definer set search_path='' as $$
begin
 if not private.is_sole_market_admin() then raise exception 'Admin MFA required'; end if;
 if p_status not in ('active','suspended') then raise exception 'Invalid status'; end if;
 update public.profiles p set referral_partner_status=p_status, referral_partner_status_note=null, referral_partner_grace_until=null
 where p.id=p_partner_id and exists(select 1 from private.referral_team_partners t where t.partner_id=p.id);
 if not found then raise exception 'Official partner not found'; end if;
end $$;

-- Signups are ordinary accounts; no automatic partner or representative privileges.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path='' as $$
declare v_code text; v_partner uuid; v_rep uuid;
begin
 v_code:=upper(trim(coalesce(new.raw_user_meta_data->>'referral_code','')));
 if v_code<>'' then
   select a.user_id into v_partner from public.sole_market_admins a join public.profiles p on p.id=a.user_id where upper(p.referral_code)=v_code limit 1;
   if not found then
     select r.partner_id,r.id into v_partner,v_rep from private.referral_team_reps r join public.profiles p on p.id=r.partner_id where r.code=v_code and p.referral_partner_status<>'suspended';
     if not found then
       select t.partner_id into v_partner from private.referral_team_partners t join public.profiles p on p.id=t.partner_id where upper(t.code)=v_code and p.referral_partner_status<>'suspended';
       if not found then raise exception 'Invalid or inactive invitation link'; end if;
     end if;
   end if;
   if v_partner=new.id then raise exception 'Self-referrals are not allowed'; end if;
 end if;
 insert into public.profiles (id,display_name,referred_by) values (new.id,coalesce(new.raw_user_meta_data->>'display_name',split_part(coalesce(new.email,''),'@',1)),v_partner) on conflict(id) do nothing;
 if v_rep is not null then insert into private.referral_team_attributions(member_id,rep_id) values(new.id,v_rep) on conflict(member_id) do nothing; end if;
 return new;
end $$;
revoke all on function public.handle_new_user() from public,anon,authenticated;

-- Existing subscription approval flow retained; commission is recorded once per approved monthly payment.
create or replace function private.admin_approve_subscription_payment(p_payment_id uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare
 v_payment public.subscription_payments%rowtype; v_subscription_id uuid; v_start timestamptz; v_expiry timestamptz;
 v_referrer_id uuid; v_expected_amount numeric(10,2); v_rep private.referral_team_reps%rowtype; v_commission_id uuid;
begin
 if not public.is_sole_market_admin() then raise exception 'Not authorized'; end if;
 select * into v_payment from public.subscription_payments where id=p_payment_id for update;
 if not found then raise exception 'Payment not found'; end if;
 if v_payment.status<>'pending' then raise exception 'Payment is not pending'; end if;
 select case v_payment.membership_tier when 'monthly' then monthly_price when 'silver' then silver_price when 'gold' then gold_price else null end into v_expected_amount from public.subscription_settings where id=1;
 if v_expected_amount is null or v_payment.amount<>v_expected_amount then raise exception 'Payment amount does not match selected membership plan'; end if;
 select greatest(now(),coalesce(max(expires_at),now())) into v_start from public.seller_subscriptions where seller_id=v_payment.seller_id and status='active' and expires_at>now();
 v_expiry:=v_start+interval '30 days';
 update public.seller_subscriptions set status='expired' where seller_id=v_payment.seller_id and status='active' and expires_at<=now();
 insert into public.seller_subscriptions(seller_id,status,started_at,expires_at,membership_tier) values(v_payment.seller_id,'active',v_start,v_expiry,v_payment.membership_tier) returning id into v_subscription_id;
 update public.subscription_payments set status='approved',subscription_id=v_subscription_id,reviewed_at=now(),reviewed_by=auth.uid(),rejection_reason=null,updated_at=now() where id=p_payment_id;
 select referred_by into v_referrer_id from public.profiles where id=v_payment.seller_id;
 if v_payment.membership_tier='monthly' and v_referrer_id is not null and v_referrer_id<>v_payment.seller_id
 and exists(select 1 from private.referral_team_partners t join public.profiles p on p.id=t.partner_id where t.partner_id=v_referrer_id and p.referral_partner_status<>'suspended') then
   perform pg_advisory_xact_lock(hashtextextended(v_referrer_id::text,0));
   insert into public.referral_commissions(referrer_id,referred_seller_id,payment_id,subscription_id,payment_amount,commission_rate,commission_amount)
   values(v_referrer_id,v_payment.seller_id,p_payment_id,v_subscription_id,v_payment.amount,10,round(v_payment.amount*10/100,2))
   on conflict(payment_id) do nothing returning id into v_commission_id;
   if v_commission_id is not null then
     select r.* into v_rep from private.referral_team_attributions a join private.referral_team_reps r on r.id=a.rep_id where a.member_id=v_payment.seller_id and r.partner_id=v_referrer_id;
     if found then insert into private.referral_team_shares(commission_id,rep_id,rate,amount) values(v_commission_id,v_rep.id,v_rep.rate,round(v_payment.amount*v_rep.rate/100,2)); end if;
   end if;
 end if;
 return v_subscription_id;
end $$;

-- Payout is entire 10% to official partner; existing payout history untouched.
create or replace function private.admin_mark_referral_period_paid(p_referrer_id uuid,p_period_start date,p_period_end date,p_gcash_reference text)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_gross numeric(12,2); v_payout_id uuid; v_ids uuid[];
begin
 if not private.is_sole_market_admin() then raise exception 'Admin MFA required'; end if;
 if p_period_start is null or p_period_end is null or p_period_end<p_period_start then raise exception 'Invalid payout period'; end if;
 if trim(coalesce(p_gcash_reference,''))='' then raise exception 'GCash reference required'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_referrer_id::text,0));
 select array_agg(id),coalesce(sum(commission_amount),0) into v_ids,v_gross from
 (select id,commission_amount from public.referral_commissions where referrer_id=p_referrer_id and payout_id is null
 and (created_at at time zone 'Asia/Manila')::date between p_period_start and p_period_end for update) eligible;
 if v_gross<100 then raise exception 'Minimum payout is PHP 100 in approved unpaid commissions'; end if;
 insert into public.referral_payouts(referrer_id,period_start,period_end,gross_commission,platform_fee_amount,net_amount,gcash_reference,paid_by)
 values(p_referrer_id,p_period_start,p_period_end,v_gross,0,v_gross,trim(p_gcash_reference),auth.uid()) returning id into v_payout_id;
 update public.referral_commissions set payout_id=v_payout_id where id=any(v_ids);
 return v_payout_id;
end $$;

create function private.referral_team_mark_owner_paid(p_referrer_id uuid,p_period_start date,p_period_end date,p_gcash_reference text,p_expected_amount numeric)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_actual numeric(12,2);
begin
 if not private.is_sole_market_admin() then raise exception 'Admin MFA required'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_referrer_id::text,0));
 -- Lock the same partner to serialize approval and payout; compare the exact recorded period.
 select coalesce(sum(commission_amount),0) into v_actual from public.referral_commissions
 where referrer_id=p_referrer_id and payout_id is null and (created_at at time zone 'Asia/Manila')::date between p_period_start and p_period_end;
 if v_actual is distinct from p_expected_amount then raise exception 'Payout balance changed. Refresh before recording.'; end if;
 return private.admin_mark_referral_period_paid(p_referrer_id,p_period_start,p_period_end,p_gcash_reference);
end $$;

-- Private proof bucket. Only paying partner, assigned representative and MFA admin can read recorded receipts.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('referral-team-proofs','referral-team-proofs',false,5242880,array['image/jpeg','image/png','image/webp','application/pdf']);
create function private.referral_team_can_read_proof(p_name text)
returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and (private.is_sole_market_admin() or split_part(p_name,'/',1)=auth.uid()::text or exists(
   select 1 from private.referral_team_rep_payouts p join private.referral_team_reps r on r.id=p.rep_id
   where p.proof_path=p_name and r.representative_id=auth.uid()));
$$;
create function private.referral_team_can_upload_proof(p_name text)
returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and split_part(p_name,'/',1)=auth.uid()::text and exists(
   select 1 from private.referral_team_reps r where r.partner_id=auth.uid() and r.id::text=split_part(p_name,'/',2));
$$;
create policy referral_team_proof_insert on storage.objects for insert to authenticated with check(bucket_id='referral-team-proofs' and private.referral_team_can_upload_proof(name));
create policy referral_team_proof_select on storage.objects for select to authenticated using(bucket_id='referral-team-proofs' and private.referral_team_can_read_proof(name));

create or replace function private.referral_team_record_rep_payout(p_rep_id uuid,p_reference text,p_proof_path text,p_expected_amount numeric)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_user uuid:=auth.uid(); v_amount numeric(12,2); v_id uuid; v_ids uuid[];
begin
 if v_user is null or not exists(select 1 from private.referral_team_reps where id=p_rep_id and partner_id=v_user) then raise exception 'Representative assignment not found'; end if;
 if length(trim(coalesce(p_reference,''))) not between 1 and 150 then raise exception 'Payment reference required'; end if;
 if split_part(p_proof_path,'/',1)<>v_user::text or split_part(p_proof_path,'/',2)<>p_rep_id::text or not exists(select 1 from storage.objects where bucket_id='referral-team-proofs' and name=p_proof_path) then raise exception 'Upload a valid payment receipt first'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_rep_id::text,1));
 select array_agg(commission_id),coalesce(sum(amount),0) into v_ids,v_amount from (
 select s.commission_id,s.amount from private.referral_team_shares s join public.referral_commissions c on c.id=s.commission_id
 where s.rep_id=p_rep_id and s.rep_payout_id is null and s.amount>0 and c.payout_id is not null for update of s) eligible;
 if v_amount<=0 then raise exception 'No funded unpaid representative commission'; end if;
 if v_amount is distinct from p_expected_amount then raise exception 'Balance changed; refresh and verify payment amount before recording'; end if;
 insert into private.referral_team_rep_payouts(rep_id,amount,reference,proof_path,paid_by) values(p_rep_id,v_amount,trim(p_reference),p_proof_path,v_user) returning id into v_id;
 update private.referral_team_shares set rep_payout_id=v_id where commission_id=any(v_ids);
 return v_id;
end $$;

-- Internal aggregate functions. Members' email addresses are only displayed to admin; team owners
-- see their assigned reps' identity and their own referred members' display names, not member emails.
create function private.referral_team_rep_data(p_rep_id uuid,p_admin boolean)
returns jsonb language sql stable security definer set search_path='' as $$
select jsonb_build_object(
 'id',r.id,'slot',r.slot,'representative_id',r.representative_id,'display_name',p.display_name,'email',case when p_admin or r.partner_id=auth.uid() or r.representative_id=auth.uid() then u.email else null end,
 'code',r.code,'rate',r.rate,'partner_id',r.partner_id,'partner_name',partner.display_name,
 'invites',(select count(*) from private.referral_team_attributions a where a.rep_id=r.id),
 'paid_subscribers',(select count(distinct c.referred_seller_id) from private.referral_team_shares s join public.referral_commissions c on c.id=s.commission_id where s.rep_id=r.id),
 'earned',coalesce((select sum(s.amount) from private.referral_team_shares s where s.rep_id=r.id),0),
 'awaiting_partner_funding',coalesce((select sum(s.amount) from private.referral_team_shares s join public.referral_commissions c on c.id=s.commission_id where s.rep_id=r.id and c.payout_id is null),0),
 'unpaid',coalesce((select sum(s.amount) from private.referral_team_shares s join public.referral_commissions c on c.id=s.commission_id where s.rep_id=r.id and c.payout_id is not null and s.rep_payout_id is null),0),
 'paid',coalesce((select sum(x.amount) from private.referral_team_rep_payouts x where x.rep_id=r.id),0),
 'members',coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'display_name',m.display_name,'registered_at',m.created_at,
 'paid',exists(select 1 from public.referral_commissions c where c.referred_seller_id=m.id and c.referrer_id=r.partner_id),
 'active',exists(select 1 from public.seller_subscriptions ss where ss.seller_id=m.id and ss.status='active' and ss.expires_at>now()))
 order by m.created_at desc) from private.referral_team_attributions a join public.profiles m on m.id=a.member_id where a.rep_id=r.id),'[]'::jsonb),
 'commissions',coalesce((select jsonb_agg(jsonb_build_object('id',s.commission_id,'rate',s.rate,'amount',s.amount,'created_at',c.created_at,'status',case when s.rep_payout_id is not null then 'Paid' when c.payout_id is not null then 'Awaiting representative payout' else 'Awaiting partner payout' end) order by c.created_at desc) from private.referral_team_shares s join public.referral_commissions c on c.id=s.commission_id where s.rep_id=r.id),'[]'::jsonb),
 'payouts',coalesce((select jsonb_agg(jsonb_build_object('id',x.id,'amount',x.amount,'reference',x.reference,'proof_path',x.proof_path,'paid_at',x.paid_at) order by x.paid_at desc) from private.referral_team_rep_payouts x where x.rep_id=r.id),'[]'::jsonb)
) from private.referral_team_reps r join public.profiles p on p.id=r.representative_id join auth.users u on u.id=p.id join public.profiles partner on partner.id=r.partner_id where r.id=p_rep_id;
$$;
create function private.referral_team_partner_data(p_partner_id uuid,p_admin boolean)
returns jsonb language sql stable security definer set search_path='' as $$
select jsonb_build_object(
 'user_id',p.id,'display_name',p.display_name,'email',case when p_admin then u.email else null end,
 'referral_code',t.code,'commission_rate',10,'status',p.referral_partner_status,
 'direct_referrals',(select count(*) from public.profiles m where m.referred_by=p.id and not exists(select 1 from private.referral_team_attributions a where a.member_id=m.id)),
 'total_referrals',(select count(*) from public.profiles m where m.referred_by=p.id),
 'paid_subscribers',(select count(distinct c.referred_seller_id) from public.referral_commissions c where c.referrer_id=p.id),
 'approved_commission',coalesce((select sum(c.commission_amount) from public.referral_commissions c where c.referrer_id=p.id and c.payout_id is null),0),
 'gross_commission',coalesce((select sum(c.commission_amount) from public.referral_commissions c where c.referrer_id=p.id),0),
 'paid_net_commission',coalesce((select sum(x.net_amount) from public.referral_payouts x where x.referrer_id=p.id),0),
 'representative_share',coalesce((select sum(s.amount) from private.referral_team_shares s join private.referral_team_reps r on r.id=s.rep_id where r.partner_id=p.id),0),
 'commissions',coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'member_name',m.display_name,'amount',c.commission_amount,'payment_amount',c.payment_amount,'day',(c.created_at at time zone 'Asia/Manila')::date,'paid',c.payout_id is not null,'representative_share',coalesce(s.amount,0)) order by c.created_at desc) from public.referral_commissions c left join private.referral_team_shares s on s.commission_id=c.id left join public.profiles m on m.id=c.referred_seller_id where c.referrer_id=p.id),'[]'::jsonb),

 'representatives',coalesce((select jsonb_agg(private.referral_team_rep_data(r.id,p_admin) order by r.slot) from private.referral_team_reps r where r.partner_id=p.id),'[]'::jsonb),
 'members',coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'display_name',m.display_name,'registered_at',m.created_at,
 'paid',exists(select 1 from public.referral_commissions c where c.referred_seller_id=m.id and c.referrer_id=p.id),
 'active',exists(select 1 from public.seller_subscriptions ss where ss.seller_id=m.id and ss.status='active' and ss.expires_at>now())) order by m.created_at desc)
 from public.profiles m where m.referred_by=p.id and not exists(select 1 from private.referral_team_attributions a where a.member_id=m.id)),'[]'::jsonb),
 'payouts',coalesce((select jsonb_agg(jsonb_build_object('id',x.id,'period_start',x.period_start,'period_end',x.period_end,'gross_commission',x.gross_commission,'platform_fee_amount',x.platform_fee_amount,'net_amount',x.net_amount,'gcash_reference',x.gcash_reference,'paid_at',x.paid_at) order by x.paid_at desc) from public.referral_payouts x where x.referrer_id=p.id),'[]'::jsonb)
) from private.referral_team_partners t join public.profiles p on p.id=t.partner_id join auth.users u on u.id=p.id where p.id=p_partner_id;
$$;
create function private.referral_team_my_dashboard()
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_user uuid:=auth.uid(); v_result jsonb; v_rep uuid;
begin
 if v_user is null then raise exception 'Authentication required'; end if;
 if exists(select 1 from private.referral_team_partners where partner_id=v_user) then return jsonb_build_object('role','partner','partner',private.referral_team_partner_data(v_user,false)); end if;
 select id into v_rep from private.referral_team_reps where representative_id=v_user;
 if found then return jsonb_build_object('role','representative','representative',private.referral_team_rep_data(v_rep,false)); end if;
 return jsonb_build_object('role','member');
end $$;
create function private.referral_team_admin_dashboard()
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if not private.is_sole_market_admin() then raise exception 'Admin MFA required'; end if;
 return coalesce((select jsonb_agg(private.referral_team_partner_data(t.partner_id,true) order by t.activated_at desc) from private.referral_team_partners t),'[]'::jsonb);
end $$;

-- Public RPCs are invoker wrappers; private implementation functions enforce auth and scope.
create function public.referral_team_mark_owner_paid(p_referrer_id uuid,p_period_start date,p_period_end date,p_gcash_reference text,p_expected_amount numeric) returns uuid language sql set search_path='' as $$select private.referral_team_mark_owner_paid(p_referrer_id,p_period_start,p_period_end,p_gcash_reference,p_expected_amount)$$;
create function public.referral_team_lookup_email(p_email text) returns jsonb language sql set search_path='' as $$select private.referral_team_lookup_email(p_email)$$;
create function public.referral_team_assign(p_representative_id uuid,p_rate numeric) returns uuid language sql set search_path='' as $$select private.referral_team_assign(p_representative_id,p_rate)$$;
create function public.referral_team_set_rep_rate(p_rep_id uuid,p_rate numeric) returns void language sql set search_path='' as $$select private.referral_team_set_rep_rate(p_rep_id,p_rate)$$;
create function public.referral_team_set_status(p_partner_id uuid,p_status text) returns void language sql set search_path='' as $$select private.referral_team_set_status(p_partner_id,p_status)$$;
create function public.referral_team_record_rep_payout(p_rep_id uuid,p_reference text,p_proof_path text,p_expected_amount numeric) returns uuid language sql set search_path='' as $$select private.referral_team_record_rep_payout(p_rep_id,p_reference,p_proof_path,p_expected_amount)$$;
create function public.referral_team_my_dashboard() returns jsonb language sql set search_path='' as $$select private.referral_team_my_dashboard()$$;
create function public.referral_team_admin_dashboard() returns jsonb language sql set search_path='' as $$select private.referral_team_admin_dashboard()$$;
-- Grant execute only to authenticated RPC callers, never to anonymous callers.
do $$
declare f record;
begin
 for f in select n.nspname,p.proname,pg_get_function_identity_arguments(p.oid) as args from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','private') and p.proname like 'referral_team_%'
 loop
   execute format('revoke all on function %I.%I(%s) from public,anon,authenticated',f.nspname,f.proname,f.args);
   if f.proname not in ('referral_team_rep_data','referral_team_partner_data') then
     execute format('grant execute on function %I.%I(%s) to authenticated',f.nspname,f.proname,f.args);
   end if;
 end loop;
end $$;
