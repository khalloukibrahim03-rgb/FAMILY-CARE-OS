-- 0040_security_advisor_cleanup.sql
-- Remove two advisor findings without weakening public configuration access.
-- Keep the partial unique index created in 0003; 0028 created an identical
-- second index under a different name.
drop index if exists public.family_invitations_one_pending;

-- Anonymous users may read only the public payments flag. Authenticated
-- users may read that same flag, while platform admins may read all settings.
-- Combining these predicates avoids overlapping permissive SELECT policies
-- for the authenticated role.
drop policy if exists settings_select on public.system_settings;
drop policy if exists system_settings_public_config_select on public.system_settings;

create policy system_settings_public_anon_select
  on public.system_settings
  for select
  to anon
  using (key = 'payments_enabled');

create policy settings_select
  on public.system_settings
  for select
  to authenticated
  using (key = 'payments_enabled' or app.is_platform_admin());
