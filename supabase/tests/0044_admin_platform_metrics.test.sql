begin;
select plan(10);

select ok(
  has_function_privilege('authenticated', 'public.get_admin_metrics()', 'EXECUTE'),
  'authenticated users can invoke the aggregate metrics RPC'
);
select ok(
  not has_function_privilege('anon', 'public.get_admin_metrics()', 'EXECUTE'),
  'anonymous users cannot invoke the aggregate metrics RPC'
);
select ok(
  not exists (
    select 1
    from pg_proc p,
         aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) privilege
    where p.oid = 'public.get_admin_metrics()'::regprocedure
      and privilege.grantee = 0
      and privilege.privilege_type = 'EXECUTE'
  ),
  'PUBLIC has no execute grant on the aggregate metrics RPC'
);
select ok(
  (select prosecdef from pg_proc where oid = 'public.get_admin_metrics()'::regprocedure),
  'the aggregate metrics RPC runs with its reviewed security-definer boundary'
);

insert into auth.users (
  id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at
) values
  ('a0440000-0000-4000-8000-000000000001',
   'authenticated', 'authenticated', 'metrics-user@example.invalid',
   '', now(), now(), now()),
  ('a0440000-0000-4000-8000-000000000002',
   'authenticated', 'authenticated', 'metrics-admin@example.invalid',
   '', now(), now(), now());

alter table public.profiles disable trigger profiles_guard_changes;
update public.profiles
set app_role = 'admin'
where id = 'a0440000-0000-4000-8000-000000000002';
alter table public.profiles enable trigger profiles_guard_changes;

insert into public.families (id, name)
values
  ('a0440000-0000-4000-8000-000000000101', 'Metrics family one'),
  ('a0440000-0000-4000-8000-000000000102', 'Metrics family two');

insert into public.family_members (family_id, user_id, role)
values
  ('a0440000-0000-4000-8000-000000000101', 'a0440000-0000-4000-8000-000000000001', 'owner'),
  ('a0440000-0000-4000-8000-000000000102', 'a0440000-0000-4000-8000-000000000002', 'owner');

update public.subscriptions
set plan_code = 'family_plus'
where user_id = 'a0440000-0000-4000-8000-000000000002';

set local role authenticated;
select set_config('request.jwt.claim.sub', 'a0440000-0000-4000-8000-000000000001', true);
select throws_ok(
  $$select * from public.get_admin_metrics()$$,
  '42501',
  'platform_admin_required',
  'regular authenticated users cannot read platform metrics'
);

select set_config('request.jwt.claim.sub', 'a0440000-0000-4000-8000-000000000002', true);
select is((select total_users from public.get_admin_metrics()), 2::bigint,
  'platform admins receive the total user count');
select is((select total_families from public.get_admin_metrics()), 2::bigint,
  'platform admins receive the total family count');
select is((select active_subscriptions from public.get_admin_metrics()), 2::bigint,
  'platform admins receive the active subscription count');
select is((select paid_subscriptions from public.get_admin_metrics()), 1::bigint,
  'platform admins receive the paid subscription count');

reset role;
set local role anon;
select throws_ok(
  $$select * from public.get_admin_metrics()$$,
  '42501',
  'permission denied for function get_admin_metrics',
  'anonymous role cannot execute the metrics RPC'
);

select * from finish();
rollback;
