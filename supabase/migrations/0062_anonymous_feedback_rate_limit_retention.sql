-- Retain anonymous-feedback IP hashes only as long as needed for abuse
-- prevention. The 24-hour counter window remains unchanged.
do $migration$
declare
  v_job_id bigint;
begin
  for v_job_id in
    select jobid
    from cron.job
    where jobname = 'anonymous-feedback-rate-limit-cleanup'
  loop
    perform cron.unschedule(v_job_id);
  end loop;
end
$migration$;

select cron.schedule(
  'anonymous-feedback-rate-limit-cleanup',
  '15 3 * * *',
  $job$delete from public.anonymous_feedback_rate_limits
        where updated_at < now() - interval '30 days';$job$
);
