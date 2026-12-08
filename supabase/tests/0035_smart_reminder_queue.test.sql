begin;
select plan(19);

-- Exercise the appointment trigger, not only the queue's grants and indexes.
insert into auth.users (
  id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at
) values (
  'a0350000-0000-4000-8000-000000000001',
  'authenticated', 'authenticated', 'reminder-owner@example.invalid',
  '', now(), now(), now()
);

insert into public.families (id, name, timezone)
values ('a0350000-0000-4000-8000-000000000010', 'Reminder Test Family', 'UTC');

insert into public.family_members (family_id, user_id, role)
values (
  'a0350000-0000-4000-8000-000000000010',
  'a0350000-0000-4000-8000-000000000001',
  'owner'
);

insert into public.appointments (
  id, family_id, title, appointment_at, created_by
) values (
  'a0350000-0000-4000-8000-000000000100',
  'a0350000-0000-4000-8000-000000000010',
  'Reminder test appointment',
  now() + interval '1 hour',
  'a0350000-0000-4000-8000-000000000001'
);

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

select is(
  (select count(*)::integer from public.care_reminder_jobs
   where source_id = 'a0350000-0000-4000-8000-000000000100'
     and status = 'queued'),
  1,
  'a near-term appointment queues its two-hour reminder'
);
select is(
  (select recipient_id from public.care_reminder_jobs
   where source_id = 'a0350000-0000-4000-8000-000000000100'
   limit 1),
  'a0350000-0000-4000-8000-000000000001'::uuid,
  'appointment reminder is addressed to the responsible creator when no transport member is assigned'
);

update public.appointments
set appointment_at = now() + interval '30 hours'
where id = 'a0350000-0000-4000-8000-000000000100';

select is(
  (select count(*)::integer from public.care_reminder_jobs
   where source_id = 'a0350000-0000-4000-8000-000000000100'
     and status = 'queued'),
  2,
  'rescheduling replaces the old reminder with 24-hour and two-hour jobs'
);
select is(
  (select count(*)::integer from public.care_reminder_jobs
   where source_id = 'a0350000-0000-4000-8000-000000000100'
     and status = 'cancelled'),
  1,
  'rescheduling cancels the previous queued reminder'
);

update public.appointments
set status = 'cancelled'
where id = 'a0350000-0000-4000-8000-000000000100';

select is(
  (select count(*)::integer from public.care_reminder_jobs
   where source_id = 'a0350000-0000-4000-8000-000000000100'
     and status = 'queued'),
  0,
  'cancelling an appointment leaves no queued reminders'
);
select is(
  (select count(*)::integer from public.care_reminder_jobs
   where source_id = 'a0350000-0000-4000-8000-000000000100'
     and status = 'cancelled'),
  3,
  'cancelling an appointment invalidates every queued reminder'
);

-- Medication replenishment covers the next seven local days, is idempotent,
-- and stores identifiers only in the queue payload.
insert into public.medications (
  id, family_id, name, responsible_member_id, created_by, start_date
) values (
  'a0350000-0000-4000-8000-000000000200',
  'a0350000-0000-4000-8000-000000000010',
  'Private medication label',
  'a0350000-0000-4000-8000-000000000001',
  'a0350000-0000-4000-8000-000000000001',
  (now() at time zone 'UTC')::date + 1
);

insert into public.medication_schedules (
  id, family_id, medication_id, time_of_day, days_of_week
) values (
  'a0350000-0000-4000-8000-000000000201',
  'a0350000-0000-4000-8000-000000000010',
  'a0350000-0000-4000-8000-000000000200',
  '09:00',
  '1,2,3,4,5,6,7'
);

select is(
  public.enqueue_upcoming_medication_reminders(),
  6,
  'medication replenishment queues the next six eligible future days when the start date is tomorrow'
);
select is(
  public.enqueue_upcoming_medication_reminders(),
  0,
  're-running medication replenishment does not duplicate queued doses'
);
select is(
  (select count(*)::integer from public.care_reminder_jobs
   where source_type = 'medication'
     and source_id = 'a0350000-0000-4000-8000-000000000200'),
  6,
  'medication queue retains one job per eligible future local day'
);
select ok(
  (select bool_and(
     recipient_id = 'a0350000-0000-4000-8000-000000000001'::uuid
     and (select count(*) from jsonb_object_keys(payload)) = 2
     and payload ? 'source_id'
     and payload ? 'schedule_id'
   )
   from public.care_reminder_jobs
   where source_type = 'medication'
     and source_id = 'a0350000-0000-4000-8000-000000000200'),
  'medication reminders target the responsible family member and store identifiers only'
);

select * from finish();
rollback;
