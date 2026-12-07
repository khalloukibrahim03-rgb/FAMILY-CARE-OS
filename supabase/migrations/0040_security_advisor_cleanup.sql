-- 0040_security_advisor_cleanup.sql
-- Remove duplicate invitation index and overlapping settings policies.
-- Keep the original partial unique index from 0003.
drop index if exists public.family_invitations_one_pending_per_email;

-- Anonymous users may read only the public payments flag. Authenticated
-- users may read that same flag, while platform admins may read all settings.
-- Keep the public policy name asserted by the earlier migration test.
drop policy if exists settings_select on public.system_settings;
drop policy if exists system_settings_public_config_select on public.system_settings;

create policy system_settings_public_config_select
  on public.system_settings
  for select
  to anon
  using (key = 'payments_enabled');

create policy settings_select
  on public.system_settings
  for select
  to authenticated
  using (key = 'payments_enabled' or app.is_platform_admin());
