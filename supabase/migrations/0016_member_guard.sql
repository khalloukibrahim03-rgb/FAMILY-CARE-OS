-- 0016_member_guard.sql — prevent privilege self-escalation (Phase 2).
-- The family_members UPDATE policy allows members to update their own row
-- (display name edits); this trigger ensures non-admins can never change
-- their own role, permissions or rotation position.

create or replace function app.family_members_guard_escalation()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if not (app.is_family_admin(old.family_id) or app.is_platform_admin()) then
    new.role           := old.role;
    new.permissions    := old.permissions;
    new.rotation_order := old.rotation_order;
    -- display_name remains editable by the member themself
  end if;
  return new;
end;
$$;

create trigger family_members_guard_escalation
  before update on public.family_members
  for each row execute function app.family_members_guard_escalation();
