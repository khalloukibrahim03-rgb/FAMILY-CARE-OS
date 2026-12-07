begin;
select * from no_plan();

insert into auth.users (
  id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at
) values
  ('a0210000-0000-4000-8000-000000000001',
   'authenticated', 'authenticated', 'tenant-a@example.invalid',
   '', now(), now(), now()),
  ('a0210000-0000-4000-8000-000000000002',
   'authenticated', 'authenticated', 'tenant-b@example.invalid',
   '', now(), now(), now());

insert into public.families (id, name)
values
  ('a0210000-0000-4000-8000-000000000010', 'Tenant A'),
  ('a0210000-0000-4000-8000-000000000020', 'Tenant B');

insert into public.family_members (family_id, user_id, role)
values
  ('a0210000-0000-4000-8000-000000000010',
   'a0210000-0000-4000-8000-000000000001', 'owner'),
  ('a0210000-0000-4000-8000-000000000020',
   'a0210000-0000-4000-8000-000000000002', 'owner');

insert into public.family_posts (id, family_id, author_id, content)
values (
  'a0210000-0000-4000-8000-000000000100',
  'a0210000-0000-4000-8000-000000000010',
  'a0210000-0000-4000-8000-000000000001',
  'Private family update'
);

select throws_ok(
  $$update public.family_posts
    set family_id = 'a0210000-0000-4000-8000-000000000020'
    where id = 'a0210000-0000-4000-8000-000000000100'$$,
  '23514',
  'family_id is immutable on family_posts',
  'a post cannot be moved to another family'
);


select throws_ok(
  $cmd$insert into public.post_comments (family_id, post_id, author_id, content)
    values (
      'a0210000-0000-4000-8000-000000000020',
      'a0210000-0000-4000-8000-000000000100',
      'a0210000-0000-4000-8000-000000000002',
      'Cross-family comment'
    )$cmd$,
  'P0001',
  'post_comments family must match its post',
  'a comment cannot reference a post in another family'
);

select throws_ok(
  $cmd$insert into public.post_media
    (family_id, post_id, media_type, storage_path, mime_type)
    values (
      'a0210000-0000-4000-8000-000000000020',
      'a0210000-0000-4000-8000-000000000100',
      'image', 'a0210000-0000-4000-8000-000000000020/photo.jpg', 'image/jpeg'
    )$cmd$,
  'P0001',
  'post_media family must match its post',
  'post media cannot reference a post in another family'
);

insert into public.care_tasks (id, family_id, title, created_by)
values (
  'a0210000-0000-4000-8000-000000000300',
  'a0210000-0000-4000-8000-000000000010',
  'Family A task',
  'a0210000-0000-4000-8000-000000000001'
);

select throws_ok(
  $cmd$insert into public.task_assignments
    (family_id, task_id, user_id, assigned_by)
    values (
      'a0210000-0000-4000-8000-000000000020',
      'a0210000-0000-4000-8000-000000000300',
      'a0210000-0000-4000-8000-000000000002',
      'a0210000-0000-4000-8000-000000000002'
    )$cmd$,
  'P0001',
  'task assignment family must match its task',
  'a task assignment cannot point to a task in another family'
);

insert into public.medications (id, family_id, name, created_by)
values (
  'a0210000-0000-4000-8000-000000000400',
  'a0210000-0000-4000-8000-000000000010',
  'Test medication',
  'a0210000-0000-4000-8000-000000000001'
);

select throws_ok(
  $cmd$insert into public.medication_schedules
    (family_id, medication_id, time_of_day)
    values (
      'a0210000-0000-4000-8000-000000000020',
      'a0210000-0000-4000-8000-000000000400',
      '08:00'
    )$cmd$,
  'P0001',
  'medication schedule family must match its medication',
  'a medication schedule cannot cross family boundaries'
);

insert into public.medication_schedules
  (id, family_id, medication_id, time_of_day)
values (
  'a0210000-0000-4000-8000-000000000401',
  'a0210000-0000-4000-8000-000000000010',
  'a0210000-0000-4000-8000-000000000400',
  '08:00'
);

insert into public.medications (id, family_id, name, created_by)
values (
  'a0210000-0000-4000-8000-000000000402',
  'a0210000-0000-4000-8000-000000000020',
  'Tenant B medication',
  'a0210000-0000-4000-8000-000000000002'
);

insert into public.medication_schedules
  (id, family_id, medication_id, time_of_day)
values (
  'a0210000-0000-4000-8000-000000000403',
  'a0210000-0000-4000-8000-000000000020',
  'a0210000-0000-4000-8000-000000000402',
  '09:00'
);

select throws_ok(
  $cmd$insert into public.medication_logs
    (family_id, medication_id, logged_by, taken)
    values (
      'a0210000-0000-4000-8000-000000000020',
      'a0210000-0000-4000-8000-000000000400',
      'a0210000-0000-4000-8000-000000000002',
      true
    )$cmd$,
  'P0001',
  'medication log family must match its medication',
  'a medication log cannot reference another family medication'
);

select throws_ok(
  $cmd$insert into public.medication_logs
    (family_id, medication_id, schedule_id, logged_by, taken)
    values (
      'a0210000-0000-4000-8000-000000000010',
      'a0210000-0000-4000-8000-000000000400',
      'a0210000-0000-4000-8000-000000000403',
      'a0210000-0000-4000-8000-000000000001',
      true
    )$cmd$,
  'P0001',
  'medication log schedule must match its medication and family',
  'a medication log cannot reference another family schedule'
);

select lives_ok(
  $cmd$insert into public.medication_logs
    (family_id, medication_id, schedule_id, logged_by, taken)
    values (
      'a0210000-0000-4000-8000-000000000010',
      'a0210000-0000-4000-8000-000000000400',
      'a0210000-0000-4000-8000-000000000401',
      'a0210000-0000-4000-8000-000000000001',
      true
    )$cmd$,
  'a family member can record a dose for a matching medication schedule'
);

insert into public.family_albums (id, family_id, title, created_by)
values (
  'a0210000-0000-4000-8000-000000000500',
  'a0210000-0000-4000-8000-000000000010',
  'Family A album',
  'a0210000-0000-4000-8000-000000000001'
);

select throws_ok(
  $cmd$insert into public.family_memories
    (family_id, album_id, media_type, title, created_by)
    values (
      'a0210000-0000-4000-8000-000000000020',
      'a0210000-0000-4000-8000-000000000500',
      'note',
      'Cross-family memory',
      'a0210000-0000-4000-8000-000000000002'
    )$cmd$,
  'P0001',
  'memory album must belong to the same family',
  'a memory cannot be attached to another family album'
);

insert into public.notifications (id, recipient_id, type, title, body)
values (
  'a0210000-0000-4000-8000-000000000200',
  'a0210000-0000-4000-8000-000000000001',
  'system',
  'Server notification',
  'Original body'
);

select throws_ok(
  $$update public.notifications set title = 'Forged title'
    where id = 'a0210000-0000-4000-8000-000000000200'$$,
  '23514',
  'notifications are read-only except read_at',
  'a recipient cannot edit notification content'
);

select lives_ok(
  $$update public.notifications set read_at = now()
    where id = 'a0210000-0000-4000-8000-000000000200'$$,
  'a recipient can mark a notification as read'
);

select ok(
  (select read_at is not null from public.notifications
   where id = 'a0210000-0000-4000-8000-000000000200'),
  'notification read state is persisted'
);

select * from finish();
rollback;
