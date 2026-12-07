begin;
select * from no_plan();

insert into auth.users (
  id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at
) values
  ('a0420000-0000-4000-8000-000000000001',
   'authenticated', 'authenticated', 'tenant-a@example.invalid',
   '', now(), now(), now()),
  ('a0420000-0000-4000-8000-000000000002',
   'authenticated', 'authenticated', 'tenant-b@example.invalid',
   '', now(), now(), now());

insert into public.families (id, name)
values
  ('a0420000-0000-4000-8000-000000000010', 'Tenant A'),
  ('a0420000-0000-4000-8000-000000000020', 'Tenant B');

insert into public.family_members (family_id, user_id, role)
values
  ('a0420000-0000-4000-8000-000000000010',
   'a0420000-0000-4000-8000-000000000001', 'owner'),
  ('a0420000-0000-4000-8000-000000000020',
   'a0420000-0000-4000-8000-000000000002', 'owner');

insert into public.family_memories
  (id, family_id, media_type, title, created_by)
values
  ('a0420000-0000-4000-8000-000000000101',
   'a0420000-0000-4000-8000-000000000010', 'note', 'A private memory',
   'a0420000-0000-4000-8000-000000000001'),
  ('a0420000-0000-4000-8000-000000000102',
   'a0420000-0000-4000-8000-000000000020', 'note', 'B private memory',
   'a0420000-0000-4000-8000-000000000002');

insert into public.family_events
  (id, family_id, event_type, title, event_date, created_by)
values
  ('a0420000-0000-4000-8000-000000000201',
   'a0420000-0000-4000-8000-000000000010', 'birthday', 'A birthday',
   current_date, 'a0420000-0000-4000-8000-000000000001'),
  ('a0420000-0000-4000-8000-000000000202',
   'a0420000-0000-4000-8000-000000000020', 'birthday', 'B birthday',
   current_date, 'a0420000-0000-4000-8000-000000000002');

insert into public.appointments
  (id, family_id, title, appointment_at, created_by)
values
  ('a0420000-0000-4000-8000-000000000301',
   'a0420000-0000-4000-8000-000000000010', 'A appointment',
   now() + interval '1 day', 'a0420000-0000-4000-8000-000000000001'),
  ('a0420000-0000-4000-8000-000000000302',
   'a0420000-0000-4000-8000-000000000020', 'B appointment',
   now() + interval '1 day', 'a0420000-0000-4000-8000-000000000002');

insert into public.medications
  (id, family_id, name, created_by)
values
  ('a0420000-0000-4000-8000-000000000401',
   'a0420000-0000-4000-8000-000000000010', 'A medication',
   'a0420000-0000-4000-8000-000000000001'),
  ('a0420000-0000-4000-8000-000000000402',
   'a0420000-0000-4000-8000-000000000020', 'B medication',
   'a0420000-0000-4000-8000-000000000002');

set local role authenticated;
select set_config(
  'request.jwt.claim.sub',
  'a0420000-0000-4000-8000-000000000001',
  true
);

select is((select count(*)::int from public.family_memories), 1,
  'family A sees only its own memory records');
select is((select count(*)::int from public.family_events), 1,
  'family A sees only its own calendar events');
select is((select count(*)::int from public.appointments), 1,
  'family A sees only its own appointments');
select is((select count(*)::int from public.medications), 1,
  'family A sees only its own medications');

select lives_ok(
  $$update public.family_memories set title = 'tampered' where id = 'a0420000-0000-4000-8000-000000000102'$$,
  'cross-family memory update is filtered by RLS'
);
select lives_ok(
  $$update public.family_events set title = 'tampered' where id = 'a0420000-0000-4000-8000-000000000202'$$,
  'cross-family event update is filtered by RLS'
);
select lives_ok(
  $$update public.appointments set title = 'tampered' where id = 'a0420000-0000-4000-8000-000000000302'$$,
  'cross-family appointment update is filtered by RLS'
);
select lives_ok(
  $$update public.medications set name = 'tampered' where id = 'a0420000-0000-4000-8000-000000000402'$$,
  'cross-family medication update is filtered by RLS'
);

select lives_ok(
  $$delete from public.family_memories where id = 'a0420000-0000-4000-8000-000000000102'$$,
  'cross-family memory deletion is filtered by RLS'
);
select lives_ok(
  $$delete from public.family_events where id = 'a0420000-0000-4000-8000-000000000202'$$,
  'cross-family event deletion is filtered by RLS'
);
select lives_ok(
  $$delete from public.appointments where id = 'a0420000-0000-4000-8000-000000000302'$$,
  'cross-family appointment deletion is filtered by RLS'
);
select lives_ok(
  $$delete from public.medications where id = 'a0420000-0000-4000-8000-000000000402'$$,
  'cross-family medication deletion is filtered by RLS'
);

reset role;

select is((select title from public.family_memories where id = 'a0420000-0000-4000-8000-000000000102'),
  'B private memory', 'family B memory remains unchanged');
select is((select title from public.family_events where id = 'a0420000-0000-4000-8000-000000000202'),
  'B birthday', 'family B event remains unchanged');
select is((select title from public.appointments where id = 'a0420000-0000-4000-8000-000000000302'),
  'B appointment', 'family B appointment remains unchanged');
select is((select name from public.medications where id = 'a0420000-0000-4000-8000-000000000402'),
  'B medication', 'family B medication remains unchanged');

select * from finish();
rollback;
