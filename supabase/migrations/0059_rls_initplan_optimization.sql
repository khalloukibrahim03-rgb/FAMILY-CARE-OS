-- 0059_rls_initplan_optimization.sql
-- Wrap stable JWT helper calls in public and Storage RLS policies in scalar
-- subqueries so PostgreSQL can cache them as initplans instead of re-evaluating
-- them for every row. Preserve policy metadata and fail closed if any policy
-- is lost or changed beyond its USING / WITH CHECK expressions.

do $migration$
declare
  policy_row record;
  policy_roles text;
  policy_qual text;
  policy_check text;
  create_sql text;
begin
  -- Snapshot every policy's identity and non-expression metadata in scope.
  create temporary table _0059_policy_metadata on commit drop as
  select schemaname, tablename, policyname, roles, cmd, permissive
  from pg_catalog.pg_policies
  where schemaname in ('public', 'storage');

  for policy_row in
    select schemaname, tablename, policyname, roles, cmd, permissive, qual, with_check
    from pg_catalog.pg_policies
    where schemaname in ('public', 'storage')
      and (
        coalesce(qual, '') ~* 'auth\.(uid|email|role)\s*\('
        or coalesce(with_check, '') ~* 'auth\.(uid|email|role)\s*\('
      )
  loop
    policy_roles := pg_catalog.array_to_string(policy_row.roles, ', ');

    -- Use the same whitespace-tolerant grammar as the selector. The capture
    -- group preserves the helper name while normalizing its call to initplan
    -- form. PostgreSQL's pg_policies output uses lowercase auth helper names.
    policy_qual := case
      when policy_row.qual is null then null
      else pg_catalog.regexp_replace(
        policy_row.qual,
        'auth\.(uid|email|role)[[:space:]]*\([[:space:]]*\)',
        '(select auth.\1())',
        'gi'
      )
    end;
    policy_check := case
      when policy_row.with_check is null then null
      else pg_catalog.regexp_replace(
        policy_row.with_check,
        'auth\.(uid|email|role)[[:space:]]*\([[:space:]]*\)',
        '(select auth.\1())',
        'gi'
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

  -- Fail the migration if any policy was lost or its identity / role / command /
  -- permissive mode changed. The only intended changes are the helper wrappers
  -- inside USING and WITH CHECK expressions.
  if exists (
    (
      select schemaname, tablename, policyname, roles, cmd, permissive
      from _0059_policy_metadata
      except
      select schemaname, tablename, policyname, roles, cmd, permissive
      from pg_catalog.pg_policies
      where schemaname in ('public', 'storage')
    )
    union all
    (
      select schemaname, tablename, policyname, roles, cmd, permissive
      from pg_catalog.pg_policies
      where schemaname in ('public', 'storage')
      except
      select schemaname, tablename, policyname, roles, cmd, permissive
      from _0059_policy_metadata
    )
  ) then
    raise exception '0059 changed RLS policy metadata or policy count';
  end if;

  -- Strip canonical wrappers before checking for remaining direct helper calls.
  -- This catches a policy expression that mixes wrapped and unwrapped calls.
  if exists (
    select 1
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
  ) then
    raise exception '0059 left an unwrapped JWT helper call in a public or Storage RLS policy';
  end if;
end
$migration$;
