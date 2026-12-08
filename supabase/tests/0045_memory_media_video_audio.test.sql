begin;
select * from no_plan();

insert into auth.users (
  id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at
) values
  ('a0450000-0000-4000-8000-000000000001',
   'authenticated', 'authenticated', 'memory-media-a@example.invalid',
   '', now(), now(), now()),
  ('a0450000-0000-4000-8000-000000000002',
   'authenticated', 'authenticated', 'memory-media-b@example.invalid',
   '', now(), now(), now());

insert into public.families (id, name)
values
  ('a0450000-0000-4000-8000-000000000010', 'Memory Media Family A'),
  ('a0450000-0000-4000-8000-000000000020', 'Memory Media Family B');

insert into public.family_members (family_id, user_id, role)
values
  ('a0450000-0000-4000-8000-000000000010',
   'a0450000-0000-4000-8000-000000000001', 'owner'),
  ('a0450000-0000-4000-8000-000000000020',
   'a0450000-0000-4000-8000-000000000002', 'owner');

insert into public.family_memories
  (id, family_id, media_type, title, memory_date, created_by, storage_path)
values
  ('a0450000-0000-4000-8000-000000000101',
   'a0450000-0000-4000-8000-000000000010', 'video', 'MP4 video',
   current_date, 'a0450000-0000-4000-8000-000000000001',
   'a0450000-0000-4000-8000-000000000010/memories/a0450000-0000-4000-8000-000000000101.mp4'),
  ('a0450000-0000-4000-8000-000000000102',
   'a0450000-0000-4000-8000-000000000010', 'video', 'QuickTime video',
   current_date, 'a0450000-0000-4000-8000-000000000001',
   'a0450000-0000-4000-8000-000000000010/memories/a0450000-0000-4000-8000-000000000102.mov'),
  ('a0450000-0000-4000-8000-000000000103',
   'a0450000-0000-4000-8000-000000000010', 'audio', 'M4A voice memory',
   current_date, 'a0450000-0000-4000-8000-000000000001',
   'a0450000-0000-4000-8000-000000000010/memories/a0450000-0000-4000-8000-000000000103.m4a'),
  ('a0450000-0000-4000-8000-000000000104',
   'a0450000-0000-4000-8000-000000000010', 'audio', 'Web voice memory',
   current_date, 'a0450000-0000-4000-8000-000000000001',
   'a0450000-0000-4000-8000-000000000010/memories/a0450000-0000-4000-8000-000000000104.webm'),
  ('a0450000-0000-4000-8000-000000000105',
   'a0450000-0000-4000-8000-000000000010', 'video', 'Oversized video',
   current_date, 'a0450000-0000-4000-8000-000000000001',
   'a0450000-0000-4000-8000-000000000010/memories/a0450000-0000-4000-8000-000000000105.mp4'),
  ('a0450000-0000-4000-8000-000000000106',
   'a0450000-0000-4000-8000-000000000010', 'audio', 'Oversized audio',
   current_date, 'a0450000-0000-4000-8000-000000000001',
   'a0450000-0000-4000-8000-000000000010/memories/a0450000-0000-4000-8000-000000000106.m4a'),
  ('a0450000-0000-4000-8000-000000000107',
   'a0450000-0000-4000-8000-000000000010', 'audio', 'Wrong MIME audio',
   current_date, 'a0450000-0000-4000-8000-000000000001',
   'a0450000-0000-4000-8000-000000000010/memories/a0450000-0000-4000-8000-000000000107.m4a');

select is(
  (select 'audio/webm' = any(allowed_mime_types) from storage.buckets where id = 'family-media'),
  true,
  'family-media bucket allows browser voice recordings'
);

set local role authenticated;
select set_config('request.jwt.claim.sub', 'a0450000-0000-4000-8000-000000000001', true);

select lives_ok(
  $$insert into storage.objects (bucket_id, name, owner, owner_id, metadata)
    values ('family-media', 'a0450000-0000-4000-8000-000000000010/memories/a0450000-0000-4000-8000-000000000101.mp4',
      'a0450000-0000-4000-8000-000000000001', 'a0450000-0000-4000-8000-000000000001',
      '{"mimetype":"video/mp4","size":1048576}'::jsonb)$$,
  'a family member can upload a supported MP4 memory'
);

select lives_ok(
  $$insert into storage.objects (bucket_id, name, owner, owner_id, metadata)
    values ('family-media', 'a0450000-0000-4000-8000-000000000010/memories/a0450000-0000-4000-8000-000000000102.mov',
      'a0450000-0000-4000-8000-000000000001', 'a0450000-0000-4000-8000-000000000001',
      '{"mimetype":"video/quicktime","size":1048576}'::jsonb)$$,
  'a family member can upload a supported QuickTime memory'
);

select lives_ok(
  $$insert into storage.objects (bucket_id, name, owner, owner_id, metadata)
    values ('family-media', 'a0450000-0000-4000-8000-000000000010/memories/a0450000-0000-4000-8000-000000000103.m4a',
      'a0450000-0000-4000-8000-000000000001', 'a0450000-0000-4000-8000-000000000001',
      '{"mimetype":"audio/m4a","size":1048576}'::jsonb)$$,
  'a family member can upload a supported M4A voice memory'
);

select lives_ok(
  $$insert into storage.objects (bucket_id, name, owner, owner_id, metadata)
    values ('family-media', 'a0450000-0000-4000-8000-000000000010/memories/a0450000-0000-4000-8000-000000000104.webm',
      'a0450000-0000-4000-8000-000000000001', 'a0450000-0000-4000-8000-000000000001',
      '{"mimetype":"audio/webm","size":1048576}'::jsonb)$$,
  'a family member can upload a browser WebM voice memory'
);

select throws_ok(
  $$insert into storage.objects (bucket_id, name, owner, owner_id, metadata)
    values ('family-media', 'a0450000-0000-4000-8000-000000000010/memories/a0450000-0000-4000-8000-000000000105.mp4',
      'a0450000-0000-4000-8000-000000000001', 'a0450000-0000-4000-8000-000000000001',
      '{"mimetype":"video/mp4","size":52428801}'::jsonb)$$,
  '42501',
  'new row violates row-level security policy for table "objects"',
  'Storage rejects videos larger than 50 MiB'
);

select throws_ok(
  $$insert into storage.objects (bucket_id, name, owner, owner_id, metadata)
    values ('family-media', 'a0450000-0000-4000-8000-000000000010/memories/a0450000-0000-4000-8000-000000000106.m4a',
      'a0450000-0000-4000-8000-000000000001', 'a0450000-0000-4000-8000-000000000001',
      '{"mimetype":"audio/m4a","size":15728641}'::jsonb)$$,
  '42501',
  'new row violates row-level security policy for table "objects"',
  'Storage rejects audio larger than 15 MiB'
);

select throws_ok(
  $$insert into storage.objects (bucket_id, name, owner, owner_id, metadata)
    values ('family-media', 'a0450000-0000-4000-8000-000000000010/memories/a0450000-0000-4000-8000-000000000107.m4a',
      'a0450000-0000-4000-8000-000000000001', 'a0450000-0000-4000-8000-000000000001',
      '{"mimetype":"video/mp4","size":1048576}'::jsonb)$$,
  '42501',
  'new row violates row-level security policy for table "objects"',
  'Storage rejects a media type that does not match the memory record'
);

select is((select count(*)::int from storage.objects where bucket_id = 'family-media'), 4,
  'only the four authorized media objects were uploaded');

reset role;
select * from finish();
rollback;
