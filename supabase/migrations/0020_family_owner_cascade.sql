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


-- Keep the ownership check and the media purge race-free. Once account
-- deletion is prepared, no new family membership may be added until the
-- family has been removed. A failed Storage purge is retryable: prepare is
-- idempotent and leaves the family marked pending.
alter table public.families
  add column if not exists deletion_pending boolean not null default false;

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

-- Recreate the membership guard with a family-row lock. This serializes
-- invitation acceptance / direct admin membership changes against the
-- prepare step and prevents a member joining after Storage has been purged.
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
    -- FK cascade from a deleted family: permit internal cleanup.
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
