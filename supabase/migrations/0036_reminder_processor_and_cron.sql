-- 0036_reminder_processor_and_cron.sql
-- Process reminders entirely inside Postgres. This avoids storing service-role
-- credentials in cron, Vault, or an external scheduler. Delivery is in-app
-- only; no push/email provider is configured in this phase.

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

revoke all on function public.process_due_care_reminders(integer) from public, anon, authenticated;
grant execute on function public.process_due_care_reminders(integer) to service_role;

-- Supabase Cron runs this SQL as postgres, so no API key or service-role
-- secret is stored in a scheduled HTTP request.
create extension if not exists pg_cron with schema pg_catalog;
grant usage on schema cron to postgres;
grant all privileges on all tables in schema cron to postgres;

select cron.unschedule(jobid)
from cron.job
where jobname = 'family-care-reminder-processor';

select cron.schedule(
  'family-care-reminder-processor',
  '*/5 * * * *',
  'select public.process_due_care_reminders(100);'
);
