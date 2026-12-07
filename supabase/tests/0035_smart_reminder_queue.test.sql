begin;
select plan(9);

select ok(
  (select relrowsecurity from pg_class where oid = 'public.care_reminder_jobs'::regclass),
  'care reminder queue has RLS enabled'
);
select ok(not has_table_privilege('anon', 'public.care_reminder_jobs', 'SELECT'), 'anon cannot read reminder jobs');
select ok(not has_table_privilege('authenticated', 'public.care_reminder_jobs', 'SELECT'), 'family clients cannot read server queue');
select ok(has_table_privilege('service_role', 'public.care_reminder_jobs', 'SELECT,INSERT,UPDATE,DELETE'), 'service role can process reminder jobs');
select ok(has_function_privilege('service_role', 'public.claim_due_care_reminders(integer)', 'EXECUTE'), 'service role can claim reminder batches');
select ok(not has_function_privilege('authenticated', 'public.claim_due_care_reminders(integer)', 'EXECUTE'), 'authenticated users cannot claim server jobs');
select ok(has_function_privilege('service_role', 'public.enqueue_upcoming_medication_reminders()', 'EXECUTE'), 'service role can enqueue medication reminders');
select ok(not has_function_privilege('anon', 'public.enqueue_upcoming_medication_reminders()', 'EXECUTE'), 'anonymous users cannot enqueue reminders');
select ok(
  exists (
    select 1 from pg_indexes
    where schemaname = 'public'
      and tablename = 'care_reminder_jobs'
      and indexdef ilike '%UNIQUE%'
      and indexdef ilike '%dedupe_key%'
  ),
  'reminder jobs enforce a unique idempotency key'
);

select * from finish();
rollback;
