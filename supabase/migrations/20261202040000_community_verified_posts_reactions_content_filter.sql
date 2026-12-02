create table public.community_post_reactions (
 id uuid primary key default gen_random_uuid(),
 post_id uuid not null references public.community_posts(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 reaction text not null check (reaction in ('like','love','fire','haha','wow','clap')),
 created_at timestamptz not null default now(),
 constraint community_post_reactions_one_per_user unique(post_id,user_id)
);
create index community_post_reactions_post_idx on public.community_post_reactions(post_id);
alter table public.community_post_reactions enable row level security;
create policy "Public can read reactions on published posts" on public.community_post_reactions for select to anon,authenticated using (exists(select 1 from public.community_posts p where p.id=post_id and p.status='published'));
revoke all on public.community_post_reactions from anon,authenticated;
grant select on public.community_post_reactions to anon,authenticated;

create or replace function public.community_text_is_blocked(p_text text)
returns boolean language sql immutable security definer set search_path=''
as $$
 with tokens as (
  select regexp_split_to_table(regexp_replace(translate(lower(coalesce(p_text,'')), '013457@$', 'oieasta '), '[^a-z0-9]+',' ','g'),' ') token
 )
 select exists(select 1 from tokens where token=any(array[
 'fuck','fucking','fucker','motherfucker','shit','bullshit','bitch','bitches','asshole','bastard','dick','pussy','cunt','slut','whore','nigger','nigga',
 'puta','putangina','putang','tangina','tanginamo','gago','gaga','bobo','tanga','tarantado','ulol','leche','lintik','hinayupak','hindot','kantot','pakyu','puke','bayag','burat','iyot','jakol','pakshet','punyeta'
 ]));
$$;
revoke all on function public.community_text_is_blocked(text) from public,anon,authenticated;

create or replace function public.create_community_post(p_category text,p_body text)
returns public.community_posts language plpgsql security definer set search_path=''
as $$
declare v_uid uuid:=auth.uid(); v_body text:=trim(coalesce(p_body,'')); v_name text; v_post public.community_posts;
begin
 if v_uid is null then raise exception 'Please log in to post.'; end if;
 if p_category not in ('meme','sneaker','random','reseller') then raise exception 'Choose a valid category.'; end if;
 if char_length(v_body)<1 or char_length(v_body)>1000 then raise exception 'Posts must be 1 to 1,000 characters.'; end if;
 if public.community_text_is_blocked(v_body) then raise exception 'Your post contains language that is not allowed. Please edit it and try again.'; end if;
 if not exists(select 1 from public.seller_verifications sv where sv.seller_id=v_uid and sv.status='verified') then raise exception 'Posting is reserved for Verified Sellers. Complete seller verification first.'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_uid::text,0));
 if exists(select 1 from public.community_posts where author_id=v_uid and created_at>now()-interval '60 seconds') then raise exception 'Please wait 60 seconds before posting again.'; end if;
 if (select count(*) from public.community_posts where author_id=v_uid and created_at>now()-interval '24 hours')>=20 then raise exception 'Daily post limit reached (20 posts per 24 hours).'; end if;
 select coalesce(nullif(trim(display_name),''),'Sneakerhead') into v_name from public.profiles where id=v_uid;
 insert into public.community_posts(author_id,author_name,category,body) values(v_uid,coalesce(v_name,'Sneakerhead'),p_category,v_body) returning * into v_post;
 return v_post;
end $$;

create or replace function public.create_community_comment(p_post_id uuid,p_body text)
returns public.community_comments language plpgsql security definer set search_path=''
as $$
declare v_uid uuid:=auth.uid(); v_body text:=trim(coalesce(p_body,'')); v_name text; v_comment public.community_comments;
begin
 if v_uid is null then raise exception 'Please log in to comment.'; end if;
 if char_length(v_body)<1 or char_length(v_body)>500 then raise exception 'Comments must be 1 to 500 characters.'; end if;
 if public.community_text_is_blocked(v_body) then raise exception 'Your comment contains language that is not allowed. Please edit it and try again.'; end if;
 if not exists(select 1 from public.community_posts where id=p_post_id and status='published') then raise exception 'This post is no longer available.'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_uid::text,0));
 if exists(select 1 from public.community_comments where author_id=v_uid and created_at>now()-interval '10 seconds') then raise exception 'Please wait 10 seconds before commenting again.'; end if;
 if (select count(*) from public.community_comments where author_id=v_uid and created_at>now()-interval '24 hours')>=100 then raise exception 'Daily comment limit reached (100 comments per 24 hours).'; end if;
 select coalesce(nullif(trim(display_name),''),'Sneakerhead') into v_name from public.profiles where id=v_uid;
 insert into public.community_comments(post_id,author_id,author_name,body) values(p_post_id,v_uid,coalesce(v_name,'Sneakerhead'),v_body) returning * into v_comment;
 return v_comment;
end $$;

create or replace function public.set_community_post_reaction(p_post_id uuid,p_reaction text)
returns text language plpgsql security definer set search_path=''
as $$
declare v_uid uuid:=auth.uid(); v_existing text;
begin
 if v_uid is null then raise exception 'Please log in to react.'; end if;
 if p_reaction not in ('like','love','fire','haha','wow','clap') then raise exception 'Invalid reaction.'; end if;
 if not exists(select 1 from public.community_posts where id=p_post_id and status='published') then raise exception 'This post is no longer available.'; end if;
 select reaction into v_existing from public.community_post_reactions where post_id=p_post_id and user_id=v_uid;
 if v_existing=p_reaction then delete from public.community_post_reactions where post_id=p_post_id and user_id=v_uid; return null; end if;
 insert into public.community_post_reactions(post_id,user_id,reaction) values(p_post_id,v_uid,p_reaction)
 on conflict(post_id,user_id) do update set reaction=excluded.reaction,created_at=now();
 return p_reaction;
end $$;

create or replace function public.get_community_post_reaction_summary(p_post_id uuid)
returns table(reaction text,reaction_count bigint,reacted_by_me boolean)
language sql stable security definer set search_path=''
as $$
 select r.reaction,count(c.user_id)::bigint,coalesce(bool_or(c.user_id=(select auth.uid())),false)
 from (values ('like'),('love'),('fire'),('haha'),('wow'),('clap')) as r(reaction)
 left join public.community_post_reactions c on c.post_id=p_post_id and c.reaction=r.reaction
 where exists(select 1 from public.community_posts p where p.id=p_post_id and p.status='published')
 group by r.reaction order by r.reaction;
$$;
revoke all on function public.set_community_post_reaction(uuid,text) from public,anon;
grant execute on function public.set_community_post_reaction(uuid,text) to authenticated;
revoke all on function public.get_community_post_reaction_summary(uuid) from public;
grant execute on function public.get_community_post_reaction_summary(uuid) to anon,authenticated;
revoke all on function public.create_community_post(text,text) from public,anon;
revoke all on function public.create_community_comment(uuid,text) from public,anon;
grant execute on function public.create_community_post(text,text) to authenticated;
grant execute on function public.create_community_comment(uuid,text) to authenticated;