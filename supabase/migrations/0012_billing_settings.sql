-- 0012_billing_settings.sql — subscription architecture (payments DISABLED).
-- Plans and settings are seeded here; subscriptions/payment_events are written
-- only by server code (webhooks / Edge Functions with the service role).

create table public.subscription_plans (
  plan_code           text primary key check (plan_code in ('free', 'family_plus', 'family_premium')),
  name                text not null,
  price_monthly_cents int not null,
  price_annual_cents  int,
  features            jsonb not null default '[]'::jsonb,
  -- configurable product limits per plan (single source of truth)
  limits              jsonb not null default '{}'::jsonb,
  is_active           boolean not null default true,
  sort_order          int not null default 0
);

create table public.subscriptions (
  id                      uuid primary key default gen_random_uuid(),
  user_id                 uuid not null references public.profiles (id) on delete cascade,
  plan_code               text not null references public.subscription_plans (plan_code),
  status                  text not null default 'active' check (status in ('active', 'trialing', 'past_due', 'canceled', 'expired')),
  platform                text not null default 'none' check (platform in ('web', 'ios', 'android', 'none')),
  provider                text check (provider in ('stripe', 'revenuecat', 'none')),
  external_subscription_id text,
  current_period_start    timestamptz,
  current_period_end      timestamptz,
  cancel_at_period_end    boolean not null default false,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now()
);

-- one active subscription per user
create unique index subscriptions_one_active
  on public.subscriptions (user_id) where status = 'active';
create index subscriptions_user_idx on public.subscriptions (user_id, created_at desc);

create table public.payment_events (
  id           uuid primary key default gen_random_uuid(),
  provider     text not null check (provider in ('stripe', 'revenuecat')),
  event_type   text not null,
  external_id  text unique,  -- provider event id: webhook idempotency
  user_id      uuid references public.profiles (id) on delete set null,
  payload      jsonb not null default '{}'::jsonb,
  processed    boolean not null default false,
  processed_at timestamptz,
  created_at   timestamptz not null default now()
);

create table public.system_settings (
  key         text primary key,
  value       jsonb not null,
  description text not null default '',
  updated_at  timestamptz not null default now(),
  updated_by  uuid references public.profiles (id) on delete set null
);

-- Read-only server configuration for clients (e.g. payments_enabled).
-- The view owner (postgres) bypasses the underlying RLS by design, but the
-- view exposes ONLY the whitelisted rows below.
create view public.app_config as
  select key, value from public.system_settings
  where key in ('payments_enabled');

alter table public.subscription_plans enable row level security;
alter table public.subscriptions enable row level security;
alter table public.payment_events enable row level security;
alter table public.system_settings enable row level security;

create policy plans_select on public.subscription_plans
  for select using (true);

create policy subscriptions_select on public.subscriptions
  for select using (user_id = auth.uid() or app.is_platform_admin());
-- no client insert/update: service role only

create policy payment_events_select on public.payment_events
  for select using (app.is_platform_admin());
-- no client insert: webhooks only

create policy settings_select on public.system_settings
  for select using (app.is_platform_admin());
create policy settings_admin_update on public.system_settings
  for update using (app.is_platform_admin());
-- no client insert

-- seed: the three plans (§15) and the payments flag (stays false until the
-- product owner explicitly authorizes monetization)
insert into public.subscription_plans (plan_code, name, price_monthly_cents, price_annual_cents, features, limits, sort_order) values
  ('free', 'Free', 0, null,
   '["Family Council", "Daily check-ins", "Basic coordination", "Basic appointments", "Basic medications", "Feedback access"]'::jsonb,
   '{"mediaStorageMb": 512, "historyDays": 90, "maxFamilyMembers": 8}'::jsonb, 1),
  ('family_plus', 'Family Plus', 799, 6999,
   '["Expanded media storage", "Advanced coordination", "Advanced reminders", "Extended history", "Organizational tools"]'::jsonb,
   '{"mediaStorageMb": 5120, "historyDays": 730, "maxFamilyMembers": 20}'::jsonb, 2),
  ('family_premium', 'Family Premium', 1299, 10999,
   '["Larger storage", "Advanced automation", "Family analytics", "Extended memory organization", "Priority support"]'::jsonb,
   '{"mediaStorageMb": 20480, "historyDays": -1, "maxFamilyMembers": 50}'::jsonb, 3)
on conflict (plan_code) do nothing;

insert into public.system_settings (key, value, description) values
  ('payments_enabled', 'false'::jsonb, 'Master switch for monetization. Must remain false until the product owner explicitly authorizes payments via the protected admin mechanism.')
on conflict (key) do nothing;

-- every new user gets the free plan automatically (table now exists)
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data ->> 'full_name', ''))
  on conflict (id) do nothing;

  insert into public.subscriptions (user_id, plan_code, status, platform)
  values (new.id, 'free', 'active', 'none')
  on conflict do nothing;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create trigger subscriptions_set_updated_at
  before update on public.subscriptions
  for each row execute function app.set_updated_at();

create trigger system_settings_set_updated_at
  before update on public.system_settings
  for each row execute function app.set_updated_at();
