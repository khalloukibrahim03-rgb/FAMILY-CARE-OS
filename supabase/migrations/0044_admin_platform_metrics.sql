-- 0044_admin_platform_metrics.sql
-- Expose aggregate platform counts to verified platform administrators only.
-- No user, family, or subscription row data is returned by this function.

create or replace function public.get_admin_metrics()
returns table (
  total_users bigint,
  total_families bigint,
  active_subscriptions bigint,
  paid_subscriptions bigint
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  if not app.is_platform_admin() then
    raise exception using
      errcode = '42501',
      message = 'platform_admin_required';
  end if;

  return query
  select
    (select count(*) from public.profiles),
    (select count(*) from public.families),
    (select count(*) from public.subscriptions
      where status in ('active', 'trialing')),
    (select count(*) from public.subscriptions
      where status in ('active', 'trialing') and plan_code <> 'free');
end;
$$;

revoke all on function public.get_admin_metrics() from public, anon;
grant execute on function public.get_admin_metrics() to authenticated;
