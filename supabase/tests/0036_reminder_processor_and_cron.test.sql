begin;
select plan(7);

select ok(to_regclass('cron.job') is not null, 'pg_cron is enabled');
select ok(
  exists (select 1 from cron.job where jobname = 'family-care-reminder-processor' and schedule = '*/5 * * * *'),
  'reminder processor is scheduled every five minutes'
);
select ok(
  has_function_privilege('service_role', 'public.process_due_care_reminders(integer)', 'EXECUTE'),
  'service role can manually process reminder batches'
);
select ok(
  not has_function_privilege('authenticated', 'public.process_due_care_reminders(integer)', 'EXECUTE'),
  'authenticated users cannot invoke the processor'
);
select ok(
  not has_function_privilege('anon', 'public.process_due_care_reminders(integer)', 'EXECUTE'),
  'anonymous users cannot invoke the processor'
);
select ok(
  exists (
    select 1 from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = 'process_due_care_reminders'
      and p.prosecdef
  ),
  'processor runs with its controlled definer privileges'
);
select ok(
  (select value = 'false'::jsonb from public.app_config where key = 'payments_enabled'),
  'payments remain disabled'
);

select * from finish();
rollback;
