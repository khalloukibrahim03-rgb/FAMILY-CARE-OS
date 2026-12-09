begin;
select plan(8);

select ok(
  has_function_privilege('authenticated', 'public.complete_family_task_assignment(uuid, uuid)', 'EXECUTE'),
  'authenticated users can complete their own task assignment'
);
select ok(
  not has_function_privilege('anon', 'public.complete_family_task_assignment(uuid, uuid)', 'EXECUTE'),
  'anonymous users cannot complete task assignments'
);

insert into auth.users (
  id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at
) values
  ('a0510000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'completion-a@example.invalid', '', now(), now(), now()),
  ('a0510000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'completion-b@example.invalid', '', now(), now(), now());

insert into public.families (id, name)
values ('a0510000-0000-4000-8000-000000000010', 'Atomic completion test');

insert into public.family_members (family_id, user_id, role)
values
  ('a0510000-0000-4000-8000-000000000010', 'a0510000-0000-4000-8000-000000000001', 'owner'),
  ('a0510000-0000-4000-8000-000000000010', 'a0510000-0000-4000-8000-000000000002', 'member');

insert into public.care_tasks (
  id, family_id, title, notes, priority, status, due_date, recurrence, created_by
) values (
  'a0510000-0000-4000-8000-000000000020',
  'a0510000-0000-4000-8000-000000000010',
  'Monthly task', '', 'medium', 'in_progress', '2026-01-31', 'monthly',
  'a0510000-0000-4000-8000-000000000001'
);

insert into public.task_assignments (id, task_id, family_id, user_id, assigned_by, status)
values
  ('a0510000-0000-4000-8000-000000000031', 'a0510000-0000-4000-8000-000000000020', 'a0510000-0000-4000-8000-000000000010', 'a0510000-0000-4000-8000-000000000001', 'a0510000-0000-4000-8000-000000000001', 'accepted'),
  ('a0510000-0000-4000-8000-000000000032', 'a0510000-0000-4000-8000-000000000020', 'a0510000-0000-4000-8000-000000000010', 'a0510000-0000-4000-8000-000000000002', 'a0510000-0000-4000-8000-000000000001', 'accepted');

set local role authenticated;
select set_config('request.jwt.claim.sub', 'a0510000-0000-4000-8000-000000000001', true);
select lives_ok(
  $$select public.complete_family_task_assignment(
    'a0510000-0000-4000-8000-000000000020',
    'a0510000-0000-4000-8000-000000000031'
  )$$,
  'first member can complete their assignment'
);

reset role;
select is(
  (select status from public.care_tasks where id = 'a0510000-0000-4000-8000-000000000020'),
  'in_progress',
  'task remains active while another assignment is unfinished'
);

set local role authenticated;
select set_config('request.jwt.claim.sub', 'a0510000-0000-4000-8000-000000000002', true);
select lives_ok(
  $$select public.complete_family_task_assignment(
    'a0510000-0000-4000-8000-000000000020',
    'a0510000-0000-4000-8000-000000000032'
  )$$,
  'last member can complete their assignment and close the task'
);

reset role;
select is(
  (select status from public.care_tasks where id = 'a0510000-0000-4000-8000-000000000020'),
  'done',
  'task is closed after the final active assignment is completed'
);
select is(
  (select count(*)::int from public.care_tasks
   where family_id = 'a0510000-0000-4000-8000-000000000010'
     and title = 'Monthly task' and id <> 'a0510000-0000-4000-8000-000000000020'
     and due_date = '2026-02-28'),
  1,
  'exactly one next monthly task is created with end-of-month clamping'
);
select is(
  (select count(*)::int from public.task_assignments ta
   join public.care_tasks ct on ct.id = ta.task_id
   where ct.family_id = 'a0510000-0000-4000-8000-000000000010'
     and ct.id <> 'a0510000-0000-4000-8000-000000000020'
     and ct.title = 'Monthly task'),
  2,
  'next occurrence preserves the original non-declined assignees'
);

select * from finish();
rollback;
