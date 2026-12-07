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
