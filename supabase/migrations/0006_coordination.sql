-- 0006_coordination.sql — Family coordination engine: tasks + assignments.

create table public.care_tasks (
  id              uuid primary key default gen_random_uuid(),
  family_id       uuid not null references public.families (id) on delete cascade,
  title           text not null check (char_length(btrim(title)) between 1 and 200),
  notes           text default '' check (char_length(notes) <= 2000),
  priority        text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  status          text not null default 'open' check (status in ('open', 'in_progress', 'done', 'cancelled')),
  due_date        date,
  -- optional recurrence for rotating responsibilities ('daily' | 'weekly' |
  -- 'monthly' | null); rotation assignment logic lives in the app (Phase 4)
  recurrence      text check (recurrence in ('daily', 'weekly', 'monthly')),
  created_by      uuid not null references public.profiles (id) on delete cascade,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index care_tasks_family_idx on public.care_tasks (family_id, status, due_date);

create table public.task_assignments (
  id           uuid primary key default gen_random_uuid(),
  task_id      uuid not null references public.care_tasks (id) on delete cascade,
  family_id    uuid not null references public.families (id) on delete cascade,
  user_id      uuid not null references public.profiles (id) on delete cascade,
  assigned_by  uuid not null references public.profiles (id) on delete cascade,
  status       text not null default 'assigned' check (status in ('assigned', 'accepted', 'completed', 'declined')),
  completed_at timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (task_id, user_id)
);

create index task_assignments_user_idx on public.task_assignments (user_id, status);

alter table public.care_tasks enable row level security;
alter table public.task_assignments enable row level security;

create policy tasks_select on public.care_tasks
  for select using (app.is_family_member(family_id));
create policy tasks_insert on public.care_tasks
  for insert with check (created_by = auth.uid() and app.is_family_member(family_id));
create policy tasks_update on public.care_tasks
  for update using (
    app.is_family_admin(family_id)
    or created_by = auth.uid()
    or exists (select 1 from public.task_assignments ta
               -- qualify care_tasks.id: an unqualified `id` would bind to
               -- ta.id (task_assignments has its own id column) and the
               -- assignee arm would never match
               where ta.task_id = care_tasks.id and ta.user_id = auth.uid())
  );
create policy tasks_delete on public.care_tasks
  for delete using (created_by = auth.uid() or app.is_family_admin(family_id));

create policy assignments_select on public.task_assignments
  for select using (app.is_family_member(family_id));
create policy assignments_insert on public.task_assignments
  for insert with check (assigned_by = auth.uid() and app.is_family_member(family_id));
-- the assignee must belong to the family (RLS sees the caller's membership,
-- not the assignee's — validated server-side below)
create policy assignments_update on public.task_assignments
  for update using (
    user_id = auth.uid()
    or assigned_by = auth.uid()
    or app.is_family_admin(family_id)
  );
create policy assignments_delete on public.task_assignments
  for delete using (assigned_by = auth.uid() or app.is_family_admin(family_id));

create or replace function app.task_assignments_validate()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  perform app.require_family_member(new.family_id, new.user_id);
  return new;
end;
$$;

create trigger task_assignments_validate
  before insert or update on public.task_assignments
  for each row execute function app.task_assignments_validate();

create trigger care_tasks_set_updated_at
  before update on public.care_tasks
  for each row execute function app.set_updated_at();

create trigger task_assignments_set_updated_at
  before update on public.task_assignments
  for each row execute function app.set_updated_at();
