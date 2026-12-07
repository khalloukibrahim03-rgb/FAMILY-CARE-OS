begin;
select plan(7);

select ok(
  has_function_privilege('authenticated', 'public.is_platform_admin()', 'EXECUTE'),
  'authenticated users can check their platform-admin status'
);
select ok(
  not has_function_privilege('anon', 'public.is_platform_admin()', 'EXECUTE'),
  'anonymous users cannot call the platform-admin status function'
);

insert into auth.users (
  id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at
) values
  ('a0410000-0000-4000-8000-000000000001',
   'authenticated', 'authenticated', 'regular-admin-check@example.invalid',
   '', now(), now(), now()),
  ('a0410000-0000-4000-8000-000000000002',
   'authenticated', 'authenticated', 'platform-admin-check@example.invalid',
   '', now(), now(), now());

alter table public.profiles disable trigger profiles_guard_changes;
update public.profiles
set app_role = 'admin'
where id = 'a0410000-0000-4000-8000-000000000002';
alter table public.profiles enable trigger profiles_guard_changes;

select is((select app_role from public.profiles where id = 'a0410000-0000-4000-8000-000000000002'), 'admin', 'test fixture has a platform-admin profile');

set local role authenticated;
select set_config('request.jwt.claim.sub', 'a0410000-0000-4000-8000-000000000001', true);
select is(auth.uid(), 'a0410000-0000-4000-8000-000000000001'::uuid, 'JWT subject resolves to the regular test user');
select is(public.is_platform_admin(), false, 'regular authenticated users are not platform admins');

select set_config('request.jwt.claim.sub', 'a0410000-0000-4000-8000-000000000002', true);
select is(public.is_platform_admin(), true, 'a platform admin is recognized by the RPC');

reset role;
select set_config('request.jwt.claim.sub', '', true);
select is(public.is_platform_admin(), false, 'unauthenticated sessions are not platform admins');

select * from finish();
rollback;
