begin;
select plan(3);

select ok(
  (
    select with_check ilike '%select auth.uid()%'
    from pg_catalog.pg_policies
    where schemaname = 'public'
      and tablename = 'app_ratings'
      and policyname = 'app_ratings_insert'
  ),
  'RLS JWT user checks use an initplan'
);

select ok(
  (
    select qual ilike '%select auth.email()%'
    from pg_catalog.pg_policies
    where schemaname = 'public'
      and tablename = 'family_invitations'
      and policyname = 'invitations_select'
  ),
  'RLS email checks use an initplan'
);

select is(
  (
    select count(*)::int
    from pg_catalog.pg_policies
    where schemaname = 'public'
      and (
        (
          coalesce(qual, '') ~* 'auth\.(uid|email|role)\s*\('
          and coalesce(qual, '') !~* '\(\s*select\s+auth\.(uid|email|role)\s*\('
        )
        or (
          coalesce(with_check, '') ~* 'auth\.(uid|email|role)\s*\('
          and coalesce(with_check, '') !~* '\(\s*select\s+auth\.(uid|email|role)\s*\('
        )
      )
  ),
  0,
  'no public RLS policy leaves JWT helper calls unwrapped'
);

select * from finish();
rollback;
