begin;
select plan(4);

select ok(
  (
    select with_check ilike '%select auth.uid()%'
    from pg_catalog.pg_policies
    where schemaname = 'public'
      and tablename = 'app_ratings'
      and policyname = 'app_ratings_insert'
  ),
  'public RLS JWT user checks use an initplan'
);

select ok(
  (
    select qual ilike '%select auth.email()%'
    from pg_catalog.pg_policies
    where schemaname = 'public'
      and tablename = 'family_invitations'
      and policyname = 'invitations_select'
  ),
  'public RLS email checks use an initplan'
);

select ok(
  (
    select with_check ilike '%select auth.uid()%'
    from pg_catalog.pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'avatars_insert'
  ),
  'Storage RLS JWT user checks use an initplan'
);

select is(
  (
    select count(*)::int
    from pg_catalog.pg_policies
    where schemaname in ('public', 'storage')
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
  'no public or Storage RLS policy leaves JWT helper calls unwrapped'
);

select * from finish();
rollback;
