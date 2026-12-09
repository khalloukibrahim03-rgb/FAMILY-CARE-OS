-- Tighten task mutation rights and enforce tenant consistency for assignments.
-- Completing an assignment now uses complete_family_task_assignment(), so
-- assignees no longer need broad UPDATE access to the parent task row.
drop policy if exists tasks_update on public.care_tasks;
create policy tasks_update on public.care_tasks
  for update
  using (
    created_by = auth.uid()
    or app.is_family_admin(family_id)
  )
  with check (
    created_by = auth.uid()
    or app.is_family_admin(family_id)
  );

create or replace function app.task_assignments_validate()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, app
as $$
begin
  perform app.require_family_member(new.family_id, new.user_id);

  if not exists (
    select 1
    from public.care_tasks task
    where task.id = new.task_id
      and task.family_id = new.family_id
  ) then
    raise exception 'task and assignment must belong to the same family'
      using errcode = '23514';
  end if;

  return new;
end;
$$;
