-- 0010_notifications.sql — notification history and per-user preferences.
-- Rows are created ONLY by server code (Edge Functions, service role);
-- clients read and mark-as-read their own notifications.

create table public.notifications (
  id           uuid primary key default gen_random_uuid(),
  family_id    uuid references public.families (id) on delete cascade,
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  type         text not null check (type in (
                 'checkin_received', 'checkin_missing', 'checkin_reminder',
                 'care_request', 'task_assigned', 'task_overdue',
                 'medication_reminder', 'medication_refill',
                 'appointment_reminder', 'family_event',
                 'invitation_accepted', 'feedback_status', 'system')),
  title        text not null check (char_length(title) <= 200),
  body         text not null default '' check (char_length(body) <= 1000),
  data         jsonb not null default '{}'::jsonb,
  deep_link    text,
  -- idempotency: server code sets a deterministic key to prevent duplicates
  dedupe_key   text,
  read_at      timestamptz,
  sent_at      timestamptz not null default now()
);

create unique index notifications_dedupe_idx
  on public.notifications (dedupe_key) where dedupe_key is not null;
create index notifications_recipient_idx
  on public.notifications (recipient_id, sent_at desc);

create table public.notification_preferences (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  family_id  uuid not null references public.families (id) on delete cascade,
  prefs      jsonb not null default '{"push": true, "email": false, "quietHoursStart": "22:00", "quietHoursEnd": "08:00", "escalateAfterMinutes": 120}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, family_id)
);

alter table public.notifications enable row level security;
alter table public.notification_preferences enable row level security;

create policy notifications_select on public.notifications
  for select using (recipient_id = auth.uid());
create policy notifications_mark_read on public.notifications
  for update using (recipient_id = auth.uid());
-- no insert/delete policy: service role only

create policy notification_preferences_select on public.notification_preferences
  for select using (user_id = auth.uid());
create policy notification_preferences_upsert on public.notification_preferences
  for insert with check (user_id = auth.uid() and app.is_family_member(family_id));
create policy notification_preferences_update on public.notification_preferences
  for update using (user_id = auth.uid());

create trigger notification_preferences_set_updated_at
  before update on public.notification_preferences
  for each row execute function app.set_updated_at();
