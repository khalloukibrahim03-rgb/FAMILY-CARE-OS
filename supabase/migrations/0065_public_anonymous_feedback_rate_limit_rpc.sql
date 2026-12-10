-- 0065_public_anonymous_feedback_rate_limit_rpc.sql
-- Expose a restricted PostgREST bridge while keeping implementation private.
create or replace function public.consume_anonymous_feedback_rate_limit(p_ip_hash text)
returns integer
language sql
security definer
set search_path = pg_catalog
as $$
  select app.consume_anonymous_feedback_rate_limit(p_ip_hash);
$$;
revoke all on function public.consume_anonymous_feedback_rate_limit(text) from public, anon, authenticated;
grant execute on function public.consume_anonymous_feedback_rate_limit(text) to service_role;
