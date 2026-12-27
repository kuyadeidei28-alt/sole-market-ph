-- Secure buyer-to-seller messaging using the existing participant-scoped direct chat tables.
-- Existing Sole Talk supplier conversations remain unchanged.
create or replace function public.start_marketplace_direct_conversation(p_seller_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'You must be logged in.'; end if;
  if p_seller_id is null or p_seller_id = auth.uid() then raise exception 'Choose a valid seller.'; end if;
  if not exists (select 1 from public.products p where p.seller_id = p_seller_id and p.status = 'approved') then
    raise exception 'This seller does not have an active marketplace listing.';
  end if;
  return public.start_direct_conversation(p_seller_id);
end;
$$;
revoke all on function public.start_marketplace_direct_conversation(uuid) from public, anon;
grant execute on function public.start_marketplace_direct_conversation(uuid) to authenticated;

create or replace function public.list_marketplace_direct_conversations()
returns table (conversation_id uuid, peer_id uuid, display_name text, avatar_url text, last_message text, updated_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select c.id, peer.user_id, coalesce(nullif(trim(p.display_name), ''), 'SOLE MARKET PH Member'),
         p.avatar_url, latest.body, coalesce(latest.created_at, c.created_at)
  from public.direct_conversations c
  join public.direct_conversation_members mine on mine.conversation_id = c.id and mine.user_id = auth.uid()
  join public.direct_conversation_members peer on peer.conversation_id = c.id and peer.user_id <> auth.uid()
  left join public.profiles p on p.id = peer.user_id
  left join lateral (
    select m.body, m.created_at from public.direct_messages m
    where m.conversation_id = c.id order by m.created_at desc limit 1
  ) latest on true
  where auth.uid() is not null
  order by coalesce(latest.created_at, c.created_at) desc;
$$;
revoke all on function public.list_marketplace_direct_conversations() from public, anon;
grant execute on function public.list_marketplace_direct_conversations() to authenticated;
