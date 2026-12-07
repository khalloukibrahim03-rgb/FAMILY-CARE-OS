begin;
select * from no_plan();

insert into auth.users (
  id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at
) values
  ('a0230000-0000-4000-8000-000000000001',
   'authenticated', 'authenticated', 'rls-a@example.invalid',
   '', now(), now(), now()),
  ('a0230000-0000-4000-8000-000000000002',
   'authenticated', 'authenticated', 'rls-b@example.invalid',
   '', now(), now(), now());

insert into public.families (id, name)
values
  ('a0230000-0000-4000-8000-000000000010', 'RLS Family A'),
  ('a0230000-0000-4000-8000-000000000020', 'RLS Family B');

insert into public.family_members (family_id, user_id, role)
values
  ('a0230000-0000-4000-8000-000000000010',
   'a0230000-0000-4000-8000-000000000001', 'owner'),
  ('a0230000-0000-4000-8000-000000000020',
   'a0230000-0000-4000-8000-000000000002', 'owner');

insert into public.family_posts (id, family_id, author_id, content)
values
  ('a0230000-0000-4000-8000-000000000101',
   'a0230000-0000-4000-8000-000000000010',
   'a0230000-0000-4000-8000-000000000001', 'Family A post'),
  ('a0230000-0000-4000-8000-000000000102',
   'a0230000-0000-4000-8000-000000000020',
   'a0230000-0000-4000-8000-000000000002', 'Family B post');

insert into public.care_tasks (id, family_id, title, created_by)
values
  ('a0230000-0000-4000-8000-000000000201',
   'a0230000-0000-4000-8000-000000000010', 'Family A task',
   'a0230000-0000-4000-8000-000000000001'),
  ('a0230000-0000-4000-8000-000000000202',
   'a0230000-0000-4000-8000-000000000020', 'Family B task',
   'a0230000-0000-4000-8000-000000000002');

insert into public.care_requests
  (id, family_id, requested_by, request_type, details)
values
  ('a0230000-0000-4000-8000-000000000301',
   'a0230000-0000-4000-8000-000000000010',
   'a0230000-0000-4000-8000-000000000001', 'general', 'A request'),
  ('a0230000-0000-4000-8000-000000000302',
   'a0230000-0000-4000-8000-000000000020',
   'a0230000-0000-4000-8000-000000000002', 'general', 'B request');

insert into public.notifications (id, recipient_id, type, title, body)
values
  ('a0230000-0000-4000-8000-000000000401',
   'a0230000-0000-4000-8000-000000000001', 'system', 'A notification', ''),
  ('a0230000-0000-4000-8000-000000000402',
   'a0230000-0000-4000-8000-000000000002', 'system', 'B notification', '');

set local role authenticated;
select set_config(
  'request.jwt.claim.sub',
  'a0230000-0000-4000-8000-000000000001',
  true
);

select is(
  (select count(*)::int from public.family_posts),
  1,
  'family A user sees only family A posts'
);
select is(
  (select count(*)::int from public.family_members),
  1,
  'family A user sees only family A memberships'
);
select is(
  (select count(*)::int from public.care_tasks),
  1,
  'family A user sees only family A tasks'
);
select is(
  (select count(*)::int from public.care_requests),
  1,
  'family A user sees only family A care requests'
);
select is(
  (select count(*)::int from public.notifications),
  1,
  'user sees only their own notifications'
);

select lives_ok(
  'update public.care_tasks set title = ''Tampered by family A'' where id = ''a0230000-0000-4000-8000-000000000202''',
  'cross-family task update is safely filtered by RLS'
);

reset role;

select is(
  (select title from public.care_tasks
   where id = 'a0230000-0000-4000-8000-000000000202'),
  'Family B task',
  'family B task remains unchanged after family A update attempt'
);

select * from finish();
rollback;
