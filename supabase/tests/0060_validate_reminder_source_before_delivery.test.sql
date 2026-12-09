begin;
select plan(14);

insert into auth.users (
  id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at
) values (
  'a0600000-0000-4000-8000-000000000001',
  'authenticated', 'authenticated', 'reminder-source-owner@example.invalid',
  '', now(), now(), now()
);

insert into public.families (id, name, timezone)
values ('a0600000-0000-4000-8000-000000000010', 'Reminder Source Family', 'UTC');

insert into public.family_members (family_id, user_id, role)
values (
  'a0600000-0000-4000-8000-000000000010',
  'a0600000-0000-4000-8000-000000000001',
  'owner'
);

insert into public.notification_preferences (family_id, user_id, prefs)
values (
  'a0600000-0000-4000-8000-000000000010',
  'a0600000-0000-4000-8000-000000000001',
  jsonb_build_object(
    'push', true,
    'email', false,
    'quietHoursStart', '00:00',
    'quietHoursEnd', '00:00'
  )
);

-- A worker claims this appointment, then crashes. The expired processing
-- lease must be reclaimable so the source can be revalidated.
insert into public.appointments (
  id, family_id, title, appointment_at, created_by
) values (
  'a0600000-0000-4000-8000-000000000100',
  'a0600000-0000-4000-8000-000000000010',
  'Rescheduled appointment',
  now() + interval '45 minutes',
  'a0600000-0000-4000-8000-000000000001'
);

update public.care_reminder_jobs
set status = 'processing',
    locked_until = now() - interval '1 second',
    attempt_count = 1
where source_id = 'a0600000-0000-4000-8000-000000000100';

select is(
  (select count(*)::int
   from public.claim_due_care_reminders(10)
   where source_id = 'a0600000-0000-4000-8000-000000000100'),
  1,
  'an expired processing lease is reclaimed'
);

select is(
  (select attempt_count::int
   from public.care_reminder_jobs
   where source_id = 'a0600000-0000-4000-8000-000000000100'
     and status = 'processing'
   limit 1),
  2,
  'reclaiming an expired lease increments the attempt count'
);

select ok(
  (select locked_until > now()
   from public.care_reminder_jobs
   where source_id = 'a0600000-0000-4000-8000-000000000100'
   order by created_at asc limit 1),
  'a reclaimed job receives a fresh processing lease'
);

-- Reschedule while the job is processing. The trigger only cancels queued
-- jobs, so the processor must detect the old appointment timestamp itself.
update public.appointments
set appointment_at = now() + interval '90 minutes'
where id = 'a0600000-0000-4000-8000-000000000100';

update public.care_reminder_jobs
set locked_until = now() - interval '1 second'
where source_id = 'a0600000-0000-4000-8000-000000000100'
  and status = 'processing';

update public.care_reminder_jobs
set available_at = now() + interval '1 day'
where source_id = 'a0600000-0000-4000-8000-000000000100'
  and status = 'queued';

select public.process_due_care_reminders(10);

select is(
  (select status
   from public.care_reminder_jobs
   where source_id = 'a0600000-0000-4000-8000-000000000100'
     and status = 'cancelled'
   limit 1) is not null,
  true,
  'a reminder for an outdated appointment time is cancelled after reclaim'
);

select is(
  (select count(*)::int
   from public.notifications n
   join public.care_reminder_jobs j
     on n.data->>'reminderId' = j.id::text
   where j.source_id = 'a0600000-0000-4000-8000-000000000100'
     and j.status = 'cancelled'),
  0,
  'a stale appointment reminder does not create a notification'
);

-- A cancellation that races with a claimed job must also suppress delivery.
insert into public.appointments (
  id, family_id, title, appointment_at, created_by
) values (
  'a0600000-0000-4000-8000-000000000103',
  'a0600000-0000-4000-8000-000000000010',
  'Cancelled appointment',
  now() + interval '50 minutes',
  'a0600000-0000-4000-8000-000000000001'
);

update public.care_reminder_jobs
set status = 'processing', locked_until = now() - interval '1 second'
where source_id = 'a0600000-0000-4000-8000-000000000103';

update public.appointments
set status = 'cancelled'
where id = 'a0600000-0000-4000-8000-000000000103';

update public.care_reminder_jobs
set locked_until = now() - interval '1 second'
where source_id = 'a0600000-0000-4000-8000-000000000103'
  and status = 'processing';

select public.process_due_care_reminders(10);

select is(
  (select status from public.care_reminder_jobs
   where source_id = 'a0600000-0000-4000-8000-000000000103'),
  'cancelled',
  'a reminder for a cancelled appointment is suppressed'
);

-- A repeatedly crashing worker must not leave a job in processing forever.
insert into public.appointments (
  id, family_id, title, appointment_at, created_by
) values (
  'a0600000-0000-4000-8000-000000000104',
  'a0600000-0000-4000-8000-000000000010',
  'Exhausted appointment',
  now() + interval '40 minutes',
  'a0600000-0000-4000-8000-000000000001'
);

update public.care_reminder_jobs
set status = 'processing',
    locked_until = now() - interval '1 second',
    attempt_count = 10
where source_id = 'a0600000-0000-4000-8000-000000000104';

select is(
  (select count(*)::int
   from public.claim_due_care_reminders(10)
   where source_id = 'a0600000-0000-4000-8000-000000000104'),
  0,
  'jobs at the attempt limit are not reclaimed'
);

select is(
  (select status
   from public.care_reminder_jobs
   where source_id = 'a0600000-0000-4000-8000-000000000104'),
  'failed',
  'jobs at the attempt limit are marked failed'
);

select is(
  (select last_error_code
   from public.care_reminder_jobs
   where source_id = 'a0600000-0000-4000-8000-000000000104'),
  'max_attempts',
  'exhausted jobs record a stable failure reason'
);

