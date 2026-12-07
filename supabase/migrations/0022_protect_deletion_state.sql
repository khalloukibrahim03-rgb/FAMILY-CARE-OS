-- 0022_protect_deletion_state.sql
-- The deletion_pending marker is a server-controlled lifecycle lock. Family
-- admins can update normal settings, but must not be able to clear the lock
-- while the account-deletion Edge Function is purging Storage.

create or replace function app.guard_family_deletion_state()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  if new.deletion_pending is distinct from old.deletion_pending
     and current_user not in ('postgres', 'service_role') then
    raise exception 'deletion state is server-managed'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists families_deletion_state_guard on public.families;
create trigger families_deletion_state_guard
  before update on public.families
  for each row execute function app.guard_family_deletion_state();
