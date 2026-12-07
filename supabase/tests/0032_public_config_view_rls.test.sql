begin;
select plan(3);

select ok(
  exists (
    select 1
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname = 'app_config'
      and c.reloptions @> array['security_invoker=true']
  ),
  'app_config is a security-invoker view'
);

select ok(
  exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'system_settings'
      and policyname = 'system_settings_public_config_select'
      and qual like '%payments_enabled%'
  ),
  'only the public payments_enabled setting has an explicit read policy'
);

select ok(
  (select value = 'false'::jsonb from public.app_config where key = 'payments_enabled'),
  'payments remain disabled in public app config'
);

select * from finish();
rollback;
