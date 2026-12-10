begin;
select plan(6);

insert into auth.users (
  id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at
) values
  ('a0630000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'dose-owner@example.invalid', '', now(), now(), now()),
  ('a0630000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'dose-member@example.invalid', '', now(), now(), now());

insert into public.families (id, name)
values ('a0630000-0000-4000-8000-000000000010', 'Dose idempotency family');

insert into public.family_members (family_id, user_id, role)
values
  ('a0630000-0000-4000-8000-000000000010', 'a0630000-0000-4000-8000-000000000001', 'owner'),
  ('a0630000-0000-4000-8000-000000000010', 'a0630000-0000-4000-8000-000000000002', 'member');

insert into public.medications (id, family_id, name, created_by)
values (
  'a0630000-0000-4000-8000-000000000020',
  'a0630000-0000-4000-8000-000000000010',
  'Daily dose',
  'a0630000-0000-4000-8000-000000000001'
);

insert into public.medication_schedules (id, medication_id, family_id, time_of_day)
values
  ('a0630000-0000-4000-8000-000000000030', 'a0630000-0000-4000-8000-000000000020', 'a0630000-0000-4000-8000-000000000010', '08:00'),
  ('a0630000-0000-4000-8000-000000000031', 'a0630000-0000-4000-8000-000000000020', 'a0630000-0000-4000-8000-000000000010', '20:00');

set local role authenticated;
select set_config('request.jwt.claim.sub', 'a0630000-0000-4000-8000-000000000001', true);
select lives_ok(
  $$insert into public.medication_logs (medication_id, schedule_id, family_id, logged_by, scheduled_for, taken)
    values ('a0630000-0000-4000-8000-000000000020', 'a0630000-0000-4000-8000-000000000030', 'a0630000-0000-4000-8000-000000000010', 'a0630000-0000-4000-8000-000000000001', '2026-12-10 08:00:00+00', true)$$,
  'the first confirmation for a scheduled occurrence succeeds'
);

select set_config('request.jwt.claim.sub', 'a0630000-0000-4000-8000-000000000002', true);
select throws_ok(
  $$insert into public.medication_logs (medication_id, schedule_id, family_id, logged_by, scheduled_for, taken)
    values ('a0630000-0000-4000-8000-000000000020', 'a0630000-0000-4000-8000-000000000030', 'a0630000-0000-4000-8000-000000000010', 'a0630000-0000-4000-8000-000000000002', '2026-12-10 08:00:00+00', true)$$,
  '23505',
  'duplicate key value violates unique constraint "medication_logs_scheduled_occurrence_key"',
  'a second family member cannot confirm the same scheduled occurrence'
);
reset role;

select is(
  (select count(*)::int from public.medication_logs
   where medication_id = 'a0630000-0000-4000-8000-000000000020'
     and schedule_id = 'a0630000-0000-4000-8000-000000000030'
     and scheduled_for = '2026-12-10 08:00:00+00'),
  1,
  'a scheduled occurrence has at most one confirmation'
);

set local role authenticated;
select set_config('request.jwt.claim.sub', 'a0630000-0000-4000-8000-000000000002', true);
select lives_ok(
  $$insert into public.medication_logs (medication_id, schedule_id, family_id, logged_by, scheduled_for, taken)
    values ('a0630000-0000-4000-8000-000000000020', 'a0630000-0000-4000-8000-000000000031', 'a0630000-0000-4000-8000-000000000010', 'a0630000-0000-4000-8000-000000000002', '2026-12-10 08:00:00+00', true)$$,
  'a different schedule on the same medication can be confirmed independently'
);
select lives_ok(
  $$insert into public.medication_logs (medication_id, schedule_id, family_id, logged_by, scheduled_for, taken)
    values ('a0630000-0000-4000-8000-000000000020', 'a0630000-0000-4000-8000-000000000030', 'a0630000-0000-4000-8000-000000000010', 'a0630000-0000-4000-8000-000000000002', '2026-12-11 08:00:00+00', true)$$,
  'the next scheduled date can be confirmed'
);
select lives_ok(
  $$insert into public.medication_logs (medication_id, schedule_id, family_id, logged_by, scheduled_for, taken)
    values ('a0630000-0000-4000-8000-000000000020', null, 'a0630000-0000-4000-8000-000000000010', 'a0630000-0000-4000-8000-000000000002', null, true)$$,
  'an ad-hoc medication log without a schedule remains supported'
);

select * from finish();
rollback;
