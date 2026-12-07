-- 0020_family_owner_cascade.sql
-- Preserve the single-owner invariant for normal membership changes while
-- allowing the owner's membership row to be removed by ON DELETE CASCADE
-- when the family itself is being deleted (e.g. account deletion).

create or replace function app.guard_single_owner()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_owner_exists boolean;
begin
  if tg_op = 'INSERT' then
    -- Serialize ownership changes on the family row to prevent concurrent
    -- transactions from creating two owners.
    perform 1 from public.families where id = new.family_id for update;
    if new.role = 'owner' then
      select exists (
        select 1 from public.family_members
        where family_id = new.family_id and role = 'owner'
      ) into v_owner_exists;
      if v_owner_exists then
        raise exception 'family already has an owner';
      end if;
    end if;
    return new;

  elsif tg_op = 'UPDATE' then
    if new.family_id is distinct from old.family_id
       or new.user_id is distinct from old.user_id then
      raise exception 'family membership identity is immutable';
    end if;

    if new.role = 'owner' and old.role <> 'owner' then
      perform 1 from public.families where id = old.family_id for update;
      select exists (
        select 1 from public.family_members
        where family_id = old.family_id
          and role = 'owner'
          and user_id <> old.user_id
      ) into v_owner_exists;
      if v_owner_exists then
        raise exception 'family already has an owner';
      end if;
    elsif old.role = 'owner' and new.role <> 'owner' then
      perform 1 from public.families where id = old.family_id for update;
      select exists (
        select 1 from public.family_members
        where family_id = old.family_id
          and role = 'owner'
          and user_id <> old.user_id
      ) into v_owner_exists;
      if not v_owner_exists then
        raise exception 'cannot demote the only owner';
      end if;
    end if;
    return new;

  elsif tg_op = 'DELETE' then
    -- A family row is already absent while its FK ON DELETE CASCADE actions
    -- execute. Allow that internal cleanup, but keep direct owner removal
    -- blocked while the family still exists.
    if not exists (
      select 1 from public.families where id = old.family_id
    ) then
      return old;
    end if;

    if old.role = 'owner' then
      perform 1 from public.families where id = old.family_id for update;
      select exists (
        select 1 from public.family_members
        where family_id = old.family_id
          and role = 'owner'
          and user_id <> old.user_id
      ) into v_owner_exists;
      if not v_owner_exists then
        raise exception 'cannot remove the only owner';
      end if;
    end if;
    return old;
  end if;

  return null;
end;
$$;
