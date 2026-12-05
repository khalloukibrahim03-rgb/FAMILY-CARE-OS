-- 0007_medications.sql — medication management (family-entered information;
-- the system never generates medical recommendations).

create table public.medications (
  id                     uuid primary key default gen_random_uuid(),
  family_id              uuid not null references public.families (id) on delete cascade,
  name                   text not null check (char_length(btrim(name)) between 1 and 120),
  dosage                 text not null default '' check (char_length(dosage) <= 200),
  instructions           text not null default '' check (char_length(instructions) <= 1000),
  start_date             date not null default current_date,
  end_date               date,
  responsible_member_id  uuid references public.profiles (id) on delete set null,
  refill_due_date        date,
  is_active              boolean not null default true,
  created_by             uuid not null references public.profiles (id) on delete cascade,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);

create index medications_family_idx on public.medications (family_id, is_active);

create table public.medication_schedules (
  id            uuid primary key default gen_random_uuid(),
  medication_id uuid not null references public.medications (id) on delete cascade,
  family_id     uuid not null references public.families (id) on delete cascade,
  time_of_day   time not null,
  -- ISO weekdays with a dose, e.g. '1,3,5' (1 = Monday); '1,2,3,4,5,6,7' = daily
  days_of_week  text not null default '1,2,3,4,5,6,7'
                check (days_of_week ~ '^(,[1-7])*[1-7](,[1-7])*$|^$'),
  dosage        text check (char_length(dosage) <= 200),
  is_active     boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (medication_id, time_of_day, days_of_week)
);

create table public.medication_logs (
  id             uuid primary key default gen_random_uuid(),
  medication_id  uuid not null references public.medications (id) on delete cascade,
  schedule_id    uuid references public.medication_schedules (id) on delete set null,
  family_id      uuid not null references public.families (id) on delete cascade,
  logged_by      uuid not null references public.profiles (id) on delete cascade,
  scheduled_for  timestamptz,
  taken          boolean not null,
  note           text default '' check (char_length(note) <= 500),
  logged_at      timestamptz not null default now()
);

create index medication_logs_med_idx on public.medication_logs (medication_id, logged_at desc);

alter table public.medications enable row level security;
alter table public.medication_schedules enable row level security;
alter table public.medication_logs enable row level security;

-- medications: family reads; admins, the responsible member and the creator
-- manage. "manageMedications" permission grants members management too.
create policy medications_select on public.medications
  for select using (app.is_family_member(family_id));
create policy medications_insert on public.medications
  for insert with check (
    app.is_family_member(family_id)
    and (
      app.is_family_admin(family_id)
      or responsible_member_id = auth.uid()
      or coalesce((select fm.permissions->>'manageMedications'
                   from public.family_members fm
                   where fm.family_id = family_id and fm.user_id = auth.uid()),
                  'false')::boolean
    )
  );
create policy medications_update on public.medications
  for update using (
    app.is_family_admin(family_id)
    or responsible_member_id = auth.uid()
    or created_by = auth.uid()
    or coalesce((select fm.permissions->>'manageMedications'
                 from public.family_members fm
                 where fm.family_id = family_id and fm.user_id = auth.uid()),
                'false')::boolean
  );
create policy medications_delete on public.medications
  for delete using (
    app.is_family_admin(family_id) or created_by = auth.uid()
  );

-- the responsible member must belong to the family
create or replace function app.medications_validate()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  perform app.require_family_member(new.family_id, new.responsible_member_id);
  return new;
end;
$$;

create trigger medications_validate
  before insert or update on public.medications
  for each row execute function app.medications_validate();

-- schedules follow their medication's family; members read, managers write
create policy schedules_select on public.medication_schedules
  for select using (app.is_family_member(family_id));
create policy schedules_insert on public.medication_schedules
  for insert with check (
    app.is_family_member(family_id)
    and exists (select 1 from public.medications m
                where m.id = medication_id
                  and (app.is_family_admin(m.family_id)
                       or m.responsible_member_id = auth.uid()
                       or m.created_by = auth.uid()))
  );
create policy schedules_update on public.medication_schedules
  for update using (
    app.is_family_admin(family_id)
    or exists (select 1 from public.medications m
               where m.id = medication_id
                 and (m.responsible_member_id = auth.uid() or m.created_by = auth.uid()))
  );
create policy schedules_delete on public.medication_schedules
  for delete using (
    app.is_family_admin(family_id)
    or exists (select 1 from public.medications m
               where m.id = medication_id
                 and (m.responsible_member_id = auth.uid() or m.created_by = auth.uid()))
  );

-- logs: family members record confirmations; they are immutable facts —
-- editable only briefly by the author.
create policy logs_insert on public.medication_logs
  for insert with check (logged_by = auth.uid() and app.is_family_member(family_id));
create policy logs_select on public.medication_logs
  for select using (app.is_family_member(family_id));
create policy logs_update on public.medication_logs
  for update using (
    logged_by = auth.uid() and logged_at > now() - interval '24 hours'
  );
create policy logs_delete on public.medication_logs
  for delete using (
    logged_by = auth.uid() and logged_at > now() - interval '24 hours'
  );

create trigger medications_set_updated_at
  before update on public.medications
  for each row execute function app.set_updated_at();

create trigger medication_schedules_set_updated_at
  before update on public.medication_schedules
  for each row execute function app.set_updated_at();
