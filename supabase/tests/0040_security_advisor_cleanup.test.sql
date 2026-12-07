begin;
select plan(6);

select has_index(
  'public',
  'family_invitations',
  'family_invitations_one_pending',
  'the original pending invitation uniqueness index remains'
);
select ok(
  not exists (
    select 1 from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname = 'family_invitations_one_pending_per_email'
      and c.relkind = 'i'
  ),
  'the duplicate pending invitation index is removed'
);
select is(
  (select count(*)::integer from pg_policies
   where schemaname = 'public'
     and tablename = 'system_settings'
     and cmd = 'SELECT'
     and roles @> array['authenticated']::name[]),
  1,
  'authenticated users have one SELECT policy on system_settings'
);
select is(
  (select count(*)::integer from pg_policies
   where schemaname = 'public'
     and tablename = 'system_settings'
     and cmd = 'SELECT'
     and roles @> array['anon']::name[]),
  1,
  'anonymous users have one SELECT policy on system_settings'
);
select ok(
  exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'system_settings'
      and policyname = 'settings_select'
      and qual like '%payments_enabled%'
      and qual like '%is_platform_admin%'
  ),
  'authenticated policy allows the public flag and platform admins'
);
select ok(
  exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'system_settings'
      and policyname = 'system_settings_public_config_select'
      and roles @> array['anon']::name[]
      and qual like '%payments_enabled%'
  ),
  'anonymous policy exposes only the payments flag'
);

select * from finish();
rollback;
