begin;
select plan(15);

-- Isolated recipient fixture for processor behavior tests.
insert into auth.users (
  id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at
) values (
  'a0360000-0000-4000-8000-000000000001',
  'authenticated', 'authenticated', 'processor-owner@example.invalid',
  '', now(), now(), now()
);

insert into public.families (id, name, timezone)
values ('a0360000-0000-4000-8000-000000000010', 'Processor Test Family', 'UTC');

insert into public.family_members (family_id, user_id, role)
values (
  'a0360000-0000-4000-8000-000000000010',
  'a0360000-0000-4000-8000-000000000001',
  'owner'
);

insert into public.notification_preferences (family_id, user_id, prefs)
values (
  'a0360000-0000-4000-8000-000000000010',
  'a0360000-0000-4000-8000-000000000001',
  pg_catalog.jsonb_build_object(
    'push', true,
    'email', false,
    'quietHoursStart', pg_catalog.to_char(((pg_catalog.now() at time zone 'UTC') - interval '1 hour')::time, 'HH24:MI'),
    'quietHoursEnd', pg_catalog.to_char(((pg_catalog.now() at time zone 'UTC') + interval '1 hour')::time, 'HH24:MI')
  )
);

insert into public.appointments (
  id, family_id, title, appointment_at, created_by
) values (
  'a0360000-0000-4000-8000-000000000100',
  'a0360000-0000-4000-8000-000000000010',
  'Private appointment title',
  pg_catalog.now() + interval '1 hour',
  'a0360000-0000-4000-8000-000000000001'
);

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

select is(
  (public.process_due_care_reminders(10)->>'deferred')::integer,
  1,
  'processor defers a due reminder during the recipient quiet window'
);
select is(
  (select status from public.care_reminder_jobs
   where source_id = 'a0360000-0000-4000-8000-000000000100'),
  'queued',
  'quiet-hours deferral returns the job to the queue'
);
select is(
  (select attempt_count::integer from public.care_reminder_jobs
   where source_id = 'a0360000-0000-4000-8000-000000000100'),
  0,
  'quiet-hours deferral does not consume a retry attempt'
);
select is(
  (select count(*)::integer from public.notifications
   where family_id = 'a0360000-0000-4000-8000-000000000010'),
  0,
  'quiet-hours deferral does not create an inbox notification'
);

update public.notification_preferences
set prefs = pg_catalog.jsonb_build_object(
  'push', true, 'email', false,
  'quietHoursStart', '00:00', 'quietHoursEnd', '00:00'
)
where family_id = 'a0360000-0000-4000-8000-000000000010'
  and user_id = 'a0360000-0000-4000-8000-000000000001';

update public.care_reminder_jobs
set available_at = pg_catalog.now()
where source_id = 'a0360000-0000-4000-8000-000000000100'
  and status = 'queued';

select is(
  (public.process_due_care_reminders(10)->>'delivered')::integer,
  1,
  'processor delivers the reminder when quiet hours are disabled'
);
select is(
  (select status from public.care_reminder_jobs
   where source_id = 'a0360000-0000-4000-8000-000000000100'),
  'delivered',
  'successfully processed reminder is marked delivered'
);
select is(
  (select count(*)::integer from public.notifications
   where family_id = 'a0360000-0000-4000-8000-000000000010'
     and recipient_id = 'a0360000-0000-4000-8000-000000000001'),
  1,
  'successful processing creates exactly one recipient inbox notification'
);
select ok(
  (select title = 'Upcoming appointment'
      and body = 'A family appointment is coming up.'
      and not (title ilike '%Private%' or body ilike '%Private%')
      and data ? 'reminderId'
      and data ? 'sourceType'
      and (select count(*) from jsonb_object_keys(data)) = 2
   from public.notifications
   where family_id = 'a0360000-0000-4000-8000-000000000010'
     and recipient_id = 'a0360000-0000-4000-8000-000000000001'),
  'notification content is generic and its payload contains only reminder identifiers'
);

select * from finish();
rollback;
