-- 0008_appointments_events.sql — appointments and the family calendar.

create table public.appointments (
  id                    uuid primary key default gen_random_uuid(),
  family_id             uuid not null references public.families (id) on delete cascade,
  title                 text not null check (char_length(btrim(title)) between 1 and 200),
  category              text not null default 'other' check (category in ('medical', 'personal', 'family', 'other')),
  location              text default '' check (char_length(location) <= 300),
  appointment_at        timestamptz not null,
  duration_minutes      int check (duration_minutes between 5 and 1440),
  transport_assigned_to uuid references public.profiles (id) on delete set null,
  notes                 text default '' check (char_length(notes) <= 1000),
  status                text not null default 'scheduled' check (status in ('scheduled', 'completed', 'cancelled')),
  created_by            uuid not null references public.profiles (id) on delete cascade,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

create index appointments_family_idx on public.appointments (family_id, appointment_at);

create table public.family_events (
  id         uuid primary key default gen_random_uuid(),
  family_id  uuid not null references public.families (id) on delete cascade,
  event_type text not null default 'other' check (event_type in ('birthday', 'anniversary', 'visit', 'refill', 'other')),
  title      text not null check (char_length(btrim(title)) between 1 and 200),
  event_date date not null,
  recurrence text not null default 'none' check (recurrence in ('none', 'yearly')),
  notes      text default '' check (char_length(notes) <= 500),
  created_by uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index family_events_family_idx on public.family_events (family_id, event_date);

alter table public.appointments enable row level security;
alter table public.family_events enable row level security;

create policy appointments_select on public.appointments
  for select using (app.is_family_member(family_id));
create policy appointments_insert on public.appointments
  for insert with check (created_by = auth.uid() and app.is_family_member(family_id));
create policy appointments_update on public.appointments
  for update using (
    app.is_family_admin(family_id)
    or created_by = auth.uid()
    or transport_assigned_to = auth.uid()
    or coalesce((select fm.permissions->>'manageAppointments'
                 from public.family_members fm
                 where fm.family_id = family_id and fm.user_id = auth.uid()),
                'false')::boolean
  );
create policy appointments_delete on public.appointments
  for delete using (created_by = auth.uid() or app.is_family_admin(family_id));

create or replace function app.appointments_validate()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  perform app.require_family_member(new.family_id, new.transport_assigned_to);
  return new;
end;
$$;

create trigger appointments_validate
  before insert or update on public.appointments
  for each row execute function app.appointments_validate();

create policy events_select on public.family_events
  for select using (app.is_family_member(family_id));
create policy events_insert on public.family_events
  for insert with check (created_by = auth.uid() and app.is_family_member(family_id));
create policy events_update on public.family_events
  for update using (created_by = auth.uid() or app.is_family_admin(family_id));
create policy events_delete on public.family_events
  for delete using (created_by = auth.uid() or app.is_family_admin(family_id));

create trigger appointments_set_updated_at
  before update on public.appointments
  for each row execute function app.set_updated_at();

create trigger family_events_set_updated_at
  before update on public.family_events
  for each row execute function app.set_updated_at();
