-- 0026_family_media_object_authorization.sql
-- Storage authorization must follow the database content permissions. Family
-- membership alone is not sufficient to read or delete every media object.

drop policy if exists family_media_select on storage.objects;
drop policy if exists family_media_insert on storage.objects;
drop policy if exists family_media_delete on storage.objects;

create policy family_media_select on storage.objects
  for select using (
    bucket_id = 'family-media'
    and (
      exists (
        select 1
        from public.post_media pm
        join public.family_posts p on p.id = pm.post_id and p.family_id = pm.family_id
        where pm.storage_path = name
          and app.can_view_post(p.id)
      )
      or exists (
        select 1
        from public.family_memories m
        where m.storage_path = name
          and app.is_family_member(m.family_id)
      )
      or exists (
        select 1
        from public.family_albums a
        where a.cover_path = name
          and app.is_family_member(a.family_id)
      )
    )
  );

-- Current client uploads are post attachments stored at
-- {family_id}/{post_id}/{file}. Only the post author or a family admin may
-- upload into that post's folder. Memory/album uploads need their own
-- explicit policies when those upload flows are introduced.
create policy family_media_insert on storage.objects
  for insert with check (
    bucket_id = 'family-media'
    and exists (
      select 1
      from public.family_posts p
      where p.id::text = (storage.foldername(name))[2]
        and p.family_id::text = (storage.foldername(name))[1]
        and (
          p.author_id = auth.uid()
          or app.is_family_admin(p.family_id)
        )
    )
  );

create policy family_media_delete on storage.objects
  for delete using (
    bucket_id = 'family-media'
    and (
      exists (
        select 1
        from public.family_posts p
        where p.id::text = (storage.foldername(name))[2]
          and p.family_id::text = (storage.foldername(name))[1]
          and (
            p.author_id = auth.uid()
            or app.is_family_admin(p.family_id)
          )
      )
      or exists (
        select 1
        from public.family_memories m
        where m.storage_path = name
          and (
            m.created_by = auth.uid()
            or app.is_family_admin(m.family_id)
          )
      )
      or exists (
        select 1
        from public.family_albums a
        where a.cover_path = name
          and (
            a.created_by = auth.uid()
            or app.is_family_admin(a.family_id)
          )
      )
    )
  );

-- Keep metadata deletion aligned with the same owner/admin rule as Storage.
drop policy if exists post_media_delete on public.post_media;
create policy post_media_delete on public.post_media
  for delete using (
    exists (
      select 1
      from public.family_posts p
      where p.id = post_media.post_id
        and p.family_id = post_media.family_id
        and (
          p.author_id = auth.uid()
          or app.is_family_admin(p.family_id)
        )
    )
  );

drop policy if exists post_media_insert on public.post_media;
create policy post_media_insert on public.post_media
  for insert with check (
    exists (
      select 1
      from public.family_posts p
      where p.id = post_media.post_id
        and p.family_id = post_media.family_id
        and (
          p.author_id = auth.uid()
          or app.is_family_admin(p.family_id)
        )
    )
    and (storage.foldername(storage_path))[1] = family_id::text
  );

-- Keep the object path bound to the same post as its metadata row.
create or replace function app.post_media_validate()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_parent_family uuid;
  v_folders text[];
begin
  select family_id into v_parent_family
  from public.family_posts where id = new.post_id;
  if not found or v_parent_family is distinct from new.family_id then
    raise exception 'post_media family must match its post';
  end if;

  v_folders := storage.foldername(new.storage_path);
  if v_folders[1] is distinct from new.family_id::text then
    raise exception 'post_media storage path must match its family';
  end if;
  if v_folders[2] is distinct from new.post_id::text then
    raise exception 'post_media storage path must match its post';
  end if;
  return new;
end;
$$;

drop trigger if exists post_media_validate on public.post_media;
create trigger post_media_validate
  before insert or update on public.post_media
  for each row execute function app.post_media_validate();
