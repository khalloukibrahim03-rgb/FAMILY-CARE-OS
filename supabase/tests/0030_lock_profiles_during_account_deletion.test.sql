begin;
select * from no_plan();

select ok(
  has_table_privilege('service_role', 'public.profiles', 'DELETE')
  and has_table_privilege('supabase_auth_admin', 'public.profiles', 'DELETE'),
  'trusted Auth and service roles retain profile deletion privileges'
);

insert into auth.users (
  id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at
) values
  ('a0290000-0000-4000-8000-000000000001',
   'authenticated', 'authenticated', 'deletion-owner@example.invalid',
   '', now(), now(), now()),
  ('a0290000-0000-4000-8000-000000000002',
   'authenticated', 'authenticated', 'deletion-member@example.invalid',
   '', now(), now(), now());

insert into public.families (id, name)
values ('a0290000-0000-4000-8000-000000000010', 'Profile deletion lock test');

insert into public.family_members (family_id, user_id, role)
values
  ('a0290000-0000-4000-8000-000000000010',
   'a0290000-0000-4000-8000-000000000001', 'owner'),
  ('a0290000-0000-4000-8000-000000000010',
   'a0290000-0000-4000-8000-000000000002', 'member');

insert into public.family_posts (id, family_id, author_id, content)
values (
  'a0290000-0000-4000-8000-000000000101',
  'a0290000-0000-4000-8000-000000000010',
  'a0290000-0000-4000-8000-000000000002',
  'Post by account pending deletion'
);

select is(
  public.prepare_account_deletion('a0290000-0000-4000-8000-000000000002'),
  '{}'::uuid[],
  'preparing a non-owner account does not mark the shared family for deletion'
);

select is(
  (select deletion_pending from public.profiles
   where id = 'a0290000-0000-4000-8000-000000000002'),
  true,
  'preparation locks the profile before Storage cleanup begins'
);

select is(
  (select deletion_pending from public.families
   where id = 'a0290000-0000-4000-8000-000000000010'),
  false,
  'the remaining family is not frozen when a non-owner leaves'
);

set local role authenticated;
select set_config(
  'request.jwt.claim.sub',
  'a0290000-0000-4000-8000-000000000002',
  true
);
select set_config(
  'request.jwt.claim.email',
  'deletion-member@example.invalid',
  true
);
select set_config(
  'request.jwt.claims',
  '{"sub":"a0290000-0000-4000-8000-000000000002","email":"deletion-member@example.invalid"}',
  true
);

select is(
  (select count(*)::int from public.family_members
   where family_id = 'a0290000-0000-4000-8000-000000000010'),
  0,
  'a deletion-pending profile cannot read its family membership row'
);

select is(
  (select count(*)::int from public.family_posts),
  0,
  'a deletion-pending member immediately loses access to family content'
);

select throws_ok(
  $cmd$update public.profiles
    set full_name = 'Still editing'
    where id = 'a0290000-0000-4000-8000-000000000002'$cmd$,
  '42501',
  'account_deletion_in_progress',
  'a deletion-pending user cannot continue editing their profile'
);

select throws_ok(
  $cmd$delete from public.profiles
    where id = 'a0290000-0000-4000-8000-000000000002'$cmd$,
  '42501',
  'permission denied for table profiles',
  'authenticated users cannot bypass the Storage-aware account deletion workflow'
);

select throws_ok(
  $cmd$insert into public.family_posts (family_id, author_id, content)
    values (
      'a0290000-0000-4000-8000-000000000010',
      'a0290000-0000-4000-8000-000000000002',
      'Must not be created during deletion'
    )$cmd$,
  '42501',
  'new row violates row-level security policy for table "family_posts"',
  'a deletion-pending user cannot create new family content during cleanup'
);

delete from public.family_members
where family_id = 'a0290000-0000-4000-8000-000000000010'
  and user_id = 'a0290000-0000-4000-8000-000000000002';

reset role;

select is(
  (select count(*)::int from public.family_members
   where family_id = 'a0290000-0000-4000-8000-000000000010'
     and user_id = 'a0290000-0000-4000-8000-000000000002'),
  1,
  'a pending user cannot bypass account deletion by directly removing their membership'
);

select is(
  (select count(*)::int from public.family_posts
   where id = 'a0290000-0000-4000-8000-000000000101'),
  1,
  'the shared family content remains intact for the other members'
);

set local role authenticated;
select set_config(
  'request.jwt.claim.sub',
  'a0290000-0000-4000-8000-000000000001',
  true
);

select throws_ok(
  $cmd$insert into public.family_members (family_id, user_id, role)
    values (
      'a0290000-0000-4000-8000-000000000010',
      'a0290000-0000-4000-8000-000000000002',
      'member'
    )$cmd$,
  'P0001',
  'account_deletion_in_progress',
  'another family admin cannot add a deletion-pending profile'
);

reset role;

select is(
  public.prepare_account_deletion('a0290000-0000-4000-8000-000000000002'),
  '{}'::uuid[],
  'profile deletion preparation is safe to retry'
);

select ok(
  not app.is_profile_active('a0290000-0000-4000-8000-000000000002'),
  'the profile activity helper marks the pending account inactive'
);

select ok(
  (select with_check like '%app.is_profile_active%'
   from pg_policies
   where schemaname = 'storage'
     and tablename = 'objects'
     and policyname = 'avatars_insert'),
  'avatar uploads require an active profile'
);

select ok(
  (select with_check like '%app.is_profile_active%'
   from pg_policies
   where schemaname = 'storage'
     and tablename = 'objects'
     and policyname = 'feedback_shots_insert'),
  'feedback screenshot uploads require an active profile'
);

select * from finish();
rollback;
