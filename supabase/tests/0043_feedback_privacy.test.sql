begin;
select * from no_plan();

insert into auth.users (
  id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at
) values
  ('a0430000-0000-4000-8000-000000000001',
   'authenticated', 'authenticated', 'feedback-a@example.invalid',
   '', now(), now(), now()),
  ('a0430000-0000-4000-8000-000000000002',
   'authenticated', 'authenticated', 'feedback-b@example.invalid',
   '', now(), now(), now()),
  ('a0430000-0000-4000-8000-000000000003',
   'authenticated', 'authenticated', 'feedback-admin@example.invalid',
   '', now(), now(), now());

alter table public.profiles disable trigger profiles_guard_changes;
update public.profiles
set app_role = 'admin'
where id = 'a0430000-0000-4000-8000-000000000003';
alter table public.profiles enable trigger profiles_guard_changes;

-- Fixture rows are seeded as the database owner for multiple users. Bypass
-- the authenticated-only rate-limit trigger during fixture setup; the dedicated
-- 0042 test covers that trigger under anon/authenticated roles.
alter table public.feedback disable trigger feedback_rate_limit;
alter table public.feature_requests disable trigger feature_requests_rate_limit;
alter table public.bug_reports disable trigger bug_reports_rate_limit;

insert into public.feedback (id, user_id, message)
values
  ('a0430000-0000-4000-8000-000000000101',
   'a0430000-0000-4000-8000-000000000001', 'A private feedback message'),
  ('a0430000-0000-4000-8000-000000000102',
   'a0430000-0000-4000-8000-000000000002', 'B private feedback message');

insert into public.feature_requests (id, user_id, title, description)
values
  ('a0430000-0000-4000-8000-000000000201',
   'a0430000-0000-4000-8000-000000000001', 'A feature idea', 'A detailed request for a family feature.'),
  ('a0430000-0000-4000-8000-000000000202',
   'a0430000-0000-4000-8000-000000000002', 'B feature idea', 'A detailed request for a different feature.');

insert into public.bug_reports (id, user_id, title, description)
values
  ('a0430000-0000-4000-8000-000000000301',
   'a0430000-0000-4000-8000-000000000001', 'A app issue', 'A detailed report about a reproducible issue.'),
  ('a0430000-0000-4000-8000-000000000302',
   'a0430000-0000-4000-8000-000000000002', 'B app issue', 'A detailed report about another reproducible issue.');

insert into public.app_ratings (id, user_id, rating, comment)
values
  ('a0430000-0000-4000-8000-000000000401',
   'a0430000-0000-4000-8000-000000000001', 5, 'A rating'),
  ('a0430000-0000-4000-8000-000000000402',
   'a0430000-0000-4000-8000-000000000002', 3, 'B rating');

alter table public.feedback enable trigger feedback_rate_limit;
alter table public.feature_requests enable trigger feature_requests_rate_limit;
alter table public.bug_reports enable trigger bug_reports_rate_limit;

set local role authenticated;
select set_config('request.jwt.claim.sub', 'a0430000-0000-4000-8000-000000000001', true);

select is((select count(*)::int from public.feedback), 1,
  'a normal user can read only their own general feedback');
select is((select count(*)::int from public.feature_requests), 1,
  'a normal user can read only their own feature requests');
select is((select count(*)::int from public.bug_reports), 1,
  'a normal user can read only their own bug reports');
select is((select count(*)::int from public.app_ratings), 1,
  'a normal user can read only their own app rating');
select lives_ok(
  'update public.feature_requests set status = ''planned'' where id = ''a0430000-0000-4000-8000-000000000202''',
  'a regular user cannot update another user feature request through RLS'
);
select lives_ok(
  'update public.bug_reports set status = ''fixed'' where id = ''a0430000-0000-4000-8000-000000000302''',
  'a regular user cannot update another user bug report through RLS'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', 'a0430000-0000-4000-8000-000000000003', true);

select is((select count(*)::int from public.feedback), 2,
  'platform admins can review general feedback');
select is((select count(*)::int from public.feature_requests), 2,
  'platform admins can review all feature requests');
select is((select count(*)::int from public.bug_reports), 2,
  'platform admins can review all bug reports');
select is((select count(*)::int from public.app_ratings), 2,
  'platform admins can review all app ratings');
select lives_ok(
  'update public.feature_requests set status = ''planned'' where id = ''a0430000-0000-4000-8000-000000000202''',
  'platform admins can advance feature request status'
);
select lives_ok(
  'update public.bug_reports set status = ''fixed'' where id = ''a0430000-0000-4000-8000-000000000302''',
  'platform admins can update bug report status'
);

reset role;
select is((select status::text from public.feature_requests where id = 'a0430000-0000-4000-8000-000000000202'),
  'planned', 'admin feature status update is persisted');
select is((select status from public.bug_reports where id = 'a0430000-0000-4000-8000-000000000302'),
  'fixed', 'admin bug status update is persisted');

select * from finish();
rollback;
