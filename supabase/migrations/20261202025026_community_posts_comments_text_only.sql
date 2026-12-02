create table public.community_posts (
 id uuid primary key default gen_random_uuid(),
 author_id uuid not null references auth.users(id) on delete cascade,
 author_name text not null default 'Sneakerhead',
 category text not null check (category in ('meme','sneaker','random','reseller')),
 body text not null check (char_length(trim(body)) between 1 and 1000),
 status text not null default 'published' check (status in ('published','hidden')),
 created_at timestamptz not null default now()
);
create index community_posts_feed_idx on public.community_posts(category,created_at desc) where status='published';
create index community_posts_author_created_idx on public.community_posts(author_id,created_at desc);
create table public.community_comments (
 id uuid primary key default gen_random_uuid(),
 post_id uuid not null references public.community_posts(id) on delete cascade,
 author_id uuid not null references auth.users(id) on delete cascade,
 author_name text not null default 'Sneakerhead',
 body text not null check (char_length(trim(body)) between 1 and 500),
 created_at timestamptz not null default now()
);
create index community_comments_post_created_idx on public.community_comments(post_id,created_at asc);
create index community_comments_author_created_idx on public.community_comments(author_id,created_at desc);
alter table public.community_posts enable row level security;
alter table public.community_comments enable row level security;
create policy "Anyone can read published community posts" on public.community_posts for select to anon,authenticated using (status='published' or author_id=(select auth.uid()));
create policy "Anyone can read community comments" on public.community_comments for select to anon,authenticated using (exists(select 1 from public.community_posts p where p.id=post_id and p.status='published'));
create policy "Authors can delete own community posts" on public.community_posts for delete to authenticated using (author_id=(select auth.uid()));
create policy "Authors can delete own community comments" on public.community_comments for delete to authenticated using (author_id=(select auth.uid()));
revoke insert,update on public.community_posts from anon,authenticated;
revoke insert,update on public.community_comments from anon,authenticated;
grant select on public.community_posts,public.community_comments to anon,authenticated;
grant delete on public.community_posts,public.community_comments to authenticated;
create or replace function public.create_community_post(p_category text,p_body text)
returns public.community_posts language plpgsql security definer set search_path=''
as $$
declare v_uid uuid:=auth.uid(); v_body text:=trim(coalesce(p_body,'')); v_name text; v_post public.community_posts;
begin
 if v_uid is null then raise exception 'Please log in to post.'; end if;
 if p_category not in ('meme','sneaker','random','reseller') then raise exception 'Choose a valid category.'; end if;
 if char_length(v_body)<1 or char_length(v_body)>1000 then raise exception 'Posts must be 1 to 1,000 characters.'; end if;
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
 if not exists(select 1 from public.community_posts where id=p_post_id and status='published') then raise exception 'This post is no longer available.'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_uid::text,0));
 if exists(select 1 from public.community_comments where author_id=v_uid and created_at>now()-interval '10 seconds') then raise exception 'Please wait 10 seconds before commenting again.'; end if;
 if (select count(*) from public.community_comments where author_id=v_uid and created_at>now()-interval '24 hours')>=100 then raise exception 'Daily comment limit reached (100 comments per 24 hours).'; end if;
 select coalesce(nullif(trim(display_name),''),'Sneakerhead') into v_name from public.profiles where id=v_uid;
 insert into public.community_comments(post_id,author_id,author_name,body) values(p_post_id,v_uid,coalesce(v_name,'Sneakerhead'),v_body) returning * into v_comment;
 return v_comment;
end $$;
revoke all on function public.create_community_post(text,text) from public,anon;
revoke all on function public.create_community_comment(uuid,text) from public,anon;
grant execute on function public.create_community_post(text,text) to authenticated;
grant execute on function public.create_community_comment(uuid,text) to authenticated;
