create or replace function public.get_community_post_reaction_summary(p_post_id uuid)
returns table(reaction text,reaction_count bigint,reacted_by_me boolean)
language sql stable security invoker set search_path=''
as $$
 select r.reaction,count(c.user_id)::bigint,coalesce(bool_or(c.user_id=(select auth.uid())),false)
 from (values ('like'),('love'),('fire'),('haha'),('wow'),('clap')) as r(reaction)
 left join public.community_post_reactions c on c.post_id=p_post_id and c.reaction=r.reaction
 where exists(select 1 from public.community_posts p where p.id=p_post_id and p.status='published')
 group by r.reaction order by r.reaction;
$$;
revoke all on function public.get_community_post_reaction_summary(uuid) from public;
grant execute on function public.get_community_post_reaction_summary(uuid) to anon,authenticated;