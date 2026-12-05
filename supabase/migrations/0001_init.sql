-- 0001_init.sql — extensions, helper schema, shared triggers
-- FAMILY CARE OS — all migrations are versioned and applied with `supabase db push`.

create extension if not exists pgcrypto;
create extension if not exists citext;

-- ---------------------------------------------------------------------------
-- Helper schema. All functions are `security definer` with a LOCKED
-- search_path (mandatory to avoid function-injection via search_path).
-- ---------------------------------------------------------------------------
create schema if not exists app;

-- Platform admins (for admin panel / billing config). Default is 'user'.
create or replace function app.is_platform_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.app_role = 'admin'
  );
$$;

create or replace function app.family_role(f_target uuid)
returns text
language sql stable security definer set search_path = public
as $$
  select fm.role::text
  from public.family_members fm
  where fm.family_id = f_target
    and fm.user_id = auth.uid()
  limit 1;
$$;

create or replace function app.is_family_member(f_target uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select app.family_role(f_target) is not null;
$$;

create or replace function app.is_family_admin(f_target uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select app.family_role(f_target) in ('owner', 'admin');
$$;

-- Used by validation triggers: the given user must belong to the family.
create or replace function app.require_family_member(p_family uuid, p_user uuid)
returns void
language plpgsql stable security definer set search_path = public
as $$
begin
  if p_user is null then
    return;
  end if;
  if not exists (
    select 1 from public.family_members fm
    where fm.family_id = p_family and fm.user_id = p_user
  ) then
    raise exception 'user % is not a member of family %', p_user, p_family;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- updated_at maintenance
-- ---------------------------------------------------------------------------
create or replace function app.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
