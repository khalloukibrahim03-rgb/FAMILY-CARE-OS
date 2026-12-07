begin;
select * from no_plan();

insert into auth.users (
  id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at
) values
  ('a0200000-0000-4000-8000-000000000001',
   'authenticated', 'authenticated', 'owner-cascade-test@example.invalid',
   '', now(), now(), now()),
  ('a0200000-0000-4000-8000-000000000002',
   'authenticated', 'authenticated', 'member-cascade-test@example.invalid',
   '', now(), now(), now());

insert into public.families (id, name)
values ('a0200000-0000-4000-8000-000000000010', 'Cascade test family');

insert into public.family_members (family_id, user_id, role)
values (
  'a0200000-0000-4000-8000-000000000010',
  'a0200000-0000-4000-8000-000000000001',
  'owner'
);

select throws_ok(
  $$delete from public.family_members
    where family_id = 'a0200000-0000-4000-8000-000000000010'
      and user_id = 'a0200000-0000-4000-8000-000000000001'$$,
  'P0001',
  'cannot remove the only owner',
  'direct removal of the only owner remains blocked'
);

select is(
  public.prepare_account_deletion('a0200000-0000-4000-8000-000000000001'),
  array['a0200000-0000-4000-8000-000000000010'::uuid],
  'preparing deletion marks and returns the empty owned family'
);

select ok(
  (select deletion_pending from public.families
   where id = 'a0200000-0000-4000-8000-000000000010'),
  'prepared family is marked pending'
);

select throws_ok(
  $$insert into public.family_members (family_id, user_id, role)
    values (
      'a0200000-0000-4000-8000-000000000010',
      'a0200000-0000-4000-8000-000000000002',
      'member'
    )$$,
  'P0001',
  'family_deletion_in_progress',
  'a new member cannot join after deletion preparation'
);

select lives_ok(
  $$delete from public.families
    where id = 'a0200000-0000-4000-8000-000000000010'$$,
  'deleting an empty family cascades through its owner membership'
);

select is(
  (select count(*)::int from public.family_members
   where family_id = 'a0200000-0000-4000-8000-000000000010'),
  0,
  'family deletion removes its owner membership'
);

select is(
  (select count(*)::int from public.families
   where id = 'a0200000-0000-4000-8000-000000000010'),
  0,
  'family deletion removes the family row'
);

select * from finish();
rollback;
