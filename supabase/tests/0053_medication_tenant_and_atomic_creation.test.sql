begin;
select plan(14);

insert into auth.users (
  id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at
) values
  ('a0530000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'med-owner-a@example.invalid', '', now(), now(), now()),
  ('a0530000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'med-owner-b@example.invalid', '', now(), now(), now()),
  ('a0530000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'med-member@example.invalid', '', now(), now(), now());

insert into public.families (id, name)
values
  ('a0530000-0000-4000-8000-000000000010', 'Medication family A'),
  ('a0530000-0000-4000-8000-000000000020', 'Medication family B');

insert into public.family_members (family_id, user_id, role)
values
  ('a0530000-0000-4000-8000-000000000010', 'a0530000-0000-4000-8000-000000000001', 'owner'),
  ('a0530000-0000-4000-8000-000000000020', 'a0530000-0000-4000-8000-000000000002', 'owner'),
  ('a0530000-0000-4000-8000-000000000010', 'a0530000-0000-4000-8000-000000000003', 'member');

insert into public.medications (
  id, family_id, name, dosage, instructions, created_by
) values (
  'a0530000-0000-4000-8000-000000000030',
  'a0530000-0000-4000-8000-000000000020',
  'Family B medication', '1 tablet', '', 'a0530000-0000-4000-8000-000000000002'
);

insert into public.medication_schedules (
  id, medication_id, family_id, time_of_day
) values (
  'a0530000-0000-4000-8000-000000000040',
  'a0530000-0000-4000-8000-000000000030',
  'a0530000-0000-4000-8000-000000000020',
  '09:00'
);

set local role authenticated;
select set_config('request.jwt.claim.sub', 'a0530000-0000-4000-8000-000000000001', true);
select lives_ok(
  $$select public.create_family_medication(
    'a0530000-0000-4000-8000-000000000010',
    'a0530000-0000-4000-8000-000000000001',
    'Family A medication',
    '2 tablets',
    'With water',
    '2026-12-09',
    null,
    'a0530000-0000-4000-8000-000000000001',
    array['08:00'::time, '20:00'::time]
  )$$,
  'medication and its schedules are created atomically'
);

reset role;
select is(
  (select count(*)::int from public.medications
   where family_id = 'a0530000-0000-4000-8000-000000000010'
     and name = 'Family A medication'),
  1,
  'medication row is persisted'
);
select is(
  (select count(*)::int from public.medication_schedules s
   join public.medications m on m.id = s.medication_id
   where m.family_id = 'a0530000-0000-4000-8000-000000000010'
     and m.name = 'Family A medication'),
  2,
  'both schedule rows are persisted with the medication'
);

set local role authenticated;
select set_config('request.jwt.claim.sub', 'a0530000-0000-4000-8000-000000000001', true);
select throws_ok(
  $$select public.create_family_medication(
    'a0530000-0000-4000-8000-000000000010',
    'a0530000-0000-4000-8000-000000000001',
    'Duplicate schedule medication',
    '',
    '',
    '2026-12-09',
    null,
    'a0530000-0000-4000-8000-000000000001',
    array['07:00'::time, '07:00'::time]
  )$$,
  '22023',
  'duplicate medication schedule times',
  'duplicate schedule times are rejected before creating a medication'
);
reset role;
select is(
  (select count(*)::int from public.medications
   where family_id = 'a0530000-0000-4000-8000-000000000010'
     and name = 'Duplicate schedule medication'),
  0,
  'invalid schedule input leaves no partial medication row'
);

set local role authenticated;
select set_config('request.jwt.claim.sub', 'a0530000-0000-4000-8000-000000000003', true);
select throws_ok(
  $$select public.create_family_medication(
    'a0530000-0000-4000-8000-000000000010',
    'a0530000-0000-4000-8000-000000000003',
    'Unauthorized medication',
    '',
    '',
    '2026-12-09',
    null,
    null,
    '{}'::time[]
  )$$,
  '42501',
  'medication manager required',
  'a regular member cannot create a medication without management permission or responsibility'
);
reset role;
select is(
  (select count(*)::int from public.medications
   where family_id = 'a0530000-0000-4000-8000-000000000010'
     and name = 'Unauthorized medication'),
  0,
  'unauthorized medication creation leaves no row'
);

select throws_ok(
  $$insert into public.medication_schedules (medication_id, family_id, time_of_day)
    values (
      'a0530000-0000-4000-8000-000000000030',
      'a0530000-0000-4000-8000-000000000010',
      '10:00'
    )$$,
  'P0001',
  'medication schedule family must match its medication',
  'a schedule cannot point across family boundaries'
);

select throws_ok(
  $$insert into public.medication_logs
    (medication_id, family_id, logged_by, taken)
    values (
      'a0530000-0000-4000-8000-000000000030',
      'a0530000-0000-4000-8000-000000000010',
      'a0530000-0000-4000-8000-000000000001',
      true
    )$$,
  'P0001',
  'medication log family must match its medication',
  'a medication log cannot reference another family medication'
);

select throws_ok(
  $$insert into public.medication_logs
    (medication_id, schedule_id, family_id, logged_by, taken)
    values (
      (select id from public.medications
       where family_id = 'a0530000-0000-4000-8000-000000000010'
         and name = 'Family A medication'),
      'a0530000-0000-4000-8000-000000000040',
      'a0530000-0000-4000-8000-000000000010',
      'a0530000-0000-4000-8000-000000000001',
      true
    )$$,
  'P0001',
  'medication log schedule must match its medication and family',
  'a medication log cannot reference another medication schedule'
);

select throws_ok(
  $$update public.medications
    set family_id = 'a0530000-0000-4000-8000-000000000010'
    where id = 'a0530000-0000-4000-8000-000000000030'$$,
  '23514',
  'family_id is immutable on medications',
  'a medication cannot be moved to another family by changing its tenant id'
);
select is(
  (select family_id from public.medications
   where id = 'a0530000-0000-4000-8000-000000000030'),
  'a0530000-0000-4000-8000-000000000020'::uuid,
  'the medication remains in its original family'
);

select throws_ok(
  $$update public.medications
    set created_by = 'a0530000-0000-4000-8000-000000000001'
    where id = 'a0530000-0000-4000-8000-000000000030'$$,
  'P0001',
  'medication family and creator are immutable',
  'a medication creator cannot be reassigned after creation'
);
select is(
  (select created_by from public.medications
   where id = 'a0530000-0000-4000-8000-000000000030'),
  'a0530000-0000-4000-8000-000000000002'::uuid,
  'the original medication creator remains unchanged'
);

select * from finish();
rollback;
