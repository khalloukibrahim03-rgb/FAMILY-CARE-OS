begin;
select * from no_plan();

set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select is(app.consume_anonymous_feedback_rate_limit(repeat('a', 64)), 1, 'first anonymous submission consumes one slot');
select is(app.consume_anonymous_feedback_rate_limit(repeat('a', 64)), 2, 'second anonymous submission increments the counter');
select is(app.consume_anonymous_feedback_rate_limit(repeat('a', 64)), 3, 'third anonymous submission increments the counter');
select is(app.consume_anonymous_feedback_rate_limit(repeat('a', 64)), 4, 'fourth anonymous submission increments the counter');
select is(app.consume_anonymous_feedback_rate_limit(repeat('a', 64)), 5, 'fifth anonymous submission reaches the daily limit');
select throws_ok(
  'select app.consume_anonymous_feedback_rate_limit(repeat(''a'', 64))',
  'P0001', 'anonymous_feedback_rate_limit_exceeded',
  'sixth anonymous submission is rejected'
);
-- The service role intentionally has no direct table privileges; reset the
-- test fixture as the migration owner, then return to service_role for the RPC.
reset role;
update public.anonymous_feedback_rate_limits
set window_started_at = now() - interval '25 hours'
where ip_hash = repeat('a', 64);
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select is(app.consume_anonymous_feedback_rate_limit(repeat('a', 64)), 1, 'rate limit resets after 24 hours');
select lives_ok(
  'insert into public.feedback (user_id, message) values (null, ''An anonymous feedback message for the family care team.'')',
  'service role can insert anonymous feedback after rate limiting'
);

reset role;
set local role anon;
select set_config('request.jwt.claim.role', 'anon', true);
select throws_ok(
  'insert into public.feedback (user_id, message) values (null, ''A direct anonymous insert must not bypass the Edge Function.'')',
  '42501', 'feedback_auth_required',
  'anonymous clients cannot insert directly into feedback tables'
);
select throws_ok(
  'select app.consume_anonymous_feedback_rate_limit(repeat(''b'', 64))',
  '42501', 'permission denied for function consume_anonymous_feedback_rate_limit',
  'anonymous clients cannot consume rate-limit slots'
);

reset role;
select is((select count(*)::int from public.feedback where user_id is null), 1,
  'trusted anonymous feedback is stored without an account identifier');
select * from finish();
rollback;