-- Inactive medications must not produce reminders from a previously
-- replenished queue.
insert into public.medications (
  id, family_id, name, responsible_member_id, created_by, start_date
) values (
  'a0600000-0000-4000-8000-000000000200',
  'a0600000-0000-4000-8000-000000000010',
  'Inactive medication',
  'a0600000-0000-4000-8000-000000000001',
  'a0600000-0000-4000-8000-000000000001',
  (now() at time zone 'UTC')::date + 1
);

insert into public.medication_schedules (
  id, family_id, medication_id, time_of_day, days_of_week
) values (
  'a0600000-0000-4000-8000-000000000201',
  'a0600000-0000-4000-8000-000000000010',
  'a0600000-0000-4000-8000-000000000200',
  '09:00', '1,2,3,4,5,6,7'
);

select public.enqueue_upcoming_medication_reminders();

update public.care_reminder_jobs
set available_at = now()
where id = (
  select id from public.care_reminder_jobs
  where source_id = 'a0600000-0000-4000-8000-000000000200'
  order by scheduled_for asc limit 1
);

update public.medications
set is_active = false
where id = 'a0600000-0000-4000-8000-000000000200';

select public.process_due_care_reminders(10);

select is(
  (select status from public.care_reminder_jobs
   where source_id = 'a0600000-0000-4000-8000-000000000200'
     and available_at <= now()
   limit 1),
  'cancelled',
  'a queued reminder is cancelled when its medication becomes inactive'
);

-- A schedule edit invalidates jobs created for the previous local time.
insert into public.medications (
  id, family_id, name, responsible_member_id, created_by, start_date
) values (
  'a0600000-0000-4000-8000-000000000210',
  'a0600000-0000-4000-8000-000000000010',
  'Rescheduled medication',
  'a0600000-0000-4000-8000-000000000001',
  'a0600000-0000-4000-8000-000000000001',
  (now() at time zone 'UTC')::date + 1
);

insert into public.medication_schedules (
  id, family_id, medication_id, time_of_day, days_of_week
) values (
  'a0600000-0000-4000-8000-000000000211',
  'a0600000-0000-4000-8000-000000000010',
  'a0600000-0000-4000-8000-000000000210',
  '09:00', '1,2,3,4,5,6,7'
);

select public.enqueue_upcoming_medication_reminders();

update public.care_reminder_jobs
set available_at = now()
where id = (
  select id from public.care_reminder_jobs
  where source_id = 'a0600000-0000-4000-8000-000000000210'
  order by scheduled_for asc limit 1
);

update public.medication_schedules
set time_of_day = '10:00'
where id = 'a0600000-0000-4000-8000-000000000211';

select public.process_due_care_reminders(10);

select is(
  (select status from public.care_reminder_jobs
   where source_id = 'a0600000-0000-4000-8000-000000000210'
     and available_at <= now()
   limit 1),
  'cancelled',
  'a queued reminder is cancelled when its schedule time changes'
);

-- A dose already recorded for the scheduled instant suppresses the reminder.
insert into public.medications (
  id, family_id, name, responsible_member_id, created_by, start_date
) values (
  'a0600000-0000-4000-8000-000000000220',
  'a0600000-0000-4000-8000-000000000010',
  'Taken medication',
  'a0600000-0000-4000-8000-000000000001',
  'a0600000-0000-4000-8000-000000000001',
  (now() at time zone 'UTC')::date + 1
);

insert into public.medication_schedules (
  id, family_id, medication_id, time_of_day, days_of_week
) values (
  'a0600000-0000-4000-8000-000000000221',
  'a0600000-0000-4000-8000-000000000010',
  'a0600000-0000-4000-8000-000000000220',
  '09:00', '1,2,3,4,5,6,7'
);

select public.enqueue_upcoming_medication_reminders();

update public.care_reminder_jobs
set available_at = now()
where id = (
  select id from public.care_reminder_jobs
  where source_id = 'a0600000-0000-4000-8000-000000000220'
  order by scheduled_for asc limit 1
);

insert into public.medication_logs (
  medication_id, schedule_id, family_id, logged_by, scheduled_for, taken
)
select
  'a0600000-0000-4000-8000-000000000220',
  'a0600000-0000-4000-8000-000000000221',
  'a0600000-0000-4000-8000-000000000010',
  'a0600000-0000-4000-8000-000000000001',
  scheduled_for,
  true
from public.care_reminder_jobs
where source_id = 'a0600000-0000-4000-8000-000000000220'
order by scheduled_for asc
limit 1;

select public.process_due_care_reminders(10);

select is(
  (select status from public.care_reminder_jobs
   where source_id = 'a0600000-0000-4000-8000-000000000220'
     and available_at <= now()
   limit 1),
  'cancelled',
  'a reminder is cancelled when its scheduled dose has already been taken'
);

-- A still-current appointment reminder is delivered normally.
insert into public.appointments (
  id, family_id, title, appointment_at, created_by
) values (
  'a0600000-0000-4000-8000-000000000102',
  'a0600000-0000-4000-8000-000000000010',
  'Current appointment',
  now() + interval '45 minutes',
  'a0600000-0000-4000-8000-000000000001'
);

update public.care_reminder_jobs
set available_at = now()
where source_id = 'a0600000-0000-4000-8000-000000000102';

select public.process_due_care_reminders(10);

select is(
  (select status from public.care_reminder_jobs
   where source_id = 'a0600000-0000-4000-8000-000000000102'),
  'delivered',
  'a current appointment reminder is delivered'
);

select is(
  (select count(*)::int from public.notifications
   where data->>'sourceType' = 'appointment'),
  1,
  'only the current appointment produces an appointment reminder notification'
);

select * from finish();
rollback;
