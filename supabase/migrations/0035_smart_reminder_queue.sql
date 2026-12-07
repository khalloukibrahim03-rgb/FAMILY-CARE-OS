-- 0035_smart_reminder_queue.sql
-- Server-owned reminder queue. Client users never read or write this table;
-- the authenticated inbox remains public.notifications under recipient RLS.
create table public.care_reminder_jobs (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  source_type text not null check (source_type in ('medication', 'appointment')),
  source_id uuid not null,
  reminder_kind text not null check (reminder_kind in ('scheduled_dose', 'appointment_24h', 'appointment_2h')),
  scheduled_for timestamptz not null,
  available_at timestamptz not null,
  status text not null default 'queued'
    check (status in ('queued', 'processing', 'delivered', 'failed', 'cancelled')),
  attempt_count smallint not null default 0 check (attempt_count between 0 and 10),
  locked_until timestamptz,
  dedupe_key text not null unique,
  -- IDs only: never copy medication names, doses, appointment titles, notes,
  -- addresses, or other sensitive content into the queue.
  payload jsonb not null default '{}'::jsonb
    check (jsonb_typeof(payload) = 'object'),
  last_error_code text check (last_error_code is null or last_error_code ~ '^[a-z0-9_]{1,60}$'),
  processed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index care_reminder_jobs_due_idx
  on public.care_reminder_jobs (available_at, created_at)
  where status = 'queued';
create index care_reminder_jobs_family_idx
  on public.care_reminder_jobs (family_id, scheduled_for desc);

alter table public.care_reminder_jobs enable row level security;
revoke all on public.care_reminder_jobs from public, anon, authenticated;
grant all privileges on public.care_reminder_jobs to service_role;

create trigger care_reminder_jobs_set_updated_at
  before update on public.care_reminder_jobs
  for each row execute function app.set_updated_at();

-- Appointment reminders are anchored to the scheduled instant and recipient.
-- Rescheduling produces a new dedupe key; cancellation invalidates queued jobs.
create or replace function app.schedule_appointment_reminders()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_recipient uuid;
  v_key_suffix text;
  v_24h_at timestamptz;
  v_2h_at timestamptz;
begin
  if tg_op = 'UPDATE' then
    update public.care_reminder_jobs
       set status = 'cancelled', locked_until = null
     where source_type = 'appointment'
       and source_id = old.id
       and status = 'queued';
  end if;

  if new.status <> 'scheduled' or new.appointment_at <= pg_catalog.now() then
    return new;
  end if;

  v_recipient := coalesce(new.transport_assigned_to, new.created_by);
  v_key_suffix := pg_catalog.to_char(new.appointment_at at time zone 'UTC', 'YYYYMMDDHH24MISS');

  if new.appointment_at > pg_catalog.now() + interval '2 hours' then
    v_24h_at := greatest(new.appointment_at - interval '24 hours', pg_catalog.now());
    insert into public.care_reminder_jobs (
      family_id, recipient_id, source_type, source_id, reminder_kind,
      scheduled_for, available_at, dedupe_key, payload
    ) values (
      new.family_id, v_recipient, 'appointment', new.id, 'appointment_24h',
      v_24h_at, v_24h_at,
      'appointment:' || new.id::text || ':24h:' || v_key_suffix || ':' || v_recipient::text,
      pg_catalog.jsonb_build_object('source_id', new.id)
    ) on conflict (dedupe_key) do nothing;
  end if;

  v_2h_at := greatest(new.appointment_at - interval '2 hours', pg_catalog.now());
  insert into public.care_reminder_jobs (
    family_id, recipient_id, source_type, source_id, reminder_kind,
    scheduled_for, available_at, dedupe_key, payload
  ) values (
    new.family_id, v_recipient, 'appointment', new.id, 'appointment_2h',
    v_2h_at, v_2h_at,
    'appointment:' || new.id::text || ':2h:' || v_key_suffix || ':' || v_recipient::text,
    pg_catalog.jsonb_build_object('source_id', new.id)
  ) on conflict (dedupe_key) do nothing;

  return new;
end;
$$;

drop trigger if exists appointments_schedule_reminders on public.appointments;
create trigger appointments_schedule_reminders
  after insert or update of appointment_at, status, transport_assigned_to
  on public.appointments
  for each row execute function app.schedule_appointment_reminders();

-- Replenish the next seven days of family-local medication dose reminders.
-- This server-only RPC is idempotent; call it before claiming due jobs.
create or replace function public.enqueue_upcoming_medication_reminders()
returns integer
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_inserted integer := 0;
begin
  insert into public.care_reminder_jobs (
    family_id, recipient_id, source_type, source_id, reminder_kind,
    scheduled_for, available_at, dedupe_key, payload
  )
  select
    m.family_id,
    coalesce(m.responsible_member_id, m.created_by),
    'medication',
    m.id,
    'scheduled_dose',
    ((days.local_day + s.time_of_day) at time zone f.timezone),
    ((days.local_day + s.time_of_day) at time zone f.timezone),
    'medication:' || m.id::text || ':' || s.id::text || ':' ||
      days.local_day::text || ':' || coalesce(m.responsible_member_id, m.created_by)::text,
    pg_catalog.jsonb_build_object('source_id', m.id, 'schedule_id', s.id)
  from public.medications m
  join public.medication_schedules s
    on s.medication_id = m.id and s.family_id = m.family_id
  join public.families f on f.id = m.family_id
  join public.family_members recipient
    on recipient.family_id = m.family_id
   and recipient.user_id = coalesce(m.responsible_member_id, m.created_by)
  cross join lateral generate_series(
    (pg_catalog.now() at time zone f.timezone)::date,
    (pg_catalog.now() at time zone f.timezone)::date + 6,
    interval '1 day'
  ) as days(local_day)
  where m.is_active
    and s.is_active
    and not f.deletion_pending
    and m.start_date <= days.local_day::date
    and (m.end_date is null or m.end_date >= days.local_day::date)
    and s.days_of_week <> ''
    and pg_catalog.position(
      ',' || pg_catalog.extract(isodow from days.local_day)::int::text || ','
      in ',' || s.days_of_week || ','
    ) > 0
    and ((days.local_day::date + s.time_of_day) at time zone f.timezone)
      > pg_catalog.now() - interval '15 minutes'
  on conflict (dedupe_key) do nothing;

  get diagnostics v_inserted = row_count;
  return v_inserted;
end;
$$;

-- Atomically lease a bounded batch. SKIP LOCKED allows overlapping invocations
-- without duplicate claims. Expired leases are returned to the queue.
create or replace function public.claim_due_care_reminders(p_limit integer default 50)
returns setof public.care_reminder_jobs
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if p_limit is null or p_limit < 1 or p_limit > 200 then
    raise exception 'invalid_batch_size';
  end if;

  return query
  with due as (
    select j.id
    from public.care_reminder_jobs j
    where j.status = 'queued'
      and j.available_at <= pg_catalog.now()
      and (j.locked_until is null or j.locked_until <= pg_catalog.now())
    order by j.available_at, j.created_at
    for update skip locked
    limit p_limit
  )
  update public.care_reminder_jobs j
     set status = 'processing',
         attempt_count = least(j.attempt_count + 1, 10),
         locked_until = pg_catalog.now() + interval '2 minutes',
         updated_at = pg_catalog.now()
    from due
   where j.id = due.id
  returning j.*;
end;
$$;

revoke all on function public.enqueue_upcoming_medication_reminders() from public, anon, authenticated;
revoke all on function public.claim_due_care_reminders(integer) from public, anon, authenticated;
grant execute on function public.enqueue_upcoming_medication_reminders() to service_role;
grant execute on function public.claim_due_care_reminders(integer) to service_role;
