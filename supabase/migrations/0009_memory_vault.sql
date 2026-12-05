-- 0009_memory_vault.sql — private family memory space.

create table public.family_albums (
  id          uuid primary key default gen_random_uuid(),
  family_id   uuid not null references public.families (id) on delete cascade,
  title       text not null check (char_length(btrim(title)) between 1 and 120),
  description text default '' check (char_length(description) <= 1000),
  cover_path  text,  -- family-media/{family_id}/...
  created_by  uuid not null references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index family_albums_family_idx on public.family_albums (family_id, created_at desc);

create table public.family_memories (
  id          uuid primary key default gen_random_uuid(),
  family_id   uuid not null references public.families (id) on delete cascade,
  album_id    uuid references public.family_albums (id) on delete set null,
  media_type  text not null check (media_type in ('photo', 'video', 'audio', 'note')),
  storage_path text,  -- family-media/{family_id}/... (null for text notes)
  title       text not null check (char_length(btrim(title)) between 1 and 200),
  description text default '' check (char_length(description) <= 2000),
  memory_date date not null default current_date,
  created_by  uuid not null references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index family_memories_family_idx on public.family_memories (family_id, memory_date desc);
create index family_memories_album_idx on public.family_memories (album_id);

alter table public.family_albums enable row level security;
alter table public.family_memories enable row level security;

create policy albums_select on public.family_albums
  for select using (app.is_family_member(family_id));
create policy albums_insert on public.family_albums
  for insert with check (created_by = auth.uid() and app.is_family_member(family_id));
create policy albums_update on public.family_albums
  for update using (created_by = auth.uid() or app.is_family_admin(family_id));
create policy albums_delete on public.family_albums
  for delete using (created_by = auth.uid() or app.is_family_admin(family_id));

create policy memories_select on public.family_memories
  for select using (app.is_family_member(family_id));
create policy memories_insert on public.family_memories
  for insert with check (created_by = auth.uid() and app.is_family_member(family_id));
create policy memories_update on public.family_memories
  for update using (created_by = auth.uid() or app.is_family_admin(family_id));
create policy memories_delete on public.family_memories
  for delete using (created_by = auth.uid() or app.is_family_admin(family_id));

create trigger family_albums_set_updated_at
  before update on public.family_albums
  for each row execute function app.set_updated_at();

create trigger family_memories_set_updated_at
  before update on public.family_memories
  for each row execute function app.set_updated_at();
