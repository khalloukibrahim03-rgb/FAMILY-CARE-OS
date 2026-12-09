-- 0060_validate_reminder_source_before_delivery.sql
-- Revalidate the source immediately before delivering a reminder. Appointment
-- edits can race with a claimed job, and medication schedules/doses can change
-- after the queue was replenished.

create or replace function app.care_reminder_job_is_current(
  p_job public.care_reminder_jobs
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_schedule_id uuid;
begin
  -- Keep the same lock order as account and membership guards:
  -- profile -> family -> membership. This prevents deletion/revocation races
  -- without introducing a reverse-order deadlock.
  perform 1
  from public.profiles p
  where p.id = p_job.recipient_id
    and not p.deletion_pending
  for share;
  if not found then return false; end if;

  perform 1
  from public.families f
  where f.id = p_job.family_id
    and not f.deletion_pending
  for share;
  if not found then return false; end if;

  perform 1
  from public.family_members fm
  where fm.family_id = p_job.family_id
    and fm.user_id = p_job.recipient_id
  for share;
  if not found then return false; end if;

  if p_job.source_type = 'appointment' then
    perform 1
    from public.appointments a
    where a.id = p_job.source_id
      and a.family_id = p_job.family_id
      and a.status = 'scheduled'
      and a.appointment_at > pg_catalog.now()
      and coalesce(a.transport_assigned_to, a.created_by) = p_job.recipient_id
      and pg_catalog.split_part(p_job.dedupe_key, ':', 4) =
        pg_catalog.to_char(a.appointment_at at time zone 'UTC', 'YYYYMMDDHH24MISS')
    for share of a;
    return found;
  end if;

  if p_job.source_type = 'medication' then
    if coalesce(p_job.payload->>'schedule_id', '') !~*
      '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      return false;
    end if;
    v_schedule_id := (p_job.payload->>'schedule_id')::uuid;

    perform 1
    from public.medications m
    join public.medication_schedules s
      on s.medication_id = m.id
     and s.family_id = m.family_id
    join public.families f on f.id = m.family_id
    where m.id = p_job.source_id
      and m.family_id = p_job.family_id
      and m.is_active
      and s.id = v_schedule_id
      and s.is_active
      and coalesce(m.responsible_member_id, m.created_by) = p_job.recipient_id
      and (p_job.scheduled_for at time zone f.timezone)::date >= m.start_date
      and (m.end_date is null or
           (p_job.scheduled_for at time zone f.timezone)::date <= m.end_date)
      and s.days_of_week <> ''
      and pg_catalog.strpos(
        ',' || s.days_of_week || ',',
        ',' || extract(isodow from (p_job.scheduled_for at time zone f.timezone))::integer::text || ','
      ) > 0
      and (
        (
          (p_job.scheduled_for at time zone f.timezone)::date + s.time_of_day
        ) at time zone f.timezone
      ) = p_job.scheduled_for
      and not exists (
        select 1
        from public.medication_logs l
        where l.medication_id = m.id
          and l.schedule_id = s.id
          and l.scheduled_for = p_job.scheduled_for
          and l.taken
      )
    for share of m, s;
    return found;
  end if;

  return false;
end;
$$;

revoke all on function app.care_reminder_job_is_current(public.care_reminder_jobs)
  from public, anon, authenticated;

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
  with exhausted as (
    update public.care_reminder_jobs j
       set status = 'failed',
           locked_until = null,
           processed_at = pg_catalog.now(),
           last_error_code = 'max_attempts',
           updated_at = pg_catalog.now()
     where (
         (j.status = 'queued' and j.available_at <= pg_catalog.now())
         or (j.status = 'processing' and (j.locked_until is null or j.locked_until <= pg_catalog.now()))
       )
       and (j.locked_until is null or j.locked_until <= pg_catalog.now())
       and j.attempt_count >= 10
    returning j.id
  ),
  due as (
    select j.id
    from public.care_reminder_jobs j
    where (
        (j.status = 'queued' and j.available_at <= pg_catalog.now())
        or (j.status = 'processing' and (j.locked_until is null or j.locked_until <= pg_catalog.now()))
      )
      and (j.locked_until is null or j.locked_until <= pg_catalog.now())
      and j.attempt_count < 10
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

revoke all on function public.claim_due_care_reminders(integer) from public, anon, authenticated;
grant execute on function public.claim_due_care_reminders(integer) to service_role;

create or replace function public.process_due_care_reminders(p_limit integer default 50)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_job public.care_reminder_jobs%rowtype;
  v_prefs jsonb;
  v_timezone text;
  v_locale text;
  v_start time;
  v_end time;
  v_local_now timestamp without time zone;
  v_local_time time;
  v_quiet boolean;
  v_end_date date;
  v_resume_at timestamptz;
  v_enqueued integer := 0;
  v_claimed integer := 0;
  v_delivered integer := 0;
  v_deferred integer := 0;
  v_failed integer := 0;
  v_cancelled integer := 0;
  v_title text;
  v_body text;
begin
  v_enqueued := public.enqueue_upcoming_medication_reminders();

  for v_job in
    select * from public.claim_due_care_reminders(p_limit)
  loop
    v_claimed := v_claimed + 1;
    begin
      if not exists (
        select 1 from public.family_members fm
        where fm.family_id = v_job.family_id
          and fm.user_id = v_job.recipient_id
      ) then
        update public.care_reminder_jobs
           set status = 'cancelled', locked_until = null, processed_at = pg_catalog.now()
         where id = v_job.id;
        v_cancelled := v_cancelled + 1;
        continue;
      end if;

      select
        case when exists (
          select 1 from pg_catalog.pg_timezone_names tz where tz.name = f.timezone
        ) then f.timezone else 'UTC' end,
        coalesce(np.prefs, '{}'::jsonb),
        coalesce(p.locale, 'en')
      into v_timezone, v_prefs, v_locale
      from public.families f
      left join public.notification_preferences np
        on np.family_id = f.id and np.user_id = v_job.recipient_id
      join public.profiles p on p.id = v_job.recipient_id
      where f.id = v_job.family_id
        and not f.deletion_pending
        and not p.deletion_pending;

      if not found then
        update public.care_reminder_jobs
           set status = 'cancelled', locked_until = null, processed_at = pg_catalog.now()
         where id = v_job.id;
        v_cancelled := v_cancelled + 1;
        continue;
      end if;

      v_start := case
        when coalesce(v_prefs->>'quietHoursStart', '') ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
          then (v_prefs->>'quietHoursStart')::time
        else time '22:00'
      end;
      v_end := case
        when coalesce(v_prefs->>'quietHoursEnd', '') ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
          then (v_prefs->>'quietHoursEnd')::time
        else time '08:00'
      end;

      v_local_now := pg_catalog.now() at time zone v_timezone;
      v_local_time := v_local_now::time;
      v_quiet := case
        when v_start = v_end then false
        when v_start < v_end then v_local_time >= v_start and v_local_time < v_end
        else v_local_time >= v_start or v_local_time < v_end
      end;

      if not app.care_reminder_job_is_current(v_job) then
        update public.care_reminder_jobs
           set status = 'cancelled',
               locked_until = null,
               processed_at = pg_catalog.now(),
               last_error_code = 'stale_source',
               updated_at = pg_catalog.now()
         where id = v_job.id;
        v_cancelled := v_cancelled + 1;
        continue;
      end if;

      if v_quiet then
        if v_start < v_end or v_local_time < v_end then
          v_end_date := v_local_now::date;
        else
          v_end_date := v_local_now::date + 1;
        end if;
        v_resume_at := (v_end_date + v_end) at time zone v_timezone;

        update public.care_reminder_jobs
           set status = 'queued',
               available_at = greatest(v_resume_at, pg_catalog.now() + interval '1 minute'),
               locked_until = null,
               attempt_count = greatest(attempt_count - 1, 0),
               updated_at = pg_catalog.now()
         where id = v_job.id;
        v_deferred := v_deferred + 1;
        continue;
      end if;

      if v_job.source_type = 'medication' then
        if v_locale = 'ar' then
          v_title := 'تذكير بالدواء';
          v_body := 'حان وقت الجرعة المجدولة.';
        elsif v_locale = 'fr' then
          v_title := 'Rappel de médicament';
          v_body := 'Une prise de médicament est prévue.';
        else
          v_title := 'Medication reminder';
          v_body := 'A scheduled medication time is coming up.';
        end if;
      else
        if v_locale = 'ar' then
          v_title := 'تذكير بموعد';
          v_body := 'لديكم موعد عائلي قادم.';
        elsif v_locale = 'fr' then
          v_title := 'Rappel de rendez-vous';
          v_body := 'Un rendez-vous familial approche.';
        else
          v_title := 'Upcoming appointment';
          v_body := 'A family appointment is coming up.';
        end if;
      end if;

      insert into public.notifications (
        family_id, recipient_id, type, title, body, data, deep_link, dedupe_key
      ) values (
        v_job.family_id,
        v_job.recipient_id,
        case when v_job.source_type = 'medication'
          then 'medication_reminder' else 'appointment_reminder' end,
        v_title,
        v_body,
        pg_catalog.jsonb_build_object(
          'reminderId', v_job.id,
          'sourceType', v_job.source_type
        ),
        '/notifications',
        'care-reminder:' || v_job.id::text
      )
      on conflict (dedupe_key) where dedupe_key is not null do nothing;

      update public.care_reminder_jobs
         set status = 'delivered',
             processed_at = pg_catalog.now(),
             locked_until = null,
             last_error_code = null,
             updated_at = pg_catalog.now()
       where id = v_job.id;
      v_delivered := v_delivered + 1;

    exception when others then
      update public.care_reminder_jobs
         set status = case when attempt_count >= 5 then 'failed' else 'queued' end,
             available_at = pg_catalog.now() +
               (interval '1 minute' * least(60, (2 ^ least(attempt_count, 6))::integer)),
             locked_until = null,
             last_error_code = 'processing_error',
             updated_at = pg_catalog.now()
       where id = v_job.id;
      v_failed := v_failed + 1;
    end;
  end loop;

  return pg_catalog.jsonb_build_object(
    'enqueued', v_enqueued,
    'claimed', v_claimed,
    'delivered', v_delivered,
    'deferred', v_deferred,
    'failed', v_failed,
    'cancelled', v_cancelled
  );
end;
$$;
