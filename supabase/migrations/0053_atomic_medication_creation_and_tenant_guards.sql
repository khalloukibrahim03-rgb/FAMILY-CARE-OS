-- Medication and schedule rows must stay within one family tenant.
create or replace function app.medication_schedules_validate()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, app
as $$
declare
  v_medication public.medications%rowtype;
begin
  select * into v_medication
  from public.medications
  where id = new.medication_id;

  if not found or v_medication.family_id is distinct from new.family_id then
    raise exception 'medication schedule family must match its medication'
      using errcode = 'P0001';
  end if;

  if auth.uid() is not null and not (
    coalesce(app.is_family_admin(v_medication.family_id), false)
    or v_medication.responsible_member_id is not distinct from auth.uid()
    or v_medication.created_by is not distinct from auth.uid()
  ) then
    raise exception 'medication manager required' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists medication_schedules_validate on public.medication_schedules;
create trigger medication_schedules_validate
  before insert or update on public.medication_schedules
  for each row execute function app.medication_schedules_validate();

create or replace function app.medication_logs_validate()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_medication_family uuid;
  v_schedule_medication uuid;
  v_schedule_family uuid;
begin
  select family_id into v_medication_family
  from public.medications
  where id = new.medication_id;

  if not found or v_medication_family is distinct from new.family_id then
    raise exception 'medication log family must match its medication'
      using errcode = 'P0001';
  end if;

  if new.schedule_id is not null then
    select medication_id, family_id
    into v_schedule_medication, v_schedule_family
    from public.medication_schedules
    where id = new.schedule_id;

    if not found
       or v_schedule_medication is distinct from new.medication_id
       or v_schedule_family is distinct from new.family_id then
      raise exception 'medication log schedule must match its medication and family'
        using errcode = 'P0001';
    end if;
  end if;

  perform app.require_family_member(new.family_id, new.logged_by);

  if auth.uid() is not null and new.logged_by is distinct from auth.uid() then
    raise exception 'medication log author must match authenticated user'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists medication_logs_validate on public.medication_logs;
create trigger medication_logs_validate
  before insert or update on public.medication_logs
  for each row execute function app.medication_logs_validate();

-- Keep creation of a medication and its schedule rows in one transaction.
create or replace function public.create_family_medication(
  p_family_id uuid,
  p_created_by uuid,
  p_name text,
  p_dosage text default '',
  p_instructions text default '',
  p_start_date date default current_date,
  p_end_date date default null,
  p_responsible_member_id uuid default null,
  p_schedule_times time[] default '{}'
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, auth, app
as $$
declare
  v_medication_id uuid;
  v_time time;
begin
  if auth.uid() is null or p_created_by is distinct from auth.uid() then
    raise exception 'medication creator must match authenticated user'
      using errcode = '42501';
  end if;
  if p_family_id is null or not app.is_family_member(p_family_id) then
    raise exception 'family membership required' using errcode = '42501';
  end if;
  if p_name is null or char_length(btrim(p_name)) not between 1 and 120 then
    raise exception 'invalid medication name' using errcode = '22023';
  end if;
  if char_length(coalesce(p_dosage, '')) > 200
     or char_length(coalesce(p_instructions, '')) > 1000 then
    raise exception 'medication details are too long' using errcode = '22023';
  end if;
  if p_end_date is not null and p_end_date < p_start_date then
    raise exception 'medication end date precedes start date' using errcode = '22023';
  end if;
  if p_responsible_member_id is not null and not exists (
    select 1 from public.family_members
    where family_id = p_family_id and user_id = p_responsible_member_id
  ) then
    raise exception 'responsible member must belong to the family'
      using errcode = '23514';
  end if;
  if not (
    coalesce(app.is_family_admin(p_family_id), false)
    or p_responsible_member_id is not distinct from auth.uid()
    or coalesce(app.member_has_permission(p_family_id, 'manageMedications'), false)
  ) then
    raise exception 'medication manager required' using errcode = '42501';
  end if;

  if cardinality(coalesce(p_schedule_times, '{}'::time[])) <>
     (select count(distinct scheduled_time)
      from unnest(coalesce(p_schedule_times, '{}'::time[])) as scheduled_time) then
    raise exception 'duplicate medication schedule times' using errcode = '22023';
  end if;

  insert into public.medications (
    family_id, name, dosage, instructions, start_date, end_date,
    responsible_member_id, created_by
  ) values (
    p_family_id, btrim(p_name), coalesce(p_dosage, ''),
    coalesce(p_instructions, ''), p_start_date, p_end_date,
    p_responsible_member_id, auth.uid()
  )
  returning id into v_medication_id;

  foreach v_time in array coalesce(p_schedule_times, '{}'::time[])
  loop
    insert into public.medication_schedules (
      medication_id, family_id, time_of_day, days_of_week, dosage
    ) values (
      v_medication_id, p_family_id, v_time, '1,2,3,4,5,6,7',
      nullif(coalesce(p_dosage, ''), '')
    );
  end loop;

  return v_medication_id;
end;
$$;

revoke all on function public.create_family_medication(uuid, uuid, text, text, text, date, date, uuid, time[]) from public, anon;
grant execute on function public.create_family_medication(uuid, uuid, text, text, text, date, date, uuid, time[]) to authenticated;

-- Medication ownership is tenant identity and must not be reassigned by row updates.
create or replace function app.medications_guard_identity()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  if new.family_id is distinct from old.family_id
     or new.created_by is distinct from old.created_by then
    raise exception 'medication family and creator are immutable'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists medications_guard_identity on public.medications;
create trigger medications_guard_identity
  before update on public.medications
  for each row execute function app.medications_guard_identity();
