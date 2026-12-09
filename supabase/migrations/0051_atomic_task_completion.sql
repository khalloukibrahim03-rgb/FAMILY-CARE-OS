-- Serialize task completion so the final assignee can spawn at most one
-- recurring occurrence, even when several members complete concurrently.
create or replace function public.complete_family_task_assignment(
  p_task_id uuid,
  p_assignment_id uuid
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, auth, app
as $$
declare
  v_task public.care_tasks%rowtype;
  v_assignment public.task_assignments%rowtype;
  v_remaining integer;
  v_next_task_id uuid;
  v_base_date date;
  v_next_date date;
  v_next_month date;
  v_days_in_month integer;
  v_member_id uuid;
begin
  if auth.uid() is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;

  -- Lock the parent task first. Every completion for this task serializes here.
  select * into v_task
  from public.care_tasks
  where id = p_task_id
  for update;

  if not found then
    raise exception 'task not found' using errcode = 'P0002';
  end if;
  if not app.is_family_member(v_task.family_id) then
    raise exception 'family membership required' using errcode = '42501';
  end if;
  select * into v_assignment
  from public.task_assignments
  where id = p_assignment_id and task_id = p_task_id
  for update;

  if not found or v_assignment.user_id is distinct from auth.uid() then
    raise exception 'assignment does not belong to the authenticated user'
      using errcode = '42501';
  end if;
  if v_assignment.status = 'declined' then
    raise exception 'declined assignment cannot be completed' using errcode = '22023';
  end if;
  if v_task.status in ('done', 'cancelled') then
    return;
  end if;

  if v_assignment.status <> 'completed' then
    update public.task_assignments
    set status = 'completed', completed_at = now()
    where id = p_assignment_id;
  end if;

  select count(*) into v_remaining
  from public.task_assignments
  where task_id = p_task_id
    and status in ('assigned', 'accepted');

  if v_remaining > 0 then
    return;
  end if;

  update public.care_tasks
  set status = 'done'
  where id = p_task_id and status not in ('done', 'cancelled');

  if not found or v_task.recurrence is null then
    return;
  end if;

  v_base_date := coalesce(v_task.due_date, current_date);
  if v_task.recurrence = 'daily' then
    v_next_date := v_base_date + 1;
  elsif v_task.recurrence = 'weekly' then
    v_next_date := v_base_date + 7;
  else
    v_next_month := (date_trunc('month', v_base_date)::date + interval '1 month')::date;
    v_days_in_month := extract(day from (v_next_month + interval '1 month - 1 day'))::integer;
    v_next_date := v_next_month + (least(extract(day from v_base_date)::integer, v_days_in_month) - 1);
  end if;

  insert into public.care_tasks (
    family_id, title, notes, priority, due_date, recurrence, created_by
  ) values (
    v_task.family_id, v_task.title, coalesce(v_task.notes, ''),
    v_task.priority, v_next_date, v_task.recurrence, auth.uid()
  )
  returning id into v_next_task_id;

  for v_member_id in
    select user_id
    from public.task_assignments
    where task_id = p_task_id and status <> 'declined'
    order by created_at, id
  loop
    insert into public.task_assignments (
      task_id, family_id, user_id, assigned_by, status
    ) values (
      v_next_task_id, v_task.family_id, v_member_id, auth.uid(), 'assigned'
    );
  end loop;
end;
$$;

revoke all on function public.complete_family_task_assignment(uuid, uuid) from public, anon;
grant execute on function public.complete_family_task_assignment(uuid, uuid) to authenticated;
