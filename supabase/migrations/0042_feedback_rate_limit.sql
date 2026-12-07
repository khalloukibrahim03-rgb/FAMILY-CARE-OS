-- 0042_feedback_rate_limit.sql
-- Feedback forms are authenticated-only and share a per-user rolling limit.
-- The trigger is the enforcement boundary; client-side checks are not trusted.

drop policy if exists feedback_insert on public.feedback;
create policy feedback_insert
  on public.feedback
  for insert
  to authenticated
  with check (user_id = auth.uid());

drop policy if exists feature_requests_insert on public.feature_requests;
create policy feature_requests_insert
  on public.feature_requests
  for insert
  to authenticated
  with check (user_id = auth.uid());

drop policy if exists bug_reports_insert on public.bug_reports;
create policy bug_reports_insert
  on public.bug_reports
  for insert
  to authenticated
  with check (user_id = auth.uid());

create or replace function app.enforce_feedback_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  if auth.uid() is null or new.user_id is distinct from auth.uid() then
    raise exception using
      errcode = '42501',
      message = 'feedback_auth_required';
  end if;

  -- Serialize submissions by user so concurrent requests cannot bypass the
  -- rolling-window count.
  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text, 0));

  select
    (select count(*) from public.feedback
      where user_id = new.user_id and created_at >= now() - interval '24 hours')
    +
    (select count(*) from public.feature_requests
      where user_id = new.user_id and created_at >= now() - interval '24 hours')
    +
    (select count(*) from public.bug_reports
      where user_id = new.user_id and created_at >= now() - interval '24 hours')
  into v_count;

  if v_count >= 10 then
    raise exception using
      errcode = 'P0001',
      message = 'feedback_rate_limit_exceeded';
  end if;

  return new;
end;
$$;

revoke all on function app.enforce_feedback_rate_limit() from public, anon, authenticated;

create trigger feedback_rate_limit
  before insert on public.feedback
  for each row execute function app.enforce_feedback_rate_limit();

create trigger feature_requests_rate_limit
  before insert on public.feature_requests
  for each row execute function app.enforce_feedback_rate_limit();

create trigger bug_reports_rate_limit
  before insert on public.bug_reports
  for each row execute function app.enforce_feedback_rate_limit();
