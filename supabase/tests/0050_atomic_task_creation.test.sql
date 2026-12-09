begin;
select plan(8);

select ok(
  has_function_privilege('authenticated', 'public.create_family_task(uuid, uuid, text, text, text, date, text, uuid[])', 'EXECUTE'),
  'authenticated users can create tasks through the atomic RPC'
);
select ok(
  not has_function_privilege('anon', 'public.create_family_task(uuid, uuid, text, text, text, date, text, uuid[])', 'EXECUTE'),
  'anonymous users cannot create tasks'
);

insert into auth.users (
  id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at
) values
  ('a0500000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'task-owner@example.invalid', '', now(), now(), now()),
  ('a0500000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'task-member@example.invalid', '', now(), now(), now()),
  ('a0500000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'task-outsider@example.invalid', '', now(), now(), now());

insert into public.families (id, name)
values ('a0500000-0000-4000-8000-000000000010', 'Atomic task test family');

insert into public.family_members (family_id, user_id, role)
values
  ('a0500000-0000-4000-8000-000000000010', 'a0500000-0000-4000-8000-000000000001', 'owner'),
  ('a0500000-0000-4000-8000-000000000010', 'a0500000-0000-4000-8000-000000000002', 'member');

set local role authenticated;
select set_config('request.jwt.claim.sub', 'a0500000-0000-4000-8000-000000000001', true);

select lives_ok(
  $$select public.create_family_task(
    'a0500000-0000-4000-8000-000000000010',
    'a0500000-0000-4000-8000-000000000001',
    'Atomic task',
    'Created with an assignment',
    'high',
    null,
    'weekly',
    array['a0500000-0000-4000-8000-000000000002'::uuid]
  )$$,
  'task and valid member assignment are created successfully'
);

reset role;
select is(
  (select count(*)::int from public.care_tasks
   where family_id = 'a0500000-0000-4000-8000-000000000010' and title = 'Atomic task'),
  1,
  'the task row is persisted'
);
select is(
  (select count(*)::int from public.task_assignments ta
   join public.care_tasks ct on ct.id = ta.task_id
   where ct.family_id = 'a0500000-0000-4000-8000-000000000010'
     and ct.title = 'Atomic task'
     and ta.user_id = 'a0500000-0000-4000-8000-000000000002'),
  1,
  'the assignment row is persisted with the task'
);

set local role authenticated;
select set_config('request.jwt.claim.sub', 'a0500000-0000-4000-8000-000000000001', true);
select throws_ok(
  $$select public.create_family_task(
    'a0500000-0000-4000-8000-000000000010',
    'a0500000-0000-4000-8000-000000000001',
    'Must roll back',
    '',
    'medium',
    null,
    null,
    array['a0500000-0000-4000-8000-000000000003'::uuid]
  )$$,
  '23514',
  'task assignee must be a family member',
  'an outsider cannot be assigned to a family task'
);
select throws_ok(
  $$select public.create_family_task(
    'a0500000-0000-4000-8000-000000000010',
    'a0500000-0000-4000-8000-000000000002',
    'Spoofed creator',
    '',
    'medium',
    null,
    null,
    '{}'::uuid[]
  )$$,
  '42501',
  'task creator must match the authenticated user',
  'a caller cannot create a task as another user'
);

reset role;
select is(
  (select count(*)::int from public.care_tasks
   where family_id = 'a0500000-0000-4000-8000-000000000010'),
  1,
  'failed requests leave no orphan task rows'
);

select * from finish();
rollback;
