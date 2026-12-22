create table if not exists public.bulk_chat_conversations (
  id uuid primary key default gen_random_uuid(),
  participant_one uuid not null references auth.users(id) on delete cascade,
  participant_two uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint bulk_chat_distinct_participants check (participant_one <> participant_two),
  constraint bulk_chat_canonical_participants check (participant_one < participant_two),
  unique (participant_one, participant_two)
);
create index if not exists bulk_chat_conversations_participant_one_idx on public.bulk_chat_conversations(participant_one, updated_at desc);
create index if not exists bulk_chat_conversations_participant_two_idx on public.bulk_chat_conversations(participant_two, updated_at desc);

create table if not exists public.bulk_chat_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.bulk_chat_conversations(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  recipient_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 4000),
  created_at timestamptz not null default now(),
  read_at timestamptz,
  constraint bulk_chat_distinct_sender_recipient check (sender_id <> recipient_id)
);
create index if not exists bulk_chat_messages_conversation_idx on public.bulk_chat_messages(conversation_id, created_at asc);
create index if not exists bulk_chat_messages_unread_idx on public.bulk_chat_messages(recipient_id, read_at) where read_at is null;

alter table public.bulk_chat_conversations enable row level security;
alter table public.bulk_chat_messages enable row level security;

drop policy if exists "Approved suppliers can view own bulk chat conversations" on public.bulk_chat_conversations;
create policy "Approved suppliers can view own bulk chat conversations"
on public.bulk_chat_conversations for select to authenticated
using (
  (select auth.uid()) in (participant_one, participant_two)
  and exists (select 1 from public.bulk_supplier_applications a join public.seller_verifications v on v.seller_id=a.applicant_id
    where a.applicant_id=(select auth.uid()) and a.status='approved' and v.status='verified')
);

drop policy if exists "Approved suppliers can start bulk chats" on public.bulk_chat_conversations;
create policy "Approved suppliers can start bulk chats"
on public.bulk_chat_conversations for insert to authenticated
with check (
  participant_one < participant_two and participant_one <> participant_two
  and (select auth.uid()) in (participant_one, participant_two)
  and exists (select 1 from public.bulk_supplier_applications a join public.seller_verifications v on v.seller_id=a.applicant_id
    where a.applicant_id=(select auth.uid()) and a.status='approved' and v.status='verified')
  and exists (select 1 from public.bulk_supplier_applications a join public.seller_verifications v on v.seller_id=a.applicant_id
    where a.applicant_id=case when participant_one=(select auth.uid()) then participant_two else participant_one end
      and a.status='approved' and v.status='verified')
);

drop policy if exists "Participants can update bulk chat conversations" on public.bulk_chat_conversations;
create policy "Participants can update bulk chat conversations"
on public.bulk_chat_conversations for update to authenticated
using ((select auth.uid()) in (participant_one,participant_two))
with check ((select auth.uid()) in (participant_one,participant_two));

drop policy if exists "Participants can read bulk chat messages" on public.bulk_chat_messages;
create policy "Participants can read bulk chat messages"
on public.bulk_chat_messages for select to authenticated
using (
  exists (select 1 from public.bulk_chat_conversations c
    where c.id=conversation_id and (select auth.uid()) in (c.participant_one,c.participant_two))
);

drop policy if exists "Approved suppliers can send bulk chat messages" on public.bulk_chat_messages;
create policy "Approved suppliers can send bulk chat messages"
on public.bulk_chat_messages for insert to authenticated
with check (
  sender_id=(select auth.uid())
  and exists (select 1 from public.bulk_chat_conversations c
    where c.id=conversation_id and sender_id in (c.participant_one,c.participant_two)
      and recipient_id in (c.participant_one,c.participant_two) and sender_id<>recipient_id)
  and exists (select 1 from public.bulk_supplier_applications a join public.seller_verifications v on v.seller_id=a.applicant_id
    where a.applicant_id=sender_id and a.status='approved' and v.status='verified')
);

drop policy if exists "Recipients can mark bulk chat messages read" on public.bulk_chat_messages;
create policy "Recipients can mark bulk chat messages read"
on public.bulk_chat_messages for update to authenticated
using (recipient_id=(select auth.uid()))
with check (recipient_id=(select auth.uid()) and read_at is not null);

grant select, insert, update on public.bulk_chat_conversations to authenticated;
grant select, insert, update on public.bulk_chat_messages to authenticated;

create or replace function public.list_bulk_chat_sellers()
returns table (id uuid, display_name text, avatar_url text)
language sql
stable
security definer
set search_path = public
as $$
  select p.id, p.display_name, p.avatar_url
  from public.profiles p
  where exists (select 1 from public.bulk_supplier_applications a
    join public.seller_verifications v on v.seller_id=a.applicant_id
    where a.applicant_id=p.id and a.status='approved' and v.status='verified')
    and (select auth.uid()) is not null
  order by p.display_name;
$$;
revoke all on function public.list_bulk_chat_sellers() from public, anon;
grant execute on function public.list_bulk_chat_sellers() to authenticated;

do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='bulk_chat_messages') then
    alter publication supabase_realtime add table public.bulk_chat_messages;
  end if;
end $$;
