-- 0054_appointment_assignee_update_scope.sql
-- Transport assignees may update appointment status, not rewrite the
-- appointment's content or identity. Creators and family admins retain
-- their existing management rights.

create or replace function app.appointments_update_scope_guard()
returns trigger
language plpgsql
set search_path = pg_catalog, public, app
as $$
begin
  -- Trusted backend jobs and migration/test sessions may update appointments
  -- without an end-user JWT. Client writes remain governed by RLS below.
  if auth.uid() is null and current_user in ('postgres', 'service_role', 'supabase_admin') then
    return new;
  end if;

  if new.family_id is distinct from old.family_id
     or new.created_by is distinct from old.created_by then
    raise exception 'appointment family and creator are immutable'
      using errcode = '23514';
  end if;

  if app.is_family_admin(old.family_id)
     or old.created_by = auth.uid()
     or coalesce(app.member_has_permission(old.family_id, 'manageAppointments'), false) then
    return new;
  end if;

  if old.transport_assigned_to = auth.uid() then
    if (to_jsonb(new) - 'status' - 'updated_at')
       is distinct from
       (to_jsonb(old) - 'status' - 'updated_at') then
      raise exception 'transport assignees may only update appointment status'
        using errcode = '42501';
    end if;
    if new.status not in ('completed', 'cancelled')
       or old.status <> 'scheduled' then
      raise exception 'appointment status transition is not allowed'
        using errcode = '23514';
    end if;
    return new;
  end if;

  raise exception 'not allowed to update appointment'
    using errcode = '42501';
end;
$$;

drop trigger if exists appointments_update_scope_guard on public.appointments;
create trigger appointments_update_scope_guard
  before update on public.appointments
  for each row execute function app.appointments_update_scope_guard();
