begin;
select plan(3);

select is(
  (select count(*)::int from cron.job
   where jobname = 'anonymous-feedback-rate-limit-cleanup'),
  1,
  'one scheduled anonymous feedback retention job exists'
);

select ok(
  (select command like '%updated_at < now() - interval ''30 days''%'
   from cron.job
   where jobname = 'anonymous-feedback-rate-limit-cleanup'),
  'the cleanup job removes stale IP hashes after the retention period'
);

select ok(
  not has_table_privilege('anon', 'public.anonymous_feedback_rate_limits', 'select')
  and not has_table_privilege('authenticated', 'public.anonymous_feedback_rate_limits', 'select')
  and not has_table_privilege('service_role', 'public.anonymous_feedback_rate_limits', 'select'),
  'rate-limit identifiers remain inaccessible to client and service roles'
);

select * from finish();
rollback;
