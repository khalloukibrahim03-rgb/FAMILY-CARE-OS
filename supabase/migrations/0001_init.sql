-- 0001_init.sql — extensions, helper schema, shared triggers
-- FAMILY CARE OS — all migrations are versioned and applied with `supabase db push`.

create extension if not exists pgcrypto;
create extension if not exists citext;

-- SQL-language function bodies are fully validated (including table
-- references) at creation time. The helpers below reference public.profiles
-- (0002) and public.family_members (0003), so body validation must be
-- deferred until those tables exist. Runtime behaviour is covered by the
-- pgTAP RLS tests in supabase/tests/.
set check_function_bodies = off;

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

-- Per-member JSON permission flag (viewCheckins, viewRequests,
-- manageMedications, manageAppointments). Policies MUST use this helper
-- instead of an inline subquery: an inline `fm.family_id = family_id`
-- silently binds `family_id` to fm (always true), so a member's flag from
-- ANY family would leak into every other family they belong to. The helper
-- takes the target family explicitly, which removes the ambiguity.
create or replace function app.member_has_permission(f_target uuid, p_permission text)
returns boolean
language sql stable security definer set search_path = public
as $$
  select coalesce(
    (select fm.permissions->>p_permission
     from public.family_members fm
     where fm.family_id = f_target
       and fm.user_id = auth.uid()),
    'false')::boolean;
$$;

-- back to strict validation for every later migration file
set check_function_bodies = on;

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
