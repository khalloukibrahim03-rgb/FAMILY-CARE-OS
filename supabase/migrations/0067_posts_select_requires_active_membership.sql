-- 0067_posts_select_requires_active_membership.sql
-- 0066 added a direct author branch to make INSERT ... RETURNING work.
-- Keep that behavior for current members, but do not let a former member
-- continue reading posts after their family membership is removed.
drop policy if exists posts_select on public.family_posts;
create policy posts_select on public.family_posts
  for select using (
    app.is_family_member(family_id)
    and (
      author_id = (select auth.uid())
      or app.can_view_post(id)
    )
  );
