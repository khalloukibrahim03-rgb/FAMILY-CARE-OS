-- Tighten task mutation rights and enforce tenant consistency for assignments.
-- Completing an assignment now uses complete_family_task_assignment(), so
-- assignees no longer need broad UPDATE access to the parent task row.
drop policy if exists tasks_update on public.care_tasks;
create policy tasks_update on public.care_tasks
  for update
  using (
    app.is_family_member(family_id)
    and (
      created_by = auth.uid()
      or app.is_family_admin(family_id)
    )
  )
  with check (
    app.is_family_member(family_id)
    and (
      created_by = auth.uid()
      or app.is_family_admin(family_id)
    )
  );

create or replace function app.task_assignments_validate()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, app
as $$
begin
  perform app.require_family_member(new.family_id, new.user_id);
  perform app.require_family_member(new.family_id, new.assigned_by);

  if not exists (
    select 1
    from public.care_tasks task
    where task.id = new.task_id
      and task.family_id = new.family_id
  ) then
    raise exception 'task assignment family must match its task'
      using errcode = 'P0001';
  end if;

  return new;
end;
$$;

-- A task's tenant and creator are identity fields, not editable task details.
create or replace function app.care_tasks_guard_identity()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  if new.family_id is distinct from old.family_id
     or new.created_by is distinct from old.created_by then
    raise exception 'task family and creator are immutable'
      using errcode = '23514';
  end if;
  return new;
end;
$$;

drop trigger if exists care_tasks_guard_identity on public.care_tasks;
create trigger care_tasks_guard_identity
  before update on public.care_tasks
  for each row execute function app.care_tasks_guard_identity();
