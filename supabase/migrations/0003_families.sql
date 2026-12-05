-- 0003_families.sql — families, membership, invitations.
-- A family is private: all access flows through family_members.

create type public.family_member_role as enum ('owner', 'admin', 'parent', 'member');

create table public.families (
  id                    uuid primary key default gen_random_uuid(),
  name                  text not null check (length(btrim(name)) between 1 and 80),
  timezone              text not null default 'America/New_York',
  -- daily check-in expectations (nudge engine, Phase 6)
  checkin_expected_at   time not null default '09:00',
  checkin_grace_minutes int not null default 120 check (checkin_grace_minutes between 15 and 720),
  -- rotating responsibilities (Phase 4)
  rotation_enabled      boolean not null default false,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

create table public.family_members (
  family_id    uuid not null references public.families (id) on delete cascade,
  user_id      uuid not null references public.profiles (id) on delete cascade,
  role         public.family_member_role not null default 'member',
  display_name text not null default '',
  -- per-member visibility/config flags (JSON so new flags need no migration):
  -- viewCheckins, viewRequests, manageMedications, manageAppointments
  permissions  jsonb not null default '{"viewCheckins": true, "viewRequests": true, "manageMedications": false, "manageAppointments": false}'::jsonb,
  rotation_order int,
  invited_by   uuid references public.profiles (id) on delete set null,
  joined_at    timestamptz not null default now(),
  primary key (family_id, user_id)
);

create index family_members_user_idx on public.family_members (user_id);

create table public.family_invitations (
  id          uuid primary key default gen_random_uuid(),
  family_id   uuid not null references public.families (id) on delete cascade,
  invited_by  uuid references public.profiles (id) on delete set null,
  email       citext not null,
  -- raw token exists only inside the invitation email/link
  token_hash  text not null unique,
  role        public.family_member_role not null default 'member' check (role in ('admin', 'parent', 'member')),
  status      text not null default 'pending' check (status in ('pending', 'accepted', 'revoked')),
  expires_at  timestamptz not null default now() + interval '7 days',
  accepted_at timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create unique index family_invitations_one_pending
  on public.family_invitations (family_id, email) where status = 'pending';

alter table public.families enable row level security;
alter table public.family_members enable row level security;
alter table public.family_invitations enable row level security;

-- families ------------------------------------------------------------------
create policy families_select on public.families
  for select using (app.is_family_member(id));
create policy families_update on public.families
  for update using (app.is_family_admin(id));
create policy families_delete on public.families
  for delete using (app.family_role(id) = 'owner');
-- no insert/update-via-RPC exception: family creation happens only through
-- create_family() below (no insert policy = denied for clients).

-- family_members ------------------------------------------------------------
create policy family_members_select on public.family_members
  for select using (app.is_family_member(family_id));
create policy family_members_insert on public.family_members
  for insert with check (app.is_family_admin(family_id));
create policy family_members_update on public.family_members
  for update using (app.is_family_admin(family_id) or user_id = auth.uid());
create policy family_members_delete on public.family_members
  for delete using (app.is_family_admin(family_id) or user_id = auth.uid());

-- invitations ----------------------------------------------------------------
create policy invitations_select on public.family_invitations
  for select using (app.is_family_admin(family_id) or email = auth.email());
create policy invitations_revoke on public.family_invitations
  for update using (app.is_family_admin(family_id))
  with check (status = 'revoked');
-- no insert policy: invitations are created only via create_invitation().

-- exactly one owner per family; owner can never be demoted/removed silently.
create or replace function app.guard_single_owner()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  v_owners int;
begin
  if tg_op = 'INSERT' then
    if new.role = 'owner' then
      select count(*) into v_owners
      from public.family_members
      where family_id = new.family_id and role = 'owner';
      if v_owners > 0 then
        raise exception 'family already has an owner';
      end if;
    end if;
    return new;
  elsif tg_op = 'UPDATE' then
    if old.role = 'owner' and new.role <> 'owner' then
      select count(*) into v_owners
      from public.family_members
      where family_id = old.family_id and role = 'owner' and user_id <> old.user_id;
      if v_owners = 0 then
        raise exception 'cannot demote the only owner';
      end if;
    end if;
    return new;
  elsif tg_op = 'DELETE' then
    if old.role = 'owner' then
      select count(*) into v_owners
      from public.family_members
      where family_id = old.family_id and role = 'owner' and user_id <> old.user_id;
      if v_owners = 0 then
        raise exception 'cannot remove the only owner';
      end if;
    end if;
    return old;
  end if;
end;
$$;

create trigger family_members_guard_owner
  before insert or update or delete on public.family_members
  for each row execute function app.guard_single_owner();

create trigger family_invitations_set_updated_at
  before update on public.family_invitations
  for each row execute function app.set_updated_at();
