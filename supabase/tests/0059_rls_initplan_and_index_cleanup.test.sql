begin;
select plan(8);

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

select ok(
  to_regclass('public.family_invitations_one_pending') is null,
  'the redundant pending-invitation index is removed'
);

select ok(
  to_regclass('public.family_invitations_one_pending_per_email') is not null,
  'the pending-invitation uniqueness invariant remains indexed'
);

select is(
  (
    select count(*)::int
    from pg_catalog.pg_policies
    where schemaname = 'public'
      and tablename = 'system_settings'
      and cmd = 'SELECT'
      and roles @> array['authenticated']::name[]
  ),
  1,
  'authenticated users have one combined system-settings SELECT policy'
);

select ok(
  (
    select roles = array['anon']::name[]
      and qual ilike '%payments_enabled%'
    from pg_catalog.pg_policies
    where schemaname = 'public'
      and tablename = 'system_settings'
      and policyname = 'system_settings_public_config_select'
  ),
  'anonymous users retain access only to the public config row'
);

select ok(
  (
    select qual ilike '%payments_enabled%'
      and qual ilike '%app.is_platform_admin()%'
    from pg_catalog.pg_policies
    where schemaname = 'public'
      and tablename = 'system_settings'
      and policyname = 'settings_select'
  ),
  'authenticated admins retain access to private system settings'
);

select * from finish();
rollback;
