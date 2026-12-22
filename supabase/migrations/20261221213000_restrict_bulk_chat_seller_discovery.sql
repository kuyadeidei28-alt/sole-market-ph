create or replace function public.list_bulk_chat_sellers()
returns table (id uuid, display_name text, avatar_url text)
language sql
stable
security definer
set search_path = public
as $$
  select p.id, p.display_name, p.avatar_url
  from public.profiles p
  where exists (
    select 1 from public.bulk_supplier_applications a
    join public.seller_verifications v on v.seller_id=a.applicant_id
    where a.applicant_id=p.id and a.status='approved' and v.status='verified'
  )
  and exists (
    select 1 from public.bulk_supplier_applications mine
    join public.seller_verifications mine_v on mine_v.seller_id=mine.applicant_id
    where mine.applicant_id=(select auth.uid())
      and mine.status='approved' and mine_v.status='verified'
  )
  order by p.display_name;
$$;
revoke all on function public.list_bulk_chat_sellers() from public, anon;
grant execute on function public.list_bulk_chat_sellers() to authenticated;