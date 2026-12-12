-- 0067_post_membership_and_recurrence_guards.sql
-- Keep former family members outside post visibility and recurring task assignment.
-- This also preserves INSERT ... RETURNING for active post authors because
-- app.can_view_post() already allows an active member to view their own post.

drop policy if exists posts_select on public.family_posts;
create policy posts_select
on public.family_posts
for select
using (app.can_view_post(id));

create or replace function public.complete_family_task_assignment(
  p_task_id uuid,
  p_assignment_id uuid
)
returns void
language plpgsql
security definer
set search_path to pg_catalog, public, auth, app
as $function$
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

  -- Ignore assignments belonging to members who have left the family or
  -- whose account deletion has started. Otherwise one stale assignment can
  -- keep a recurring task open forever.
  select count(*) into v_remaining
  from public.task_assignments ta
  where ta.task_id = p_task_id
    and ta.status in ('assigned', 'accepted')
    and exists (
      select 1
      from public.family_members fm
      join public.profiles p on p.id = fm.user_id
      where fm.family_id = v_task.family_id
        and fm.user_id = ta.user_id
        and not p.deletion_pending
    );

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

  -- Recreate assignments only for members who are still active in this family.
  for v_member_id in
    select ta.user_id
    from public.task_assignments ta
    join public.family_members fm
      on fm.family_id = ta.family_id
     and fm.user_id = ta.user_id
    join public.profiles p on p.id = fm.user_id
    where ta.task_id = p_task_id
      and ta.status <> 'declined'
      and ta.family_id = v_task.family_id
      and not p.deletion_pending
    order by ta.created_at, ta.id
  loop
    insert into public.task_assignments (
      task_id, family_id, user_id, assigned_by, status
    ) values (
      v_next_task_id, v_task.family_id, v_member_id, auth.uid(), 'assigned'
    );
  end loop;
end;
$function$;
