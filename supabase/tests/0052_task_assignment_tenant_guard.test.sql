begin;
select plan(4);

insert into auth.users (
  id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at
) values
  ('a0520000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'tenant-owner@example.invalid', '', now(), now(), now()),
  ('a0520000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'tenant-member@example.invalid', '', now(), now(), now()),
  ('a0520000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'tenant-other@example.invalid', '', now(), now(), now());

insert into public.families (id, name)
values
  ('a0520000-0000-4000-8000-000000000010', 'Tenant family A'),
  ('a0520000-0000-4000-8000-000000000020', 'Tenant family B');

insert into public.family_members (family_id, user_id, role)
values
  ('a0520000-0000-4000-8000-000000000010', 'a0520000-0000-4000-8000-000000000001', 'owner'),
  ('a0520000-0000-4000-8000-000000000010', 'a0520000-0000-4000-8000-000000000002', 'member'),
  ('a0520000-0000-4000-8000-000000000020', 'a0520000-0000-4000-8000-000000000003', 'owner');

insert into public.care_tasks (id, family_id, title, created_by)
values
  ('a0520000-0000-4000-8000-000000000030', 'a0520000-0000-4000-8000-000000000010', 'Family A task', 'a0520000-0000-4000-8000-000000000001'),
  ('a0520000-0000-4000-8000-000000000040', 'a0520000-0000-4000-8000-000000000020', 'Family B task', 'a0520000-0000-4000-8000-000000000003');

insert into public.task_assignments (id, task_id, family_id, user_id, assigned_by, status)
values (
  'a0520000-0000-4000-8000-000000000050',
  'a0520000-0000-4000-8000-000000000030',
  'a0520000-0000-4000-8000-000000000010',
  'a0520000-0000-4000-8000-000000000002',
  'a0520000-0000-4000-8000-000000000001',
  'assigned'
);

set local role authenticated;
select set_config('request.jwt.claim.sub', 'a0520000-0000-4000-8000-000000000002', true);

select throws_ok(
  $$insert into public.task_assignments
    (task_id, family_id, user_id, assigned_by, status)
    values (
      'a0520000-0000-4000-8000-000000000040',
      'a0520000-0000-4000-8000-000000000010',
      'a0520000-0000-4000-8000-000000000002',
      'a0520000-0000-4000-8000-000000000002',
      'assigned'
    )$$,
  '23514',
  'task and assignment must belong to the same family',
  'a member cannot attach an assignment in their family to another family task'
);

select lives_ok(
  $$update public.care_tasks
    set title = 'Unauthorized edit'
    where id = 'a0520000-0000-4000-8000-000000000030'$$,
  'an assignee cannot directly update the parent task row'
);

reset role;
select is(
  (select title from public.care_tasks where id = 'a0520000-0000-4000-8000-000000000030'),
  'Family A task',
  'the assignee direct update is filtered by RLS'
);

select is(
  (select count(*)::int from public.task_assignments
   where task_id = 'a0520000-0000-4000-8000-000000000040'),
  0,
  'no cross-family assignment row was persisted'
);

select * from finish();
rollback;
