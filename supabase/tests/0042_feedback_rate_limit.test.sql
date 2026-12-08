begin;
select * from no_plan();

insert into auth.users (
  id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at
) values (
  'a0420000-0000-4000-8000-000000000001',
  'authenticated', 'authenticated', 'rate-limit@example.invalid',
  '', now(), now(), now()
), (
  'a0420000-0000-4000-8000-000000000002',
  'authenticated', 'authenticated', 'other-user@example.invalid',
  '', now(), now(), now()
);

set local role anon;
select throws_ok(
  $$insert into public.feedback (user_id, message)
    values (null, 'Anonymous spam message')$$,
  '42501',
  'feedback_auth_required',
  'anonymous feedback submissions are rejected'
);

reset role;
set local role authenticated;
select set_config(
  'request.jwt.claim.sub',
  'a0420000-0000-4000-8000-000000000001',
  true
);

select throws_ok(
  $insert into public.feedback (user_id, message)
    values ('a0420000-0000-4000-8000-000000000002', 'Spoof another account')$,
  '42501',
  'feedback_auth_required',
  'an authenticated user cannot submit feedback under another user ID'
);

insert into public.feedback (user_id, message)
select 'a0420000-0000-4000-8000-000000000001',
       'General feedback message ' || n
from generate_series(1, 4) as n;

insert into public.feature_requests (user_id, title, description)
select 'a0420000-0000-4000-8000-000000000001',
       'Feature ' || n,
       'A detailed feature request description number ' || n
from generate_series(1, 3) as n;

insert into public.bug_reports (user_id, title, description)
select 'a0420000-0000-4000-8000-000000000001',
       'Bug ' || n,
       'A detailed bug report description number ' || n
from generate_series(1, 3) as n;

select is(
  (select count(*)::int from public.feedback) +
  (select count(*)::int from public.feature_requests) +
  (select count(*)::int from public.bug_reports),
  10,
  'the authenticated user can submit up to ten combined items in the rolling window'
);

select throws_ok(
  $$insert into public.feedback (user_id, message)
    values ('a0420000-0000-4000-8000-000000000001', 'One submission too many')$$,
  'P0001',
  'feedback_rate_limit_exceeded',
  'the eleventh combined submission is rejected'
);

select * from finish();
rollback;
