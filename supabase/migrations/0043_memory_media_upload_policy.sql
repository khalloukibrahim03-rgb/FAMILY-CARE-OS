-- 0043_memory_media_upload_policy.sql
-- Bind each private Storage object to one photo memory and its creator.
-- Enforce upload constraints at the Storage boundary; client checks alone
-- can be bypassed by calling the Storage API directly.

create policy family_media_memory_insert
  on storage.objects
  for insert
  with check (
    bucket_id = 'family-media'
    and array_length(storage.foldername(name), 1) = 2
    and (storage.foldername(name))[2] = 'memories'
    and coalesce(metadata->>'mimetype', '') in (
      'image/jpeg', 'image/png', 'image/webp', 'image/heic'
    )
    and case
      when coalesce(metadata->>'size', '') ~ '^[0-9]+$'
        then (metadata->>'size')::bigint between 1 and 10485760
      else false
    end
    and exists (
      select 1
      from public.family_memories m
      where m.storage_path = name
        and m.family_id::text = (storage.foldername(name))[1]
        and m.created_by = auth.uid()
        and m.media_type = 'photo'
    )
  );
