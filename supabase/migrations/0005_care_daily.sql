-- 0005_care_daily.sql — Parent Home: daily check-ins and care requests.

create table public.daily_checkins (
  id            uuid primary key default gen_random_uuid(),
  family_id     uuid not null references public.families (id) on delete cascade,
  user_id       uuid not null references public.profiles (id) on delete cascade,
  checked_in_at timestamptz not null default now(),
  source        text not null default 'app' check (source in ('app', 'widget', 'voice')),
  note          text default '' check (char_length(note) <= 500),
  -- one check-in per UTC day per user (immutable expression for uniqueness)
  checkin_date  date generated always as ((checked_in_at at time zone 'utc')::date) stored
);

create unique index daily_checkins_once_per_day on public.daily_checkins (user_id, checkin_date);
create index daily_checkins_family_idx on public.daily_checkins (family_id, checked_in_at desc);

create table public.care_requests (
  id           uuid primary key default gen_random_uuid(),
  family_id    uuid not null references public.families (id) on delete cascade,
  requested_by uuid not null references public.profiles (id) on delete cascade,
  request_type text not null check (request_type in ('call', 'medication', 'transportation', 'shopping', 'visit', 'general', 'custom')),
  details      text not null default '' check (char_length(details) <= 1000),
  status       text not null default 'open' check (status in ('open', 'claimed', 'resolved', 'cancelled')),
  claimed_by   uuid references public.profiles (id) on delete set null,
  resolved_at  timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index care_requests_family_idx on public.care_requests (family_id, status, created_at desc);

alter table public.daily_checkins enable row level security;
alter table public.care_requests enable row level security;

-- check-ins: the parent writes their own; family members can read only when
-- their membership permission flag viewCheckins is enabled. No updates
-- (immutable record); users may delete their own.
create policy checkins_insert on public.daily_checkins
  for insert with check (user_id = auth.uid() and app.is_family_member(family_id));
create policy checkins_select on public.daily_checkins
  for select using (
    user_id = auth.uid()
    or (
      app.is_family_member(family_id)
      and (app.family_role(family_id) in ('owner', 'admin')
           or coalesce(
                (select fm.permissions->>'viewCheckins'
                 from public.family_members fm
                 where fm.family_id = family_id and fm.user_id = auth.uid()),
                'false')::boolean
           )
    )
  );
create policy checkins_delete on public.daily_checkins
  for delete using (user_id = auth.uid() or app.is_platform_admin());

-- care requests: parent creates for their family; family sees per permission;
-- requester / claimer / admins manage status.
create policy requests_insert on public.care_requests
  for insert with check (requested_by = auth.uid() and app.is_family_member(family_id));
create policy requests_select on public.care_requests
  for select using (
    app.is_family_member(family_id)
    and (
      requested_by = auth.uid()
      or claimed_by = auth.uid()
      or app.family_role(family_id) in ('owner', 'admin')
      or coalesce(
            (select fm.permissions->>'viewRequests'
             from public.family_members fm
             where fm.family_id = family_id and fm.user_id = auth.uid()),
            'false')::boolean
    )
  );
create policy requests_update on public.care_requests
  for update using (
    app.is_family_admin(family_id)
    or requested_by = auth.uid()
    or claimed_by = auth.uid()
  );
create policy requests_delete on public.care_requests
  for delete using (requested_by = auth.uid() or app.is_family_admin(family_id));

create trigger care_requests_set_updated_at
  before update on public.care_requests
  for each row execute function app.set_updated_at();
