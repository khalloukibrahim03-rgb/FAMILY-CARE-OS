begin;
select * from no_plan();

insert into auth.users (
  id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at
) values
  ('a0580000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'media-owner@example.invalid', '', now(), now(), now()),
  ('a0580000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'media-former-member@example.invalid', '', now(), now(), now());

insert into public.families (id, name)
values ('a0580000-0000-4000-8000-000000000010', 'Media membership family');

insert into public.family_members (family_id, user_id, role)
values
  ('a0580000-0000-4000-8000-000000000010', 'a0580000-0000-4000-8000-000000000001', 'owner'),
  ('a0580000-0000-4000-8000-000000000010', 'a0580000-0000-4000-8000-000000000002', 'member');

insert into public.family_memories
  (id, family_id, media_type, title, memory_date, created_by, storage_path)
values (
  'a0580000-0000-4000-8000-000000000020',
  'a0580000-0000-4000-8000-000000000010',
  'photo', 'Former member photo', current_date,
  'a0580000-0000-4000-8000-000000000002',
  'a0580000-0000-4000-8000-000000000010/memories/a0580000-0000-4000-8000-000000000020.jpg'
);

-- Seed the object as the migration owner, then test with the creator's JWT.
insert into storage.objects (bucket_id, name, owner, owner_id, metadata)
values (
  'family-media',
  'a0580000-0000-4000-8000-000000000010/memories/a0580000-0000-4000-8000-000000000020.jpg',
  'a0580000-0000-4000-8000-000000000002',
  'a0580000-0000-4000-8000-000000000002',
  '{"mimetype":"image/jpeg","size":123}'::jsonb
);

set local role authenticated;
select set_config('request.jwt.claim.sub', 'a0580000-0000-4000-8000-000000000002', true);
select set_config('storage.allow_delete_query', 'true', true);

select lives_ok(
  'delete from storage.objects where bucket_id = ''family-media'' and name = ''a0580000-0000-4000-8000-000000000010/memories/a0580000-0000-4000-8000-000000000020.jpg''',
  'an active memory creator can delete their private media object'
);

reset role;
select is(
  (select count(*)::int from storage.objects
   where bucket_id = 'family-media'
     and name = 'a0580000-0000-4000-8000-000000000010/memories/a0580000-0000-4000-8000-000000000020.jpg'),
  0,
  'an active memory creator actually removes the media object'
);

select set_config('request.jwt.claim.sub', 'a0580000-0000-4000-8000-000000000001', true);
delete from public.family_members
where family_id = 'a0580000-0000-4000-8000-000000000010'
  and user_id = 'a0580000-0000-4000-8000-000000000002';

-- Re-seed the object to verify that the removed creator cannot delete it.
insert into storage.objects (bucket_id, name, owner, owner_id, metadata)
values (
  'family-media',
  'a0580000-0000-4000-8000-000000000010/memories/a0580000-0000-4000-8000-000000000020.jpg',
  'a0580000-0000-4000-8000-000000000002',
  'a0580000-0000-4000-8000-000000000002',
  '{"mimetype":"image/jpeg","size":123}'::jsonb
);

set local role authenticated;
select set_config('request.jwt.claim.sub', 'a0580000-0000-4000-8000-000000000002', true);
select set_config('storage.allow_delete_query', 'true', true);

select lives_ok(
  'delete from storage.objects where bucket_id = ''family-media'' and name = ''a0580000-0000-4000-8000-000000000010/memories/a0580000-0000-4000-8000-000000000020.jpg''',
  'a former family member cannot delete their old memory media object'
);

reset role;
select is(
  (select count(*)::int from storage.objects
   where bucket_id = 'family-media'
     and name = 'a0580000-0000-4000-8000-000000000010/memories/a0580000-0000-4000-8000-000000000020.jpg'),
  1,
  'the former member media object remains stored'
);

select ok(
  (
    select (
      pg_catalog.length(pg_catalog.lower(qual))
      - pg_catalog.length(
          pg_catalog.replace(
            pg_catalog.lower(qual),
            'is_family_member',
            ''
          )
        )
    ) / pg_catalog.length('is_family_member') >= 3
    from pg_catalog.pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'family_media_delete'
  ),
  'family-media deletion requires active membership in Council, Memory, and Album branches'
);

select * from finish();
rollback;
