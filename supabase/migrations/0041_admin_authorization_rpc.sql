-- 0041_admin_authorization_rpc.sql
-- Expose only a boolean platform-admin check to authenticated clients.
-- The underlying role check remains in the private app schema and all data
-- access continues to be enforced by table RLS policies.

create or replace function public.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select app.is_platform_admin();
$$;

revoke all on function public.is_platform_admin() from public;
revoke all on function public.is_platform_admin() from anon;
grant execute on function public.is_platform_admin() to authenticated;
