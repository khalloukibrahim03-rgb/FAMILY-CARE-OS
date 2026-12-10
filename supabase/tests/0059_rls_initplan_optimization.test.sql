begin;
select plan(6);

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
        pg_catalog.regexp_replace(
          coalesce(qual, ''),
          '\([[:space:]]*select[[:space:]]+auth\.(uid|email|role)[[:space:]]*\([[:space:]]*\)([[:space:]]+as[[:space:]]+[a-z_][a-z0-9_]*)?[[:space:]]*\)',
          '',
          'gi'
        ) ~* 'auth\.(uid|email|role)[[:space:]]*\('
        or pg_catalog.regexp_replace(
          coalesce(with_check, ''),
          '\([[:space:]]*select[[:space:]]+auth\.(uid|email|role)[[:space:]]*\([[:space:]]*\)([[:space:]]+as[[:space:]]+[a-z_][a-z0-9_]*)?[[:space:]]*\)',
          '',
          'gi'
        ) ~* 'auth\.(uid|email|role)[[:space:]]*\('
      )
  ),
  0,
  'no public or Storage RLS policy leaves JWT helper calls unwrapped, including mixed expressions'
);
select is(
  (
    select count(*)::int
    from pg_catalog.pg_policies
    where schemaname in ('public', 'storage')
      and (
        coalesce(qual, '') ~* '\(\s*select\s+\(\s*select\s+auth\.(uid|email|role)'
        or coalesce(with_check, '') ~* '\(\s*select\s+\(\s*select\s+auth\.(uid|email|role)'
      )
  ),
  0,
  'JWT helper initplans are not accidentally nested'
);

select ok(
  (
    select count(*) > 0
    from pg_catalog.pg_policies
    where schemaname in ('public', 'storage')
      and (
        coalesce(qual, '') ~* '\([[:space:]]*select[[:space:]]+auth\.(uid|email|role)[[:space:]]*\([[:space:]]*\)([[:space:]]+as[[:space:]]+[a-z_][a-z0-9_]*)?[[:space:]]*\)'
        or coalesce(with_check, '') ~* '\([[:space:]]*select[[:space:]]+auth\.(uid|email|role)[[:space:]]*\([[:space:]]*\)([[:space:]]+as[[:space:]]+[a-z_][a-z0-9_]*)?[[:space:]]*\)'
      )
  ),
  'public and Storage policies retain canonical initplan expressions'
);

select * from finish();
rollback;
