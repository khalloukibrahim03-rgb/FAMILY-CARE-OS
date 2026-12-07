begin;
select plan(3);

select ok(has_table_privilege('anon', 'public.system_settings', 'SELECT'), 'anon has the base-table privilege required by the public config view');
select ok(
  (select value = 'false'::jsonb from public.app_config where key = 'payments_enabled'),
  'public app config keeps payments disabled'
);
select ok(
  not has_table_privilege('anon', 'public.system_settings', 'UPDATE'),
  'anon cannot change system settings'
);

select * from finish();
rollback;
