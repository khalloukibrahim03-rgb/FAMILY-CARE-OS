begin;
select * from no_plan();

insert into auth.users (
  id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at
) values
  ('a0440000-0000-4000-8000-000000000001',
   'authenticated', 'authenticated', 'memory-a@example.invalid',
   '', now(), now(), now()),
  ('a0440000-0000-4000-8000-000000000002',
   'authenticated', 'authenticated', 'memory-b@example.invalid',
   '', now(), now(), now());

insert into public.families (id, name)
values
  ('a0440000-0000-4000-8000-000000000010', 'Memory Family A'),
  ('a0440000-0000-4000-8000-000000000020', 'Memory Family B');

insert into public.family_members (family_id, user_id, role)
values
  ('a0440000-0000-4000-8000-000000000010',
   'a0440000-0000-4000-8000-000000000001', 'owner'),
  ('a0440000-0000-4000-8000-000000000020',
   'a0440000-0000-4000-8000-000000000002', 'owner');

insert into public.family_memories
  (id, family_id, media_type, title, memory_date, created_by, storage_path)
values
  ('a0440000-0000-4000-8000-000000000101',
   'a0440000-0000-4000-8000-000000000010', 'photo', 'A photo memory',
   current_date, 'a0440000-0000-4000-8000-000000000001',
   'a0440000-0000-4000-8000-000000000010/memories/a0440000-0000-4000-8000-000000000101.jpg'),
  ('a0440000-0000-4000-8000-000000000102',
   'a0440000-0000-4000-8000-000000000020', 'photo', 'B photo memory',
   current_date, 'a0440000-0000-4000-8000-000000000002',
   'a0440000-0000-4000-8000-000000000020/memories/a0440000-0000-4000-8000-000000000102.jpg');

-- Seed Family B's object as the migration owner so Family A's select/delete
-- assertions prove the existing read/delete policies still isolate it.
insert into storage.objects (bucket_id, name, owner, owner_id, metadata)
values (
  'family-media',
  'a0440000-0000-4000-8000-000000000020/memories/a0440000-0000-4000-8000-000000000102.jpg',
  'a0440000-0000-4000-8000-000000000002',
  'a0440000-0000-4000-8000-000000000002',
  '{"mimetype":"image/jpeg","size":123}'::jsonb
);

set local role authenticated;
select set_config('request.jwt.claim.sub', 'a0440000-0000-4000-8000-000000000001', true);

select lives_ok(
  'insert into storage.objects (bucket_id, name, owner, owner_id, metadata) values (''family-media'', ''a0440000-0000-4000-8000-000000000010/memories/a0440000-0000-4000-8000-000000000101.jpg'', ''a0440000-0000-4000-8000-000000000001'', ''a0440000-0000-4000-8000-000000000001'', ''{"mimetype":"image/jpeg","size":123}''::jsonb)',
  'a family member can upload an object linked to their own photo memory'
);

select throws_ok(
  'insert into storage.objects (bucket_id, name, owner, owner_id, metadata) values (''family-media'', ''a0440000-0000-4000-8000-000000000020/memories/a0440000-0000-4000-8000-000000000102.jpg'', ''a0440000-0000-4000-8000-000000000001'', ''a0440000-0000-4000-8000-000000000001'', ''{"mimetype":"image/jpeg","size":123}''::jsonb)',
  '42501',
  'new row violates row-level security policy for table "objects"',
  'a family member cannot upload into another family memory path'
);

select is((select count(*)::int from storage.objects where bucket_id = 'family-media'), 1,
  'a family member can read only its own memory media object');

select set_config('storage.allow_delete_query', 'true', true);

select lives_ok(
  'delete from storage.objects where bucket_id = ''family-media'' and name = ''a0440000-0000-4000-8000-000000000020/memories/a0440000-0000-4000-8000-000000000102.jpg''',
  'cross-family memory media deletion is filtered by RLS'
);
select lives_ok(
  'delete from storage.objects where bucket_id = ''family-media'' and name = ''a0440000-0000-4000-8000-000000000010/memories/a0440000-0000-4000-8000-000000000101.jpg''',
  'the memory author can delete their own private photo object'
);
select is((select count(*)::int from storage.objects where bucket_id = 'family-media'), 0,
  'the authorized memory photo object is removed');
select set_config('storage.allow_delete_query', 'false', true);

reset role;
select is((select count(*)::int from storage.objects where bucket_id = 'family-media' and name like 'a0440000-0000-4000-8000-000000000020/%'), 1,
  'Family B media object remains unchanged');

select * from finish();
rollback;
