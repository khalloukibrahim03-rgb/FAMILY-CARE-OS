-- 0056_daily_checkin_timestamp_integrity.sql
-- Authenticated clients may create only their own check-in, and the recorded
-- time is assigned by PostgreSQL rather than trusted from client input.

create or replace function app.guard_daily_checkin_insert()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, app
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    -- SECURITY DEFINER changes current_user to the function owner, so use
    -- the verified JWT role claim rather than current_user for this exception.
    if auth.role() = 'service_role' then
      return new;
    end if;
    raise exception 'authentication required' using errcode = '42501';
  end if;

  if new.user_id is distinct from v_uid then
    raise exception 'check-in user must match the authenticated user'
      using errcode = '42501';
  end if;

  perform app.require_family_member(new.family_id, v_uid);

  -- Never accept a client-supplied past or future check-in timestamp.
  new.checked_in_at := pg_catalog.now();
  return new;
end;
$$;

drop trigger if exists daily_checkins_insert_guard on public.daily_checkins;
create trigger daily_checkins_insert_guard
  before insert on public.daily_checkins
  for each row execute function app.guard_daily_checkin_insert();
