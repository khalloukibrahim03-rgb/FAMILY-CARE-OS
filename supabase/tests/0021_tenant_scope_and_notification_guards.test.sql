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
