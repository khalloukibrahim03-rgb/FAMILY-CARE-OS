-- 0055_atomic_council_reactions.sql
-- Serialize each user's toggle for a given post/reaction.
create or replace function public.toggle_post_reaction(p_post_id uuid, p_reaction text)
returns boolean
language plpgsql security definer
set search_path = pg_catalog, public, app
as $$
declare
  v_user_id uuid := auth.uid();
  v_exists boolean;
begin
  if v_user_id is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;
  if p_reaction not in ('like', 'love', 'celebrate') then
    raise exception 'unsupported reaction' using errcode = '23514';
  end if;
  if not app.can_view_post(p_post_id) then
    raise exception 'post not found or not visible' using errcode = '42501';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_post_id::text || ':' || v_user_id::text || ':' || p_reaction, 0)
  );

  select exists (
    select 1 from public.post_reactions
    where post_id = p_post_id and user_id = v_user_id and reaction = p_reaction
  ) into v_exists;

  if v_exists then
    delete from public.post_reactions
    where post_id = p_post_id and user_id = v_user_id and reaction = p_reaction;
    return false;
  end if;

  insert into public.post_reactions (post_id, user_id, reaction)
  values (p_post_id, v_user_id, p_reaction);
  return true;
end;
$$;

revoke all on function public.toggle_post_reaction(uuid, text) from public, anon;
grant execute on function public.toggle_post_reaction(uuid, text) to authenticated;
