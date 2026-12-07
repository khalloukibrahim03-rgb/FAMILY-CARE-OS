-- 0019_security_hardening.sql
-- Focused, retry-safe hardening before the broader security suite is merged.
-- This migration is additive and is not applied to hosted Supabase automatically.

-- 1. A care request cannot become claimed without naming the authenticated claimer.
create or replace function app.require_claimant_for_claim()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.status = 'open' and new.status = 'claimed' then
    if old.claimed_by is not null then
      raise exception 'request is already claimed';
    end if;
    if new.claimed_by is null then
      raise exception 'claiming requires claimed_by';
    end if;
    if new.claimed_by <> auth.uid() then
      raise exception 'cannot claim on behalf of another member';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists care_requests_claimant_guard on public.care_requests;
create trigger care_requests_claimant_guard
  before update on public.care_requests
  for each row execute function app.require_claimant_for_claim();

-- 2. The notification primary key is immutable; recipients may only mark read.
create or replace function app.prevent_notification_id_change()
returns trigger
language plpgsql
set search_path = public
as $function$
begin
  if new.id is distinct from old.id then
    raise exception 'id is immutable on notifications' using errcode = '23514';
  end if;
  return new;
end;
$function$;

drop trigger if exists notifications_id_immutable on public.notifications;
create trigger notifications_id_immutable
  before update on public.notifications
  for each row execute function app.prevent_notification_id_change();

-- 3. Move internal feedback notes before dropping the submitter-readable columns.
create table if not exists public.feedback_admin_notes (
  id         uuid primary key default gen_random_uuid(),
  entity     text not null check (entity in ('feature_request', 'bug_report')),
  entity_id  uuid not null,
  note       text not null check (char_length(btrim(note)) between 1 and 4000),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

insert into public.feedback_admin_notes (entity, entity_id, note, created_at)
select 'feature_request', id, btrim(admin_notes), coalesce(updated_at, created_at)
from public.feature_requests
where nullif(btrim(admin_notes), '') is not null
  and not exists (
    select 1 from public.feedback_admin_notes n
    where n.entity = 'feature_request' and n.entity_id = feature_requests.id
  );

insert into public.feedback_admin_notes (entity, entity_id, note, created_at)
select 'bug_report', id, btrim(admin_notes), coalesce(updated_at, created_at)
from public.bug_reports
where nullif(btrim(admin_notes), '') is not null
  and not exists (
    select 1 from public.feedback_admin_notes n
    where n.entity = 'bug_report' and n.entity_id = bug_reports.id
  );

alter table public.feature_requests drop column if exists admin_notes;
alter table public.bug_reports drop column if exists admin_notes;

alter table public.feedback_admin_notes enable row level security;
drop policy if exists feedback_admin_notes_all on public.feedback_admin_notes;
create policy feedback_admin_notes_all on public.feedback_admin_notes
  for all to authenticated
  using (app.is_platform_admin())
  with check (app.is_platform_admin());

revoke all on public.feedback_admin_notes from anon;
grant select, insert, update, delete on public.feedback_admin_notes to authenticated;

-- 4. Account deletion is two-phase. Preparing validates ownership and returns
-- family storage prefixes without deleting database rows. The Edge Function
-- must purge those prefixes successfully before calling finalize.
create or replace function public.prepare_account_deletion(p_user uuid)
returns uuid[]
language plpgsql
security definer
set search_path = public
as $$
declare
  r record;
  v_families uuid[] := '{}';
begin
  for r in
    select family_id
    from public.family_members
    where user_id = p_user and role = 'owner'
    order by family_id
  loop
    if exists (
      select 1 from public.family_members
      where family_id = r.family_id and user_id <> p_user
    ) then
      raise exception 'ownership_transfer_required' using detail = r.family_id::text;
    end if;
    v_families := v_families || r.family_id;
  end loop;
  return v_families;
end;
$$;

create or replace function public.finalize_account_deletion(p_user uuid)
returns uuid[]
language plpgsql
security definer
set search_path = public
as $$
declare
  r record;
  v_families uuid[] := '{}';
begin
  for r in
    select f.id as family_id
    from public.families f
    join public.family_members fm on fm.family_id = f.id
    where fm.user_id = p_user and fm.role = 'owner'
    order by f.id
    for update of f
  loop
    if exists (
      select 1 from public.family_members
      where family_id = r.family_id and user_id <> p_user
    ) then
      raise exception 'ownership_transfer_required' using detail = r.family_id::text;
    end if;
    v_families := v_families || r.family_id;
  end loop;

  delete from public.families where id = any (v_families);
  return v_families;
end;
$$;

revoke execute on function public.prepare_account_deletion(uuid) from public, anon, authenticated;
grant execute on function public.prepare_account_deletion(uuid) to service_role;
revoke execute on function public.finalize_account_deletion(uuid) from public, anon, authenticated;
grant execute on function public.finalize_account_deletion(uuid) to service_role;
