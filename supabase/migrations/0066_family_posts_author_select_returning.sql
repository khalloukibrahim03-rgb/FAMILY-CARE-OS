-- 0066_family_posts_author_select_returning.sql
-- INSERT ... RETURNING (what PostgREST's insert().select() issues) evaluates the
-- SELECT policy against the new row. app.can_view_post() is a STABLE function
-- that re-reads family_posts by id with the statement snapshot, so it cannot see
-- the row being inserted and the whole insert failed with an RLS violation.
-- Authors can always view their own posts (same rule as the function's last
-- branch), so add that check directly on the row to the SELECT policy.

drop policy if exists posts_select on public.family_posts;
create policy posts_select on public.family_posts
  for select using (
    author_id = (select auth.uid())
    or app.can_view_post(id)
  );
