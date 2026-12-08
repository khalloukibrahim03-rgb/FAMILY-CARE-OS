begin;
select * from no_plan();

insert into auth.users (
  id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at
) values
  ('a0460000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'media-member@example.invalid', '', now(), now(), now()),
  ('a0460000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'media-owner-a@example.invalid', '', now(), now(), now()),
  ('a0460000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'media-owner-b@example.invalid', '', now(), now(), now());

insert into public.families (id, name)
values
  ('a0460000-0000-4000-8000-000000000010', 'Tenant A'),
  ('a0460000-0000-4000-8000-000000000020', 'Tenant B');

insert into public.family_members (family_id, user_id, role)
values
  ('a0460000-0000-4000-8000-000000000010', 'a0460000-0000-4000-8000-000000000002', 'owner'),
  ('a0460000-0000-4000-8000-000000000020', 'a0460000-0000-4000-8000-000000000003', 'owner'),
  ('a0460000-0000-4000-8000-000000000010', 'a0460000-0000-4000-8000-000000000001', 'member'),
  ('a0460000-0000-4000-8000-000000000020', 'a0460000-0000-4000-8000-000000000001', 'member');

insert into public.family_albums (id, family_id, title, created_by)
values
  ('a0460000-0000-4000-8000-000000000101', 'a0460000-0000-4000-8000-000000000010', 'Album A', 'a0460000-0000-4000-8000-000000000001'),
  ('a0460000-0000-4000-8000-000000000102', 'a0460000-0000-4000-8000-000000000020', 'Album B', 'a0460000-0000-4000-8000-000000000003');

insert into public.family_memories
  (id, family_id, album_id, media_type, storage_path, title, memory_date, created_by)
values
  ('a0460000-0000-4000-8000-000000000201',
   'a0460000-0000-4000-8000-000000000010',
   'a0460000-0000-4000-8000-000000000101',
   'photo', null, 'Tenant A memory', current_date,
   'a0460000-0000-4000-8000-000000000001');

set local role authenticated;
select set_config('request.jwt.claim.sub', 'a0460000-0000-4000-8000-000000000001', true);

select lives_ok(
  'update public.family_memories set title = ''Updated title'' where id = ''a0460000-0000-4000-8000-000000000201''',
  'an active family member can edit their own memory'
);

select lives_ok(
  'update public.family_memories set storage_path = ''a0460000-0000-4000-8000-000000000010/memories/a0460000-0000-4000-8000-000000000201.jpg'' where id = ''a0460000-0000-4000-8000-000000000201''',
  'a new memory can link its first storage object within its own family folder'
);

select throws_ok(
  'update public.family_memories set family_id = ''a0460000-0000-4000-8000-000000000020'' where id = ''a0460000-0000-4000-8000-000000000201''',
  '23514', 'family_id is immutable on family_memories',
  'a member cannot move their memory to another family, even if they belong to both'
);

select throws_ok(
  'update public.family_memories set created_by = ''a0460000-0000-4000-8000-000000000002'' where id = ''a0460000-0000-4000-8000-000000000201''',
  '42501', 'family_media_creator_immutable',
  'a memory creator cannot be reassigned'
);

select throws_ok(
  'update public.family_memories set media_type = ''video'' where id = ''a0460000-0000-4000-8000-000000000201''',
  '42501', 'family_memory_media_type_immutable',
  'a memory media type cannot be changed after creation'
);

select throws_ok(
  'update public.family_memories set storage_path = ''a0460000-0000-4000-8000-000000000020/memories/other.jpg'' where id = ''a0460000-0000-4000-8000-000000000201''',
  '42501', 'family_memory_storage_path_immutable',
  'a linked memory object path cannot be replaced or redirected'
);

select throws_ok(
  'update public.family_memories set album_id = ''a0460000-0000-4000-8000-000000000102'' where id = ''a0460000-0000-4000-8000-000000000201''',
  'P0001', 'memory album must belong to the same family',
  'a memory cannot be assigned to an album in another family'
);

reset role;
select set_config('request.jwt.claim.sub', 'a0460000-0000-4000-8000-000000000002', true);
delete from public.family_members
where family_id = 'a0460000-0000-4000-8000-000000000010'
  and user_id = 'a0460000-0000-4000-8000-000000000001';

set local role authenticated;
select set_config('request.jwt.claim.sub', 'a0460000-0000-4000-8000-000000000001', true);

select lives_ok(
  'update public.family_memories set title = ''Former member edit'' where id = ''a0460000-0000-4000-8000-000000000201''',
  'a former member update is filtered by row-level security'
);

select lives_ok(
  'delete from public.family_memories where id = ''a0460000-0000-4000-8000-000000000201''',
  'a former member delete is filtered by row-level security'
);

select lives_ok(
  'update public.family_albums set title = ''Former member edit'' where id = ''a0460000-0000-4000-8000-000000000101''',
  'a former member album update is filtered by row-level security'
);

select lives_ok(
  'delete from public.family_albums where id = ''a0460000-0000-4000-8000-000000000101''',
  'a former member album delete is filtered by row-level security'
);

reset role;
select is(
  (select title from public.family_memories where id = 'a0460000-0000-4000-8000-000000000201'),
  'Updated title',
  'former-member updates did not alter the original memory'
);
select is(
  (select count(*)::int from public.family_memories where id = 'a0460000-0000-4000-8000-000000000201'),
  1,
  'former-member deletion did not remove the original memory'
);
select is(
  (select title from public.family_albums where id = 'a0460000-0000-4000-8000-000000000101'),
  'Album A',
  'former-member updates did not alter the original album'
);
select is(
  (select count(*)::int from public.family_albums where id = 'a0460000-0000-4000-8000-000000000101'),
  1,
  'former-member deletion did not remove the original album'
);

select * from finish();
rollback;
