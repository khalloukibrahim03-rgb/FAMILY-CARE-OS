-- 0021_tenant_scope_and_notification_guards.sql
-- Prevent a row creator/editor from moving family-owned records across tenant
-- boundaries, and make notification rows immutable except for read state.

create or replace function app.prevent_family_scope_change()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  if new.family_id is distinct from old.family_id then
    raise exception 'family_id is immutable on %', tg_table_name
      using errcode = '23514';
  end if;
  return new;
end;
$$;

-- Every mutable family-scoped row keeps its original family anchor.
do $$
declare
  t text;
begin
  foreach t in array array[
    'family_posts',
    'post_media',
    'post_comments',
    'care_tasks',
    'task_assignments',
    'medications',
    'medication_schedules',
    'medication_logs',
    'appointments',
    'family_events',
    'family_albums',
    'family_memories',
    'notification_preferences'
  ]
  loop
    execute format('drop trigger if exists %I on public.%I', t || '_family_scope_immutable', t);
    execute format(
      'create trigger %I before update on public.%I for each row execute function app.prevent_family_scope_change()',
      t || '_family_scope_immutable', t
    );
  end loop;
end;
$$;

-- Notification recipients may only mark their own notification as read.
-- All content, routing, recipient, family and identity fields are server-owned.
create or replace function app.guard_notification_read_only()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  if (to_jsonb(new) - 'read_at') is distinct from (to_jsonb(old) - 'read_at') then
    raise exception 'notifications are read-only except read_at'
      using errcode = '23514';
  end if;

  new.read_at := coalesce(old.read_at, pg_catalog.now());
  return new;
end;
$$;

drop trigger if exists notifications_fields_immutable on public.notifications;
create trigger notifications_fields_immutable
  before update on public.notifications
  for each row execute function app.guard_notification_read_only();

-- Keep child records attached to a parent in the same family.
create or replace function app.post_media_validate()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_parent_family uuid;
begin
  select family_id into v_parent_family
  from public.family_posts where id = new.post_id;
  if not found or v_parent_family is distinct from new.family_id then
    raise exception 'post_media family must match its post';
  end if;
  if (storage.foldername(new.storage_path))[1] is distinct from new.family_id::text then
    raise exception 'post_media storage path must match its family';
  end if;
  return new;
end;
$$;

drop trigger if exists post_media_validate on public.post_media;
create trigger post_media_validate
  before insert or update on public.post_media
  for each row execute function app.post_media_validate();

create or replace function app.post_comments_validate()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_parent_family uuid;
begin
  select family_id into v_parent_family
  from public.family_posts where id = new.post_id;
  if not found or v_parent_family is distinct from new.family_id then
    raise exception 'post_comments family must match its post';
  end if;
  return new;
end;
$$;

drop trigger if exists post_comments_validate on public.post_comments;
create trigger post_comments_validate
  before insert or update on public.post_comments
  for each row execute function app.post_comments_validate();

create or replace function app.task_assignments_validate()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_task_family uuid;
begin
  select family_id into v_task_family
  from public.care_tasks where id = new.task_id;
  if not found or v_task_family is distinct from new.family_id then
    raise exception 'task assignment family must match its task';
  end if;
  perform app.require_family_member(new.family_id, new.user_id);
  perform app.require_family_member(new.family_id, new.assigned_by);
  return new;
end;
$$;

create or replace function app.medication_schedules_validate()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_medication_family uuid;
begin
  select family_id into v_medication_family
  from public.medications where id = new.medication_id;
  if not found or v_medication_family is distinct from new.family_id then
    raise exception 'medication schedule family must match its medication';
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
set search_path = public
as $$
declare
  v_medication_family uuid;
  v_schedule_medication uuid;
  v_schedule_family uuid;
begin
  select family_id into v_medication_family
  from public.medications where id = new.medication_id;
  if not found or v_medication_family is distinct from new.family_id then
    raise exception 'medication log family must match its medication';
  end if;

  if new.schedule_id is not null then
    select medication_id, family_id
      into v_schedule_medication, v_schedule_family
    from public.medication_schedules where id = new.schedule_id;
    if not found
       or v_schedule_medication is distinct from new.medication_id
       or v_schedule_family is distinct from new.family_id then
      raise exception 'medication log schedule must match its medication and family';
    end if;
  end if;

  perform app.require_family_member(new.family_id, new.logged_by);
  return new;
end;
$$;

drop trigger if exists medication_logs_validate on public.medication_logs;
create trigger medication_logs_validate
  before insert or update on public.medication_logs
  for each row execute function app.medication_logs_validate();

create or replace function app.family_memories_validate()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_album_family uuid;
begin
  if new.album_id is not null then
    select family_id into v_album_family
    from public.family_albums where id = new.album_id;
    if not found or v_album_family is distinct from new.family_id then
      raise exception 'memory album must belong to the same family';
    end if;
  end if;

  if new.storage_path is not null
     and (storage.foldername(new.storage_path))[1] is distinct from new.family_id::text then
    raise exception 'memory storage path must match its family';
  end if;
  return new;
end;
$$;

drop trigger if exists family_memories_validate on public.family_memories;
create trigger family_memories_validate
  before insert or update on public.family_memories
  for each row execute function app.family_memories_validate();
