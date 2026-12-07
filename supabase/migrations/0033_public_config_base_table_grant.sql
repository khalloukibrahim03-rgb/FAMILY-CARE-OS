-- 0033_public_config_base_table_grant.sql
-- A security-invoker view requires the caller to hold privileges on its base
-- table. RLS still limits anonymous and ordinary authenticated users to the
-- single payments_enabled row; no other system setting becomes visible.
grant select on public.system_settings to anon;
