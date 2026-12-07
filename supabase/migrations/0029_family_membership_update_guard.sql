-- 0029_family_membership_update_guard.sql
-- A member may edit their own display name, but cannot self-promote or grant
-- themselves permissions by updating their family_members row.

create or replace function app.guard_family_member_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.family_id is distinct from old.family_id
     or new.user_id is distinct from old.user_id then
    raise exception 'family membership identity is immutable';
  end if;

  -- Trusted backend operations (including FK cleanup during account
  -- deletion) may update membership metadata after identity is validated.
  if auth.role() = 'service_role' then
    return new;
  end if;

  if not app.is_family_admin(old.family_id) then
    if auth.uid() is distinct from old.user_id then
      raise exception 'only family admins can manage memberships';
    end if;

    if new.role is distinct from old.role
       or new.permissions is distinct from old.permissions
       or new.rotation_order is distinct from old.rotation_order
       or new.joined_at is distinct from old.joined_at
       or (new.invited_by is distinct from old.invited_by and new.invited_by is not null) then
      raise exception 'members may only change their display name';
    end if;
  end if;

  return new;
end;
$$;

-- Remove the legacy BEFORE UPDATE trigger that silently rewrote role/permissions.
-- Its trigger name sorts before this guard and would mask the intended error.
drop trigger if exists family_members_guard_escalation on public.family_members;

drop trigger if exists family_members_guard_update on public.family_members;
create trigger family_members_guard_update
  before update on public.family_members
  for each row execute function app.guard_family_member_update();

drop policy if exists family_members_update on public.family_members;
create policy family_members_update on public.family_members
  for update
  using (app.is_family_admin(family_id) or user_id = auth.uid())
  with check (app.is_family_admin(family_id) or user_id = auth.uid());
