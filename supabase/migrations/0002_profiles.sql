-- 0002_profiles.sql — user profiles for authenticated users.
-- The auth user row lives in auth.users (Supabase Auth); profiles holds
-- app-level identity. app_role is NOT user-writable (guard trigger below).

create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  email       citext not null unique,
  full_name   text not null default '',
  avatar_path text,
  app_role    text not null default 'user' check (app_role in ('user', 'admin')),
  locale      text not null default 'en' check (locale in ('en', 'ar', 'fr')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index profiles_app_role_idx on public.profiles (app_role) where app_role = 'admin';

alter table public.profiles enable row level security;

create policy profiles_select on public.profiles
  for select using (id = auth.uid() or app.is_platform_admin());

create policy profiles_insert on public.profiles
  for insert with check (id = auth.uid());

create policy profiles_update on public.profiles
  for update using (id = auth.uid() or app.is_platform_admin());

create policy profiles_delete on public.profiles
  for delete using (id = auth.uid() or app.is_platform_admin());

-- Users may not promote themselves to admin or change their email here.
-- (Email changes go through Supabase Auth.)
create or replace function app.profiles_guard_changes()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if not app.is_platform_admin() then
    new.app_role := old.app_role;
    new.email    := old.email;
    new.id       := old.id;
  end if;
  return new;
end;
$$;

create trigger profiles_guard_changes
  before update on public.profiles
  for each row execute function app.profiles_guard_changes();

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function app.set_updated_at();
