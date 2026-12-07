-- 0034_scope_admin_settings_policy.sql
-- The admin-only settings policy uses internal authorization helpers. Scope it
-- to authenticated users so anonymous access evaluates only the public
-- payments_enabled policy and does not need access to internal app functions.
drop policy if exists settings_select on public.system_settings;
create policy settings_select on public.system_settings
  for select
  to authenticated
  using (app.is_platform_admin());
