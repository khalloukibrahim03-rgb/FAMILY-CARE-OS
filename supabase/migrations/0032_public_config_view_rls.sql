-- 0032_public_config_view_rls.sql
-- Keep the app's single public feature flag readable without relying on a
-- SECURITY DEFINER view. The view now obeys the caller's RLS context, and a
-- narrowly scoped policy exposes only the payments_enabled setting row.
drop policy if exists system_settings_public_config_select on public.system_settings;
create policy system_settings_public_config_select
  on public.system_settings
  for select
  to anon, authenticated
  using (key = 'payments_enabled');

create or replace view public.app_config
with (security_invoker = true)
as
  select key, value
  from public.system_settings
  where key = 'payments_enabled';

-- Keep trigger helper resolution deterministic.
create or replace function app.set_updated_at()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  new.updated_at := pg_catalog.now();
  return new;
end;
$$;
