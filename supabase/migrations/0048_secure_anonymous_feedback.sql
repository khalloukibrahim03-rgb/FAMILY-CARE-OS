-- 0048_secure_anonymous_feedback.sql
-- Restore genuinely unlinked feedback submissions through a rate-limited
-- service-role Edge Function. Direct anon/authenticated table inserts remain denied.

create table public.anonymous_feedback_rate_limits (
  ip_hash text primary key check (ip_hash ~ '^[0-9a-f]{64}$'),
  window_started_at timestamptz not null default now(),
  submission_count integer not null default 0 check (submission_count >= 0),
  updated_at timestamptz not null default now()
);

alter table public.anonymous_feedback_rate_limits enable row level security;
revoke all on public.anonymous_feedback_rate_limits from public, anon, authenticated;
revoke all on public.anonymous_feedback_rate_limits from service_role;

create or replace function app.consume_anonymous_feedback_rate_limit(p_ip_hash text)
returns integer
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_count integer;
begin
  if p_ip_hash is null or p_ip_hash !~ '^[0-9a-f]{64}$' then
    raise exception using errcode = '22023', message = 'anonymous_feedback_rate_key_invalid';
  end if;

  insert into public.anonymous_feedback_rate_limits
    (ip_hash, window_started_at, submission_count, updated_at)
  values (p_ip_hash, now(), 1, now())
  on conflict (ip_hash) do update
    set window_started_at = case
          when public.anonymous_feedback_rate_limits.window_started_at <= now() - interval '24 hours'
            then now()
          else public.anonymous_feedback_rate_limits.window_started_at
        end,
        submission_count = case
          when public.anonymous_feedback_rate_limits.window_started_at <= now() - interval '24 hours'
            then 1
          else public.anonymous_feedback_rate_limits.submission_count + 1
        end,
        updated_at = now()
  returning submission_count into v_count;

  if v_count > 5 then
    raise exception using errcode = 'P0001', message = 'anonymous_feedback_rate_limit_exceeded';
  end if;

  return v_count;
end;
$$;

revoke all on function app.consume_anonymous_feedback_rate_limit(text) from public, anon, authenticated;
grant execute on function app.consume_anonymous_feedback_rate_limit(text) to service_role;

-- Authenticated submissions continue to use the 10-per-user rolling limit.
-- Anonymous inserts are accepted only from the trusted service-role Edge Function,
-- which must consume an IP-hash slot before inserting.
create or replace function app.enforce_feedback_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  if auth.role() = 'service_role' and new.user_id is null then
    return new;
  end if;

  if auth.uid() is null or new.user_id is distinct from auth.uid() then
    raise exception using errcode = '42501', message = 'feedback_auth_required';
  end if;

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
    raise exception using errcode = 'P0001', message = 'feedback_rate_limit_exceeded';
  end if;

  return new;
end;
$$;

revoke all on function app.enforce_feedback_rate_limit() from public, anon, authenticated;
