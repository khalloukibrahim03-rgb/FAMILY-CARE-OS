-- 0013_storage.sql — buckets and storage policies.
-- Path conventions:
--   family-media/{family_id}/...      (posts, memories; family-private)
--   avatars/{user_id}/...             (profile pictures; family-visible)
--   feedback-screenshots/{user_id}/... (optional bug screenshots)

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('family-media', 'family-media', false, 104857600,
   array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'video/mp4', 'video/quicktime', 'audio/m4a', 'audio/mpeg', 'audio/wav'])
on conflict (id) do update set file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('avatars', 'avatars', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('feedback-screenshots', 'feedback-screenshots', false, 10485760, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- family-media: every family folder is private to that family
create policy family_media_select on storage.objects
  for select using (
    bucket_id = 'family-media'
    and app.is_family_member(((storage.foldername(name))[1])::uuid)
  );
create policy family_media_insert on storage.objects
  for insert with check (
    bucket_id = 'family-media'
    and app.is_family_member(((storage.foldername(name))[1])::uuid)
  );
create policy family_media_delete on storage.objects
  for delete using (
    bucket_id = 'family-media'
    and app.is_family_member(((storage.foldername(name))[1])::uuid)
  );

-- avatars: owner manages; readable by the owner and their family members
create policy avatars_select on storage.objects
  for select using (
    bucket_id = 'avatars'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or exists (
        select 1
        from public.family_members mine
        join public.family_members theirs on mine.family_id = theirs.family_id
        where mine.user_id = auth.uid()
          and theirs.user_id = ((storage.foldername(name))[1])::uuid
      )
    )
  );
create policy avatars_insert on storage.objects
  for insert with check (
    bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text
  );
create policy avatars_delete on storage.objects
  for delete using (
    bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text
  );

-- feedback screenshots: user-private; platform admins can review
create policy feedback_shots_select on storage.objects
  for select using (
    bucket_id = 'feedback-screenshots'
    and ((storage.foldername(name))[1] = auth.uid()::text or app.is_platform_admin())
  );
create policy feedback_shots_insert on storage.objects
  for insert with check (
    bucket_id = 'feedback-screenshots'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
