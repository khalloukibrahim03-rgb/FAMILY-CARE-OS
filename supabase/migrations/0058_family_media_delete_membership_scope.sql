-- 0058_family_media_delete_membership_scope.sql
-- Keep Storage deletion aligned with the active-family membership boundary.
-- Every family-media branch must require current membership; authorship alone
-- must never preserve object-delete access after a member leaves a family.

drop policy if exists family_media_delete on storage.objects;

create policy family_media_delete
  on storage.objects
  for delete
  using (
    bucket_id = 'family-media'
    and (
      -- Council post media: active members may delete their own media;
      -- active family admins retain the administrative delete capability.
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

-- Fail this migration immediately if the Council branch ever loses the
-- active-membership predicate. This prevents a committed insecure 0058 state.
do $verify_family_media_policy$
declare
  council_policy_qual text;
begin
  select qual
    into council_policy_qual
  from pg_catalog.pg_policies
  where schemaname = 'storage'
    and tablename = 'objects'
    and policyname = 'family_media_delete';

  if council_policy_qual is null
     or (
       pg_catalog.length(pg_catalog.lower(council_policy_qual))
       - pg_catalog.length(
           pg_catalog.replace(
             pg_catalog.lower(council_policy_qual),
             'is_family_member',
             ''
           )
         )
     ) / pg_catalog.length('is_family_member') < 3 then
    raise exception
      'family_media_delete must enforce active family membership in Council, Memory, and Album branches';
  end if;
end
$verify_family_media_policy$;
