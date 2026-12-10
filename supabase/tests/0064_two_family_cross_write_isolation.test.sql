begin;
select plan(14);

insert into auth.users (
  id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at
) values
  ('a0640000-0000-4000-8000-000000000001',
   'authenticated', 'authenticated', 'tenant-a064@example.invalid',
   '', now(), now(), now()),
  ('a0640000-0000-4000-8000-000000000002',
   'authenticated', 'authenticated', 'tenant-b064@example.invalid',
   '', now(), now(), now());

insert into public.families (id, name)
values
  ('a0640000-0000-4000-8000-000000000010', 'Isolation A'),
  ('a0640000-0000-4000-8000-000000000020', 'Isolation B');

insert into public.family_members (family_id, user_id, role)
values
  ('a0640000-0000-4000-8000-000000000010',
   'a0640000-0000-4000-8000-000000000001', 'owner'),
  ('a0640000-0000-4000-8000-000000000020',
   'a0640000-0000-4000-8000-000000000002', 'owner');

insert into public.care_tasks (id, family_id, title, created_by)
values (
  'a0640000-0000-4000-8000-000000000030',
  'a0640000-0000-4000-8000-000000000020',
  'Family B protected task',
  'a0640000-0000-4000-8000-000000000002'
);

set local role authenticated;
select set_config(
  'request.jwt.claim.sub',
  'a0640000-0000-4000-8000-000000000001',
  true
);

select throws_ok(
  $$insert into public.family_posts (family_id, author_id, content)
    values ('a0640000-0000-4000-8000-000000000020',
            'a0640000-0000-4000-8000-000000000001',
            'Cross-tenant post attempt')$$,
  '42501', null,
  'family A cannot create a post in family B'
);

select throws_ok(
  $$insert into public.care_tasks (family_id, title, created_by)
    values ('a0640000-0000-4000-8000-000000000020',
            'Cross-tenant task attempt',
            'a0640000-0000-4000-8000-000000000001')$$,
  '42501', null,
  'family A cannot create a task in family B'
);

select throws_ok(
  $$insert into public.care_requests
      (family_id, requested_by, request_type, details)
    values ('a0640000-0000-4000-8000-000000000020',
            'a0640000-0000-4000-8000-000000000001',
            'general', 'Cross-tenant request attempt')$$,
  '42501', null,
  'family A cannot create a care request in family B'
);

select throws_ok(
  $$insert into public.appointments
      (family_id, title, appointment_at, created_by)
    values ('a0640000-0000-4000-8000-000000000020',
            'Cross-tenant appointment attempt',
            now() + interval '1 day',
            'a0640000-0000-4000-8000-000000000001')$$,
  '42501', null,
  'family A cannot create an appointment in family B'
);

select throws_ok(
  $$insert into public.medications (family_id, name, created_by)
    values ('a0640000-0000-4000-8000-000000000020',
            'Cross-tenant medication attempt',
            'a0640000-0000-4000-8000-000000000001')$$,
  '42501', null,
  'family A cannot create a medication in family B'
);

select lives_ok(
  $$update public.care_tasks
    set title = 'Tampered by family A'
    where id = 'a0640000-0000-4000-8000-000000000030'$$,
  'family A cannot update family B task'
);
select lives_ok(
  $$delete from public.care_tasks
    where id = 'a0640000-0000-4000-8000-000000000030'$$,
  'family A cannot delete family B task'
);

reset role;

select is(
  (select title from public.care_tasks
   where id = 'a0640000-0000-4000-8000-000000000030'),
  'Family B protected task',
  'family B task remains unchanged after cross-family update attempt'
);
select is(
  (select count(*)::int from public.care_tasks
   where id = 'a0640000-0000-4000-8000-000000000030'),
  1,
  'family B task remains present after cross-family delete attempt'
);

select is(
  (select count(*)::int from public.family_posts
   where family_id = 'a0640000-0000-4000-8000-000000000020'),
  0,
  'no cross-family post was persisted'
);
select is(
  (select count(*)::int from public.care_tasks
   where family_id = 'a0640000-0000-4000-8000-000000000020'),
  1,
  'family B retains only its original task; no cross-family task was inserted'
);
select is(
  (select count(*)::int from public.care_requests
   where family_id = 'a0640000-0000-4000-8000-000000000020'),
  0,
  'no cross-family care request was persisted'
);
select is(
  (select count(*)::int from public.appointments
   where family_id = 'a0640000-0000-4000-8000-000000000020'),
  0,
  'no cross-family appointment was persisted'
);
select is(
  (select count(*)::int from public.medications
   where family_id = 'a0640000-0000-4000-8000-000000000020'),
  0,
  'no cross-family medication was persisted'
);

select * from finish();
rollback;
