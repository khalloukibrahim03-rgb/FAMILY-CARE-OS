-- 0020_family_owner_cascade.sql
-- Preserve the single-owner invariant while making account deletion safe.
-- A prepared family is frozen against new membership until deletion completes,
-- so Storage cannot be purged and then accidentally left attached to a live
-- family because somebody joined during the purge.

alter table public.families
  add column if not exists deletion_pending boolean not null default false;

create or replace function app.guard_single_owner()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_owner_exists boolean;
  v_deletion_pending boolean;
begin
  if tg_op = 'INSERT' then
    select deletion_pending into v_deletion_pending
    from public.families where id = new.family_id for update;
    if not found then
      raise exception 'family not found';
    end if;
    if v_deletion_pending then
      raise exception 'family_deletion_in_progress';
    end if;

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

    select deletion_pending into v_deletion_pending
    from public.families where id = old.family_id for update;
    if found and v_deletion_pending then
      raise exception 'family_deletion_in_progress';
    end if;

    if new.role = 'owner' and old.role <> 'owner' then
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
    -- FK cascade from a deleted family: permit internal cleanup. A direct
    -- deletion while the family still exists remains subject to owner checks.
    if not exists (
      select 1 from public.families where id = old.family_id
    ) then
      return old;
    end if;

    perform 1 from public.families where id = old.family_id for update;
    if old.role = 'owner' then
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

create or replace function public.prepare_account_deletion(p_user uuid)
returns uuid[]
language plpgsql
security definer
set search_path = public
as $$
declare
  r record;
  v_families uuid[] := '{}';
begin
  -- Lock each owned family while checking membership and marking it pending.
  -- Membership INSERT/UPDATE triggers take the same lock, so there is no
  -- window in which a new member can join after the check.
  for r in
    select f.id as family_id
    from public.families f
    join public.family_members fm on fm.family_id = f.id
    where fm.user_id = p_user and fm.role = 'owner'
    order by f.id
    for update of f
  loop
    if exists (
      select 1 from public.family_members
      where family_id = r.family_id and user_id <> p_user
    ) then
      raise exception 'ownership_transfer_required' using detail = r.family_id::text;
    end if;

    update public.families
    set deletion_pending = true
    where id = r.family_id;

    v_families := v_families || r.family_id;
  end loop;
  return v_families;
end;
$$;

-- CREATE OR REPLACE preserves the grants established by migration 0019:
-- service_role only; clients cannot invoke either deletion RPC.
