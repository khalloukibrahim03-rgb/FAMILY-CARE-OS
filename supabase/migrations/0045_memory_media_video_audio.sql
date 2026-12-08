-- 0045_memory_media_video_audio.sql
-- Extend the private memory upload boundary to the video and audio types
-- already supported by the family-media bucket and memory table.

update storage.buckets
set allowed_mime_types = array_append(allowed_mime_types, 'audio/webm')
where id = 'family-media'
  and not ('audio/webm' = any(allowed_mime_types));

drop policy if exists family_media_memory_insert on storage.objects;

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
        and (
          (
            m.media_type = 'photo'
            and coalesce(metadata->>'mimetype', '') in (
              'image/jpeg', 'image/png', 'image/webp', 'image/heic'
            )
          )
          or (
            m.media_type = 'video'
            and coalesce(metadata->>'mimetype', '') in (
              'video/mp4', 'video/quicktime'
            )
          )
          or (
            m.media_type = 'audio'
            and coalesce(metadata->>'mimetype', '') in (
              'audio/m4a', 'audio/mp4', 'audio/webm', 'audio/mpeg', 'audio/wav'
            )
          )
        )
        and case
          when coalesce(metadata->>'size', '') !~ '^[0-9]+$' then false
          when m.media_type = 'photo' then (metadata->>'size')::bigint between 1 and 10485760
          when m.media_type = 'video' then (metadata->>'size')::bigint between 1 and 52428800
          when m.media_type = 'audio' then (metadata->>'size')::bigint between 1 and 15728640
          else false
        end
    )
  );
