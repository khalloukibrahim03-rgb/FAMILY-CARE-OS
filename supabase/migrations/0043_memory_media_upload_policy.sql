-- 0043_memory_media_upload_policy.sql
-- Memory media is uploaded only after its private metadata row exists. This
-- binds each Storage object to one family memory and its creator.

create policy family_media_memory_insert
  on storage.objects
  for insert
  with check (
    bucket_id = 'family-media'
    and array_length(storage.foldername(name), 1) = 2
    and (storage.foldername(name))[2] = 'memories'
    and exists (
      select 1
      from public.family_memories m
      where m.storage_path = name
        and m.family_id::text = (storage.foldername(name))[1]
        and m.created_by = auth.uid()
        and m.media_type in ('photo', 'video', 'audio')
    )
  );
