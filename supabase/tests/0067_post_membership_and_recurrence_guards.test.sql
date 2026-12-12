begin;
select plan(8);

insert into auth.users (
  id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at
) values
  ('a0670000-0000-4000-8000-000000000001',
   'authenticated', 'authenticated', 'owner-a067@example.invalid',
   '', now(), now(), now()),
  ('a0670000-0000-4000-8000-000000000002',
   'authenticated', 'authenticated', 'member-a067@example.invalid',
   '', now(), now(), now());

insert into public.families (id, name)
values ('a0670000-0000-4000-8000-000000000010', 'Phase 7 membership regression');

insert into public.family_members (family_id, user_id, role)
values
  ('a0670000-0000-4000-8000-000000000010',
   'a0670000-0000-4000-8000-000000000001', 'owner'),
  ('a0670000-0000-4000-8000-000000000010',
   'a0670000-0000-4000-8000-000000000002', 'member');

insert into public.care_tasks (
  id, family_id, title, priority, due_date, recurrence, created_by
) values (
  'a0670000-0000-4000-8000-000000000020',
  'a0670000-0000-4000-8000-000000000010',
  'Phase 7 recurring task regression',
  'medium', current_date, 'weekly',
  'a0670000-0000-4000-8000-000000000001'
);

insert into public.task_assignments (
  id, task_id, family_id, user_id, assigned_by, status
) values
  ('a0670000-0000-4000-8000-000000000030',
   'a0670000-0000-4000-8000-000000000020',
   'a0670000-0000-4000-8000-000000000010',
   'a0670000-0000-4000-8000-000000000001',
   'a0670000-0000-4000-8000-000000000001', 'assigned'),
  ('a0670000-0000-4000-8000-000000000031',
   'a0670000-0000-4000-8000-000000000020',
   'a0670000-0000-4000-8000-000000000010',
   'a0670000-0000-4000-8000-000000000002',
   'a0670000-0000-4000-8000-000000000001', 'assigned');

-- The member creates a post while still an active family member.
set local role authenticated;
select set_config(
  'request.jwt.claim.sub',
  'a0670000-0000-4000-8000-000000000002',
  true
);
select lives_ok(
  $$insert into public.family_posts (id, family_id, author_id, content)
    values (
      'a0670000-0000-4000-8000-000000000040',
      'a0670000-0000-4000-8000-000000000010',
      'a0670000-0000-4000-8000-000000000002',
      'Post created while membership was active'
    )
    returning id$$,
  'active family member can INSERT a post with RETURNING'
);
reset role;

-- The member leaves after the task and post have been assigned/created.
delete from public.family_members
where family_id = 'a0670000-0000-4000-8000-000000000010'
  and user_id = 'a0670000-0000-4000-8000-000000000002';

set local role authenticated;
select set_config(
  'request.jwt.claim.sub',
  'a0670000-0000-4000-8000-000000000002',
  true
);
select is(
  (select count(*)::int from public.family_posts
   where id = 'a0670000-0000-4000-8000-000000000040'),
  0,
  'former member cannot SELECT their own old post row'
);
reset role;

-- Complete the only remaining active member's assignment. The removed
-- member's stale assignment must not keep the task open or be copied forward.
set local role authenticated;
select set_config(
  'request.jwt.claim.sub',
  'a0670000-0000-4000-8000-000000000001',
  true
);
select lives_ok(
  $$select public.complete_family_task_assignment(
      'a0670000-0000-4000-8000-000000000020',
      'a0670000-0000-4000-8000-000000000030'
    )$$,
  'active member can complete task after another assignee leaves'
);
reset role;

select is(
  (select status::text from public.care_tasks
   where id = 'a0670000-0000-4000-8000-000000000020'),
  'done',
  'stale former-member assignment does not keep original task open'
);
select is(
  (select count(*)::int from public.care_tasks
   where family_id = 'a0670000-0000-4000-8000-000000000010'
     and title = 'Phase 7 recurring task regression'
     and due_date = current_date + 7),
  1,
  'weekly recurring task is created after active assignments are complete'
);
select is(
  (select count(*)::int
   from public.task_assignments ta
   join public.care_tasks t on t.id = ta.task_id
   where t.family_id = 'a0670000-0000-4000-8000-000000000010'
     and t.title = 'Phase 7 recurring task regression'
     and t.due_date = current_date + 7
     and ta.user_id = 'a0670000-0000-4000-8000-000000000001'),
  1,
  'next recurrence is assigned to the active member'
);
select is(
  (select count(*)::int
   from public.task_assignments ta
   join public.care_tasks t on t.id = ta.task_id
   where t.family_id = 'a0670000-0000-4000-8000-000000000010'
     and t.title = 'Phase 7 recurring task regression'
     and t.due_date = current_date + 7
     and ta.user_id = 'a0670000-0000-4000-8000-000000000002'),
  0,
  'former member is not assigned to the next recurrence'
);
select is(
  (select count(*)::int from public.task_assignments
   where task_id = 'a0670000-0000-4000-8000-000000000020'
     and user_id = 'a0670000-0000-4000-8000-000000000002'),
  1,
  'historical assignment is preserved for audit'
);

select * from finish();
rollback;
