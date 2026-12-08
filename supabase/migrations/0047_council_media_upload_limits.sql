-- 0047_council_media_upload_limits.sql
-- Bind private Family Council Storage objects to their post_media metadata row.
-- The composer must insert metadata before uploading the object.

create or replace function app.validate_post_media_upload_metadata()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
declare
  v_count integer;
begin
  if new.media_type = 'image' and new.mime_type not in (
    'image/jpeg', 'image/png', 'image/webp', 'image/heic'
  ) then
    raise exception using errcode = '23514', message = 'post_media_mime_type_invalid';
  elsif new.media_type = 'video' and new.mime_type not in (
    'video/mp4', 'video/quicktime'
  ) then
    raise exception using errcode = '23514', message = 'post_media_mime_type_invalid';
  elsif new.media_type = 'audio' and new.mime_type not in (
    'audio/m4a', 'audio/webm', 'audio/mpeg', 'audio/wav'
  ) then
    raise exception using errcode = '23514', message = 'post_media_mime_type_invalid';
  end if;

  if new.duration_seconds is not null and (new.duration_seconds < 0 or new.duration_seconds > 120) then
    raise exception using errcode = '23514', message = 'post_media_duration_limit_exceeded';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(new.post_id::text, 0)
  );

  select count(*)::integer into v_count
  from public.post_media pm
  where pm.post_id = new.post_id
    and pm.id <> new.id;

  if v_count >= 6 then
    raise exception using errcode = '23514', message = 'post_media_limit_exceeded';
  end if;

  return new;
end;
$$;

revoke all on function app.validate_post_media_upload_metadata() from public, anon, authenticated;

drop trigger if exists post_media_upload_metadata_guard on public.post_media;
create trigger post_media_upload_metadata_guard
  before insert or update on public.post_media
  for each row execute function app.validate_post_media_upload_metadata();

-- Replace the broad post-folder upload policy with a metadata-bound policy.
drop policy if exists family_media_insert on storage.objects;
create policy family_media_insert
  on storage.objects
  for insert
  with check (
    bucket_id = 'family-media'
    and array_length(storage.foldername(name), 1) = 2
    and exists (
      select 1
      from public.post_media pm
      join public.family_posts p
        on p.id = pm.post_id
       and p.family_id = pm.family_id
      where pm.storage_path = name
        and pm.family_id::text = (storage.foldername(name))[1]
        and pm.post_id::text = (storage.foldername(name))[2]
        and app.is_family_member(p.family_id)
        and (p.author_id = auth.uid() or app.is_family_admin(p.family_id))
        and pm.mime_type = coalesce(metadata->>'mimetype', '')
        and case
          when coalesce(metadata->>'size', '') !~ '^[0-9]+$' then false
          when pm.media_type = 'image' then
            (metadata->>'size')::bigint between 1 and 10485760
          when pm.media_type = 'video' then
            (metadata->>'size')::bigint between 1 and 52428800
          when pm.media_type = 'audio' then
            (metadata->>'size')::bigint between 1 and 15728640
          else false
        end
    )
  );
