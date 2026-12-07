begin;
select * from no_plan();

insert into auth.users (
  id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at
) values
  ('a0270000-0000-4000-8000-000000000001',
   'authenticated', 'authenticated', 'active-owner@example.invalid',
   '', now(), now(), now()),
  ('a0270000-0000-4000-8000-000000000002',
   'authenticated', 'authenticated', 'removed-member@example.invalid',
   '', now(), now(), now());

insert into public.families (id, name)
values ('a0270000-0000-4000-8000-000000000010', 'Membership revocation test');

insert into public.family_members (family_id, user_id, role)
values
  ('a0270000-0000-4000-8000-000000000010',
   'a0270000-0000-4000-8000-000000000001', 'owner'),
  ('a0270000-0000-4000-8000-000000000010',
   'a0270000-0000-4000-8000-000000000002', 'member');

insert into public.family_posts (id, family_id, author_id, content)
values (
  'a0270000-0000-4000-8000-000000000101',
  'a0270000-0000-4000-8000-000000000010',
  'a0270000-0000-4000-8000-000000000002',
  'Former member post'
);

insert into public.post_media
  (id, post_id, family_id, media_type, storage_path, mime_type)
values (
  'a0270000-0000-4000-8000-000000000201',
  'a0270000-0000-4000-8000-000000000101',
  'a0270000-0000-4000-8000-000000000010',
  'image',
  'a0270000-0000-4000-8000-000000000010/a0270000-0000-4000-8000-000000000101/former.jpg',
  'image/jpeg'
);

insert into storage.objects (bucket_id, name)
values (
  'family-media',
  'a0270000-0000-4000-8000-000000000010/a0270000-0000-4000-8000-000000000101/former.jpg'
);

insert into public.care_tasks (id, family_id, title, created_by)
values (
  'a0270000-0000-4000-8000-000000000301',
  'a0270000-0000-4000-8000-000000000010',
  'Former member task',
  'a0270000-0000-4000-8000-000000000002'
);

insert into public.medications (id, family_id, name, created_by)
values (
  'a0270000-0000-4000-8000-000000000401',
  'a0270000-0000-4000-8000-000000000010',
  'Former member medication',
  'a0270000-0000-4000-8000-000000000002'
);

insert into public.appointments
  (id, family_id, title, appointment_at, created_by)
values (
  'a0270000-0000-4000-8000-000000000501',
  'a0270000-0000-4000-8000-000000000010',
  'Former member appointment', now() + interval '1 day',
  'a0270000-0000-4000-8000-000000000002'
);

insert into public.family_events
  (id, family_id, title, event_date, created_by)
values (
  'a0270000-0000-4000-8000-000000000601',
  'a0270000-0000-4000-8000-000000000010',
  'Former member event', current_date + 1,
  'a0270000-0000-4000-8000-000000000002'
);

insert into public.family_albums
  (id, family_id, title, created_by)
values (
  'a0270000-0000-4000-8000-000000000701',
  'a0270000-0000-4000-8000-000000000010',
  'Former member album',
  'a0270000-0000-4000-8000-000000000002'
);

insert into public.family_memories
  (id, family_id, media_type, title, created_by)
values (
  'a0270000-0000-4000-8000-000000000801',
  'a0270000-0000-4000-8000-000000000010',
  'note', 'Former member memory',
  'a0270000-0000-4000-8000-000000000002'
);

delete from public.family_members
where family_id = 'a0270000-0000-4000-8000-000000000010'
  and user_id = 'a0270000-0000-4000-8000-000000000002';

set local role authenticated;
select set_config(
  'request.jwt.claim.sub',
  'a0270000-0000-4000-8000-000000000002',
  true
);

select is(
  (select count(*)::int from public.family_posts),
  0,
  'removed member cannot read their former family posts'
);
select is(
  (select count(*)::int from public.care_tasks),
  0,
  'removed member cannot read their former family tasks'
);
select is(
  (select count(*)::int from storage.objects
   where bucket_id = 'family-media'
     and name = 'a0270000-0000-4000-8000-000000000010/a0270000-0000-4000-8000-000000000101/former.jpg'),
  0,
  'removed member cannot read media from their former family'
);

update public.care_tasks
set title = 'Unauthorized change'
where id = 'a0270000-0000-4000-8000-000000000301';
update public.medications
set name = 'Unauthorized medication change'
where id = 'a0270000-0000-4000-8000-000000000401';
update public.appointments
set title = 'Unauthorized appointment change'
where id = 'a0270000-0000-4000-8000-000000000501';
update public.family_events
set title = 'Unauthorized event change'
where id = 'a0270000-0000-4000-8000-000000000601';
update public.family_albums
set title = 'Unauthorized album change'
where id = 'a0270000-0000-4000-8000-000000000701';
update public.family_memories
set title = 'Unauthorized memory change'
where id = 'a0270000-0000-4000-8000-000000000801';
delete from public.family_posts
where id = 'a0270000-0000-4000-8000-000000000101';
delete from storage.objects
where bucket_id = 'family-media'
  and name = 'a0270000-0000-4000-8000-000000000010/a0270000-0000-4000-8000-000000000101/former.jpg';

reset role;

select is(
  (select title from public.care_tasks
   where id = 'a0270000-0000-4000-8000-000000000301'),
  'Former member task',
  'removed member cannot update an authored task'
);
select is(
  (select name from public.medications
   where id = 'a0270000-0000-4000-8000-000000000401'),
  'Former member medication',
  'removed member cannot update an authored medication'
);
select is(
  (select title from public.appointments
   where id = 'a0270000-0000-4000-8000-000000000501'),
  'Former member appointment',
  'removed member cannot update an authored appointment'
);
select is(
  (select title from public.family_events
   where id = 'a0270000-0000-4000-8000-000000000601'),
  'Former member event',
  'removed member cannot update an authored event'
);
select is(
  (select title from public.family_albums
   where id = 'a0270000-0000-4000-8000-000000000701'),
  'Former member album',
  'removed member cannot update an authored album'
);
select is(
  (select title from public.family_memories
   where id = 'a0270000-0000-4000-8000-000000000801'),
  'Former member memory',
  'removed member cannot update an authored memory'
);
select is(
  (select count(*)::int from public.family_posts
   where id = 'a0270000-0000-4000-8000-000000000101'),
  1,
  'removed member cannot delete their former family post'
);
select is(
  (select count(*)::int from storage.objects
   where bucket_id = 'family-media'
     and name = 'a0270000-0000-4000-8000-000000000010/a0270000-0000-4000-8000-000000000101/former.jpg'),
  1,
  'removed member cannot delete media from their former family'
);

select * from finish();
rollback;
