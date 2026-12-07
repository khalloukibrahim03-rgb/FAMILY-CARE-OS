-- 0030_lock_profiles_during_account_deletion.sql
-- Account deletion must be the only path that removes a profile. Lock the
-- profile before Storage cleanup so the user cannot continue creating family
-- content while their authored objects are being purged.

alter table public.profiles
  add column if not exists deletion_pending boolean not null default false;

-- Direct REST deletion of profiles bypasses the Storage-aware Auth deletion
-- workflow. Service-role Auth deletion still cascades through this table.
drop policy if exists profiles_delete on public.profiles;
revoke delete on public.profiles from public, anon, authenticated;
-- Auth deletes users through its internal role; preserve the FK cascade path.
grant delete on public.profiles to service_role, supabase_auth_admin;
drop policy if exists profiles_delete_auth_admin on public.profiles;
create policy profiles_delete_auth_admin on public.profiles
  for delete to supabase_auth_admin using (true);

create or replace function app.guard_profile_deletion_state()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  if new.deletion_pending is distinct from old.deletion_pending
     and current_user not in ('postgres', 'service_role') then
    raise exception 'account deletion state is server-managed'
      using errcode = '42501';
  end if;

  if old.deletion_pending
     and current_user not in ('postgres', 'service_role') then
    raise exception 'account_deletion_in_progress'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_deletion_state_guard on public.profiles;
create trigger profiles_deletion_state_guard
  before update on public.profiles
  for each row execute function app.guard_profile_deletion_state();

-- All family helper functions treat a deletion-pending profile as inactive.
create or replace function app.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.app_role = 'admin'
      and not p.deletion_pending
  );
$$;

