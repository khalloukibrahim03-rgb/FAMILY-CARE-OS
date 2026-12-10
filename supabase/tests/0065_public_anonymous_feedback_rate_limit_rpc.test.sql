begin;
select plan(3);

set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select is(
  public.consume_anonymous_feedback_rate_limit(repeat('c', 64)),
  1,
  'service role can call the public PostgREST bridge'
);

reset role;
set local role anon;
select set_config('request.jwt.claim.role', 'anon', true);
select throws_ok(
  'select public.consume_anonymous_feedback_rate_limit(repeat(''d'', 64))',
  '42501',
  'permission denied for function consume_anonymous_feedback_rate_limit',
  'anonymous clients cannot call the public rate-limit bridge'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select throws_ok(
  'select public.consume_anonymous_feedback_rate_limit(repeat(''e'', 64))',
  '42501',
  'permission denied for function consume_anonymous_feedback_rate_limit',
  'authenticated clients cannot call the public rate-limit bridge'
);

select * from finish();
rollback;
