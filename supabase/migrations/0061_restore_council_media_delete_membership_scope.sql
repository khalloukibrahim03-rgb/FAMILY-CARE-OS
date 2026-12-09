-- 0061_restore_council_media_delete_membership_scope.sql
-- Migration 0058 tightened memory/album deletion but accidentally dropped the
-- active-membership condition from the Family Council media branch.
-- Restore the 0027 invariant: former members cannot mutate Council Storage.

drop policy if exists family_media_delete on storage.objects;

create policy family_media_delete
  on storage.objects
  for delete
  using (
    bucket_id = 'family-media'
    and (
      exists (
        select 1
        from public.post_media pm
        join public.family_posts p
          on p.id = pm.post_id
         and p.family_id = pm.family_id
        where pm.storage_path = name
          and app.is_family_member(p.family_id)
          and (
            p.author_id = (select auth.uid())
            or app.is_family_admin(p.family_id)
          )
      )
      or exists (
        select 1
        from public.family_memories m
        where m.storage_path = name
          and app.is_family_member(m.family_id)
          and (
            m.created_by = (select auth.uid())
            or app.is_family_admin(m.family_id)
          )
      )
      or exists (
        select 1
        from public.family_albums a
        where a.cover_path = name
          and app.is_family_member(a.family_id)
          and (
            a.created_by = (select auth.uid())
            or app.is_family_admin(a.family_id)
          )
      )
    )
  );