create or replace function app.is_profile_active(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $profile$
  select exists (
    select 1 from public.profiles p
    where p.id = p_user and not p.deletion_pending
  );
$profile$;

create or replace function app.family_role(f_target uuid)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select fm.role::text
  from public.family_members fm
  join public.profiles p on p.id = fm.user_id
  where fm.family_id = f_target
    and fm.user_id = auth.uid()
    and not p.deletion_pending
  limit 1;
$$;

create or replace function app.member_has_permission(f_target uuid, p_permission text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (
      select fm.permissions ->> p_permission
      from public.family_members fm
      join public.profiles p on p.id = fm.user_id
      where fm.family_id = f_target
        and fm.user_id = auth.uid()
        and not p.deletion_pending
    ),
    'false'
  )::boolean;
$$;

create or replace function app.require_family_member(p_family uuid, p_user uuid)
returns void
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if p_user is null then
    return;
  end if;

  if not exists (
    select 1
    from public.family_members fm
    join public.profiles p on p.id = fm.user_id
    where fm.family_id = p_family
      and fm.user_id = p_user
      and not p.deletion_pending
  ) then
    raise exception 'user % is not an active member of family %', p_user, p_family;
  end if;
end;
$$;

-- Serialize membership creation with the account-deletion profile lock.
-- The lock order is profile -> family in both paths.
create or replace function app.guard_single_owner()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_owner_exists boolean;
  v_deletion_pending boolean;
  v_profile_pending boolean;
begin
  if tg_op = 'INSERT' then
    select deletion_pending into v_profile_pending
    from public.profiles
    where id = new.user_id
    for update;
    if not found then
      raise exception 'profile not found';
    end if;
    select deletion_pending into v_deletion_pending
    from public.families
    where id = new.family_id
    for update;
    if not found then
      raise exception 'family not found';
    end if;
    if v_deletion_pending then
      raise exception 'family_deletion_in_progress';
    end if;
    if v_profile_pending then
      raise exception 'account_deletion_in_progress';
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

    select deletion_pending into v_profile_pending
    from public.profiles
    where id = old.user_id
    for update;
    select deletion_pending into v_deletion_pending
    from public.families
    where id = old.family_id
    for update;
    if found and v_deletion_pending then
      raise exception 'family_deletion_in_progress';
    end if;
    if found and v_profile_pending then
      raise exception 'account_deletion_in_progress';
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

    select deletion_pending into v_deletion_pending
    from public.families
    where id = old.family_id
    for update;
    if found and v_deletion_pending then
      raise exception 'family_deletion_in_progress';
    end if;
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

-- A member must never be able to change their own role or permissions,
-- even if a future role helper is misconfigured. Admins may still manage
-- other members; trusted service-role maintenance remains permitted.
create or replace function app.guard_family_member_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $member_guard$
begin
  if new.family_id is distinct from old.family_id
     or new.user_id is distinct from old.user_id then
    raise exception 'family membership identity is immutable';
  end if;

  if auth.role() = 'service_role' then
    return new;
  end if;

  if auth.uid() = old.user_id
     and (
       new.role is distinct from old.role
       or new.permissions is distinct from old.permissions
       or new.rotation_order is distinct from old.rotation_order
       or new.joined_at is distinct from old.joined_at
       or (new.invited_by is distinct from old.invited_by and new.invited_by is not null)
     ) then
    raise exception 'members may only change their display name';
  end if;

  if not app.is_family_admin(old.family_id)
     and auth.uid() is distinct from old.user_id then
    raise exception 'only family admins can manage memberships';
  end if;

  return new;
end;
$member_guard$;

-- Prepare is idempotent and locks the profile before checking/locking families.
-- The profile lock prevents further family access while the Edge Function
-- removes authored Storage objects and finalizes Auth deletion.
create or replace function public.prepare_account_deletion(p_user uuid)
returns uuid[]
language plpgsql
security definer
set search_path = public
as $$
declare
  r record;
  v_families uuid[] := '{}';
  v_profile_pending boolean;
begin
  select deletion_pending into v_profile_pending
  from public.profiles
  where id = p_user
  for update;
  if not found then
    raise exception 'profile_not_found';
  end if;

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

  update public.profiles
  set deletion_pending = true
  where id = p_user
    and not deletion_pending;

  return v_families;
end;
$$;

-- Former members cannot mutate their membership row after the profile lock.
drop policy if exists family_members_update on public.family_members;
create policy family_members_update on public.family_members
  for update using (
    app.is_family_member(family_id)
    and (app.is_family_admin(family_id) or user_id = auth.uid())
  );

drop policy if exists family_members_delete on public.family_members;
create policy family_members_delete on public.family_members
  for delete using (
    app.is_family_member(family_id)
    and (app.is_family_admin(family_id) or user_id = auth.uid())
  );

-- New post media must be uploaded by the post author. This prevents another
-- member from creating new objects under a departing user's post after their
-- profile lock is acquired. Admins retain delete/moderation access.
drop policy if exists post_media_insert on public.post_media;
create policy post_media_insert on public.post_media
  for insert with check (
    app.is_family_member(family_id)
    and exists (
      select 1
      from public.family_posts p
      where p.id = post_media.post_id
        and p.family_id = post_media.family_id
        and p.author_id = auth.uid()
    )
    and (storage.foldername(storage_path))[1] = family_id::text
    and (storage.foldername(storage_path))[2] = post_id::text
  );

drop policy if exists family_media_insert on storage.objects;
create policy family_media_insert on storage.objects
  for insert with check (
    bucket_id = 'family-media'
    and exists (
      select 1
      from public.family_posts p
      where p.id::text = (storage.foldername(name))[2]
        and p.family_id::text = (storage.foldername(name))[1]
        and app.is_family_member(p.family_id)
        and p.author_id = auth.uid()
    )
  );

-- A database cascade must not discard media metadata while its Storage object
-- still exists. App and Edge Function flows remove the object first.
create or replace function app.guard_post_media_storage_delete()
returns trigger
language plpgsql
security definer
set search_path = public
as $media_guard$
begin
  if exists (
    select 1
    from storage.objects o
    where o.bucket_id = 'family-media'
      and o.name = old.storage_path
  ) then
    raise exception 'remove storage object before deleting media metadata';
  end if;
  return old;
end;
$media_guard$;

drop trigger if exists post_media_storage_delete_guard on public.post_media;
create trigger post_media_storage_delete_guard
  before delete on public.post_media
  for each row execute function app.guard_post_media_storage_delete();

-- Profile-scoped buckets must also respect the account-deletion lock. This
-- closes the race where a pending user could upload a new avatar or feedback
-- screenshot after the Edge Function had already purged their folders.
drop policy if exists avatars_select on storage.objects;
create policy avatars_select on storage.objects
  for select using (
    bucket_id = 'avatars'
    and app.is_profile_active(auth.uid())
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or exists (
        select 1
        from public.family_members mine
        join public.family_members theirs on mine.family_id = theirs.family_id
        where mine.user_id = auth.uid()
          and theirs.user_id = ((storage.foldername(name))[1])::uuid
          and app.is_profile_active(theirs.user_id)
          and app.is_family_member(mine.family_id)
      )
    )
  );

drop policy if exists avatars_insert on storage.objects;
create policy avatars_insert on storage.objects
  for insert with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
    and app.is_profile_active(auth.uid())
  );

drop policy if exists avatars_delete on storage.objects;
create policy avatars_delete on storage.objects
  for delete using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
    and app.is_profile_active(auth.uid())
  );

drop policy if exists feedback_shots_select on storage.objects;
create policy feedback_shots_select on storage.objects
  for select using (
    bucket_id = 'feedback-screenshots'
    and (
      (
        (storage.foldername(name))[1] = auth.uid()::text
        and app.is_profile_active(auth.uid())
      )
      or app.is_platform_admin()
    )
  );

drop policy if exists feedback_shots_insert on storage.objects;
create policy feedback_shots_insert on storage.objects
  for insert with check (
    bucket_id = 'feedback-screenshots'
    and (storage.foldername(name))[1] = auth.uid()::text
    and app.is_profile_active(auth.uid())
  );
