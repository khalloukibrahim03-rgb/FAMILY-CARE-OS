-- 0059_rls_initplan_and_index_cleanup.sql
-- Evaluate JWT helper functions once per statement instead of once per row,
-- remove a duplicate partial unique index, and avoid overlapping permissive
-- SELECT policies on system_settings.

do $migration$
declare
  policy_row record;
  policy_roles text;
  policy_qual text;
  policy_check text;
  create_sql text;
begin
  for policy_row in
    select schemaname, tablename, policyname, roles, cmd, permissive, qual, with_check
    from pg_catalog.pg_policies
    where schemaname = 'public'
      and (
        coalesce(qual, '') ~* 'auth\.(uid|email|role)\s*\('
        or coalesce(with_check, '') ~* 'auth\.(uid|email|role)\s*\('
      )
  loop
    policy_roles := pg_catalog.array_to_string(policy_row.roles, ', ');
    policy_qual := case
      when policy_row.qual is null then null
      else pg_catalog.replace(
        pg_catalog.replace(
          pg_catalog.replace(policy_row.qual, 'auth.uid()', '(select auth.uid())'),
          'auth.email()', '(select auth.email())'
        ),
        'auth.role()', '(select auth.role())'
      )
    end;
    policy_check := case
      when policy_row.with_check is null then null
      else pg_catalog.replace(
        pg_catalog.replace(
          pg_catalog.replace(policy_row.with_check, 'auth.uid()', '(select auth.uid())'),
          'auth.email()', '(select auth.email())'
        ),
        'auth.role()', '(select auth.role())'
      )
    end;

    execute pg_catalog.format(
      'drop policy %I on %I.%I',
      policy_row.policyname,
      policy_row.schemaname,
      policy_row.tablename
    );

    create_sql := pg_catalog.format(
      'create policy %I on %I.%I as %s for %s to %s',
      policy_row.policyname,
      policy_row.schemaname,
      policy_row.tablename,
      policy_row.permissive,
      policy_row.cmd,
      policy_roles
    );
    if policy_qual is not null then
      create_sql := create_sql || pg_catalog.format(' using (%s)', policy_qual);
    end if;
    if policy_check is not null then
      create_sql := create_sql || pg_catalog.format(' with check (%s)', policy_check);
    end if;

    execute create_sql;
  end loop;
end
$migration$;

-- 0028 added a second index with the same columns and predicate as the
-- original 0003 index. Keep the newer, explicitly named invariant index.
drop index if exists public.family_invitations_one_pending;

-- Anonymous users may read only the public feature flag. Authenticated users
-- use one combined policy for the public flag and platform-admin settings.
drop policy if exists system_settings_public_config_select on public.system_settings;
create policy system_settings_public_config_select
  on public.system_settings
  for select
  to anon
  using (key = 'payments_enabled');

drop policy if exists settings_select on public.system_settings;
create policy settings_select
  on public.system_settings
  for select
  to authenticated
  using (key = 'payments_enabled' or app.is_platform_admin());
