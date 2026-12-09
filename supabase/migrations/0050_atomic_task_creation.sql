-- Create a task and all of its assignments as one database transaction.
-- The SECURITY DEFINER boundary is deliberately narrow: callers may only create
-- tasks as themselves, inside a family they belong to, and assign current members.
create or replace function public.create_family_task(
  p_family_id uuid,
  p_created_by uuid,
  p_title text,
  p_notes text default '',
  p_priority text default 'medium',
  p_due_date date default null,
  p_recurrence text default null,
  p_assignee_ids uuid[] default '{}'
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, auth, app
as $$
declare
  v_task_id uuid;
  v_assignee_id uuid;
begin
  if auth.uid() is null or p_created_by is distinct from auth.uid() then
    raise exception 'task creator must match the authenticated user' using errcode = '42501';
  end if;
  if p_family_id is null or not app.is_family_member(p_family_id) then
    raise exception 'family membership required' using errcode = '42501';
  end if;
  if p_title is null or char_length(btrim(p_title)) not between 1 and 200 then
    raise exception 'invalid task title' using errcode = '22023';
  end if;
  if char_length(coalesce(p_notes, '')) > 2000 then
    raise exception 'task notes are too long' using errcode = '22023';
  end if;
  if p_priority not in ('low', 'medium', 'high') then
    raise exception 'invalid task priority' using errcode = '22023';
  end if;
  if p_recurrence is not null and p_recurrence not in ('daily', 'weekly', 'monthly') then
    raise exception 'invalid task recurrence' using errcode = '22023';
  end if;
  if coalesce(cardinality(p_assignee_ids), 0) <> (
    select count(distinct member_id)
    from unnest(coalesce(p_assignee_ids, '{}'::uuid[])) as member_id
  ) then
    raise exception 'duplicate task assignees' using errcode = '22023';
  end if;

  foreach v_assignee_id in array coalesce(p_assignee_ids, '{}'::uuid[])
  loop
    if v_assignee_id is null or not exists (
      select 1 from public.family_members fm
      where fm.family_id = p_family_id and fm.user_id = v_assignee_id
    ) then
      raise exception 'task assignee must be a family member' using errcode = '23514';
    end if;
  end loop;

  insert into public.care_tasks (
    family_id, created_by, title, notes, priority, due_date, recurrence
  ) values (
    p_family_id, auth.uid(), btrim(p_title), coalesce(p_notes, ''),
    p_priority, p_due_date, p_recurrence
  )
  returning id into v_task_id;

  if cardinality(coalesce(p_assignee_ids, '{}'::uuid[])) > 0 then
    insert into public.task_assignments (task_id, family_id, user_id, assigned_by)
    select v_task_id, p_family_id, member_id, auth.uid()
    from unnest(p_assignee_ids) as member_id;
  end if;
  return v_task_id;
end;
$$;

revoke all on function public.create_family_task(uuid, uuid, text, text, text, date, text, uuid[]) from public, anon;
grant execute on function public.create_family_task(uuid, uuid, text, text, text, date, text, uuid[]) to authenticated;
