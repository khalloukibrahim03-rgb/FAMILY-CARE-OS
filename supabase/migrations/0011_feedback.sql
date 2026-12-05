-- 0011_feedback.sql — "YOUR VOICE MATTERS ❤️" (general feedback, feature
-- requests, bug reports, app ratings). Anonymous submission supported:
-- user_id may be NULL, which means the user chose not to attach identity.
-- No family identifiers exist in these tables, by design.

create type public.feedback_status as enum
  ('received', 'under_review', 'planned', 'in_development', 'completed', 'not_planned');

create table public.feedback (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid references public.profiles (id) on delete set null,
  message     text not null check (char_length(btrim(message)) between 10 and 4000),
  wants_reply boolean not null default false,
  reply_email citext,
  created_at  timestamptz not null default now()
);

create table public.feature_requests (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid references public.profiles (id) on delete set null,
  title       text not null check (char_length(btrim(title)) between 5 and 140),
  description text not null check (char_length(btrim(description)) between 20 and 4000),
  category    text not null default 'other' check (category in (
                'family_council', 'parent_home', 'coordination', 'medications',
                'appointments', 'notifications', 'memory', 'calendar', 'other')),
  status      public.feedback_status not null default 'received',
  admin_notes text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.bug_reports (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid references public.profiles (id) on delete set null,
  title           text not null check (char_length(btrim(title)) between 5 and 140),
  description     text not null check (char_length(btrim(description)) between 20 and 4000),
  device_type     text default '' check (char_length(device_type) <= 100),
  os_version      text default '' check (char_length(os_version) <= 100),
  app_version     text default '' check (char_length(app_version) <= 50),
  screenshot_path text,  -- feedback-screenshots/{user_id}/...
  status          text not null default 'received' check (status in ('received', 'under_review', 'fixed', 'wont_fix')),
  admin_notes     text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table public.app_ratings (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references public.profiles (id) on delete cascade,
  rating          int not null check (rating between 1 and 5),
  ease_of_use     int check (ease_of_use between 1 and 5),
  helps_family    boolean,
  favorite_feature text check (char_length(favorite_feature) <= 140),
  would_recommend boolean,
  comment         text check (char_length(comment) <= 2000),
  rating_date     date generated always as ((created_at at time zone 'utc')::date) stored,
  created_at      timestamptz not null default now(),
  unique (user_id, rating_date)
);

create index feature_requests_status_idx on public.feature_requests (status, created_at desc);
create index bug_reports_status_idx on public.bug_reports (status, created_at desc);
create index app_ratings_created_idx on public.app_ratings (created_at desc);

alter table public.feedback enable row level security;
alter table public.feature_requests enable row level security;
alter table public.bug_reports enable row level security;
alter table public.app_ratings enable row level security;

-- users (and anonymous submissions) create; admins read all; submitters read
-- their own (so they can track their feature-request status).
create policy feedback_insert on public.feedback
  for insert with check (user_id is null or user_id = auth.uid());
create policy feedback_read on public.feedback
  for select using (user_id = auth.uid() or app.is_platform_admin());

create policy feature_requests_insert on public.feature_requests
  for insert with check (user_id is null or user_id = auth.uid());
create policy feature_requests_read on public.feature_requests
  for select using (user_id = auth.uid() or app.is_platform_admin());
create policy feature_requests_admin_update on public.feature_requests
  for update using (app.is_platform_admin());
create policy feature_requests_admin_delete on public.feature_requests
  for delete using (app.is_platform_admin());

create policy bug_reports_insert on public.bug_reports
  for insert with check (user_id is null or user_id = auth.uid());
create policy bug_reports_read on public.bug_reports
  for select using (user_id = auth.uid() or app.is_platform_admin());
create policy bug_reports_admin_update on public.bug_reports
  for update using (app.is_platform_admin());
create policy bug_reports_admin_delete on public.bug_reports
  for delete using (app.is_platform_admin());

create policy app_ratings_insert on public.app_ratings
  for insert with check (user_id = auth.uid());
create policy app_ratings_read on public.app_ratings
  for select using (user_id = auth.uid() or app.is_platform_admin());

create trigger feature_requests_set_updated_at
  before update on public.feature_requests
  for each row execute function app.set_updated_at();

create trigger bug_reports_set_updated_at
  before update on public.bug_reports
  for each row execute function app.set_updated_at();
