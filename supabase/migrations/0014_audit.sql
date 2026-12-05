-- 0014_audit.sql — audit trail for sensitive changes. Written by triggers;
-- readable only by platform admins.

create table public.audit_logs (
  id         bigint generated always as identity primary key,
  actor_id   uuid references public.profiles (id) on delete set null,
  family_id  uuid,
  action     text not null,   -- 'insert' | 'update' | 'delete'
  entity     text not null,   -- table name
  entity_id  uuid,
  details    jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index audit_logs_entity_idx on public.audit_logs (entity, entity_id);
create index audit_logs_family_idx on public.audit_logs (family_id, created_at desc);

alter table public.audit_logs enable row level security;

create policy audit_admin_read on public.audit_logs
  for select using (app.is_platform_admin());
-- no insert policy: triggers (security definer) write

create or replace function app.audit_row()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  v_family uuid;
begin
  v_family := coalesce(
    case tg_table_name
      when 'family_members' then coalesce(new.family_id, old.family_id)
      when 'family_invitations' then coalesce(new.family_id, old.family_id)
      when 'care_tasks' then coalesce(new.family_id, old.family_id)
      when 'task_assignments' then coalesce(new.family_id, old.family_id)
      when 'medications' then coalesce(new.family_id, old.family_id)
      when 'subscriptions' then null
      when 'profiles' then null
      else null
    end,
    null
  );

  insert into public.audit_logs (actor_id, family_id, action, entity, entity_id, details)
  values (
    auth.uid(),
    v_family,
    lower(tg_op),
    tg_table_name,
    case tg_table_name
      when 'family_members' then null
      else coalesce(to_jsonb(new) ->> 'id', to_jsonb(old) ->> 'id')::uuid
    end,
    jsonb_build_object(
      'before', case when tg_op = 'DELETE' then to_jsonb(old) else null end,
      'after',  case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) else null end
    )
  );
  return coalesce(new, old);
end;
$$;

-- sensitive surfaces audited in Phase 1 (extend per phase if needed)
create trigger audit_family_members
  after insert or update or delete on public.family_members
  for each row execute function app.audit_row();

create trigger audit_family_invitations
  after insert or update on public.family_invitations
  for each row execute function app.audit_row();

create trigger audit_medications
  after update or delete on public.medications
  for each row execute function app.audit_row();

create trigger audit_subscriptions
  after update on public.subscriptions
  for each row execute function app.audit_row();
