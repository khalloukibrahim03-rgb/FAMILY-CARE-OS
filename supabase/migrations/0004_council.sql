-- 0004_council.sql — The Family Council (private family social network).

create type public.post_visibility as enum ('family', 'admins');

create table public.family_posts (
  id         uuid primary key default gen_random_uuid(),
  family_id  uuid not null references public.families (id) on delete cascade,
  author_id  uuid not null references public.profiles (id) on delete cascade,
  content    text not null default '' check (char_length(content) <= 4000),
  post_type  text not null default 'post' check (post_type in ('post', 'announcement', 'memory', 'birthday')),
  visibility public.post_visibility not null default 'family',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index family_posts_family_idx on public.family_posts (family_id, created_at desc);

create table public.post_media (
  id               uuid primary key default gen_random_uuid(),
  post_id          uuid not null references public.family_posts (id) on delete cascade,
  family_id        uuid not null references public.families (id) on delete cascade,
  media_type       text not null check (media_type in ('image', 'video', 'audio')),
  storage_path     text not null,  -- family-media/{family_id}/...
  mime_type        text not null,
  width            int,
  height           int,
  duration_seconds int,
  position         int not null default 0,
  created_at       timestamptz not null default now()
);

create index post_media_post_idx on public.post_media (post_id, position);

create table public.post_comments (
  id                 uuid primary key default gen_random_uuid(),
  post_id            uuid not null references public.family_posts (id) on delete cascade,
  family_id          uuid not null references public.families (id) on delete cascade,
  author_id          uuid not null references public.profiles (id) on delete cascade,
  parent_comment_id  uuid references public.post_comments (id) on delete cascade,
  content            text not null check (char_length(btrim(content)) between 1 and 1000),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create index post_comments_post_idx on public.post_comments (post_id, created_at);

create table public.post_reactions (
  post_id    uuid not null references public.family_posts (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  reaction   text not null check (reaction in ('like', 'love', 'celebrate')),
  created_at timestamptz not null default now(),
  primary key (post_id, user_id, reaction)
);

alter table public.family_posts enable row level security;
alter table public.post_media enable row level security;
alter table public.post_comments enable row level security;
alter table public.post_reactions enable row level security;

-- Single decision point for post visibility, reused by child tables.
create or replace function app.can_view_post(p_post uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.family_posts p
    where p.id = p_post
      and (
        (p.visibility = 'family' and app.is_family_member(p.family_id))
        or (p.visibility = 'admins' and app.is_family_admin(p.family_id))
        or p.author_id = auth.uid()
      )
  );
$$;

-- posts
create policy posts_select on public.family_posts
  for select using (app.can_view_post(id));
create policy posts_insert on public.family_posts
  for insert with check (author_id = auth.uid() and app.is_family_member(family_id));
create policy posts_update on public.family_posts
  for update using (author_id = auth.uid() or app.is_family_admin(family_id));
create policy posts_delete on public.family_posts
  for delete using (author_id = auth.uid() or app.is_family_admin(family_id));

-- media: visible exactly when the parent post is visible; upload paths are
-- validated against the storage-layer family folder convention.
create policy post_media_select on public.post_media
  for select using (app.can_view_post(post_id));
create policy post_media_insert on public.post_media
  for insert with check (
    app.can_view_post(post_id)
    and (storage.foldername(storage_path))[1] = family_id::text
  );
create policy post_media_delete on public.post_media
  for delete using (app.can_view_post(post_id));

-- comments (threaded via parent_comment_id)
create policy comments_select on public.post_comments
  for select using (app.can_view_post(post_id));
create policy comments_insert on public.post_comments
  for insert with check (author_id = auth.uid() and app.can_view_post(post_id));
create policy comments_update on public.post_comments
  for update using (author_id = auth.uid() or app.is_family_admin(family_id));
create policy comments_delete on public.post_comments
  for delete using (author_id = auth.uid() or app.is_family_admin(family_id));

-- reactions: members react on visible posts; users manage their own
create policy reactions_select on public.post_reactions
  for select using (app.can_view_post(post_id));
create policy reactions_insert on public.post_reactions
  for insert with check (user_id = auth.uid() and app.can_view_post(post_id));
create policy reactions_delete on public.post_reactions
  for delete using (user_id = auth.uid());

create trigger family_posts_set_updated_at
  before update on public.family_posts
  for each row execute function app.set_updated_at();

create trigger post_comments_set_updated_at
  before update on public.post_comments
  for each row execute function app.set_updated_at();
