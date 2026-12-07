begin;
select * from no_plan();

-- A real auth.users row is needed because profiles and family_members have
-- foreign keys to the Auth identity.
insert into auth.users (
  id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at
) values (
  'a0200000-0000-4000-8000-000000000001',
  'authenticated', 'authenticated', 'owner-cascade-test@example.invalid',
  '', now(), now(), now()
);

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
