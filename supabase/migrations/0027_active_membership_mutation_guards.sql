-- 0027_active_membership_mutation_guards.sql
-- Removing a user from a family must revoke both read access and the ability
-- to mutate records they authored or were previously assigned. Creator/author
-- checks are always nested inside current family membership.

create or replace function app.can_view_post(p_post uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.family_posts p
    where p.id = p_post
      and app.is_family_member(p.family_id)
      and (
        p.visibility = 'family'
        or app.is_family_admin(p.family_id)
        or p.author_id = auth.uid()
      )
  );
$$;

-- Family Council
drop policy if exists posts_update on public.family_posts;
create policy posts_update on public.family_posts
  for update using (
    app.is_family_member(family_id)
    and (author_id = auth.uid() or app.is_family_admin(family_id))
  );

drop policy if exists posts_delete on public.family_posts;
create policy posts_delete on public.family_posts
  for delete using (
    app.is_family_member(family_id)
    and (author_id = auth.uid() or app.is_family_admin(family_id))
  );

drop policy if exists comments_update on public.post_comments;
create policy comments_update on public.post_comments
  for update using (
    app.is_family_member(family_id)
    and (author_id = auth.uid() or app.is_family_admin(family_id))
  );

drop policy if exists comments_delete on public.post_comments;
create policy comments_delete on public.post_comments
  for delete using (
    app.is_family_member(family_id)
    and (author_id = auth.uid() or app.is_family_admin(family_id))
  );

drop policy if exists reactions_delete on public.post_reactions;
create policy reactions_delete on public.post_reactions
  for delete using (
    user_id = auth.uid()
    and exists (
      select 1 from public.family_posts p
      where p.id = post_reactions.post_id
        and app.is_family_member(p.family_id)
    )
  );

drop policy if exists post_media_insert on public.post_media;
create policy post_media_insert on public.post_media
  for insert with check (
    app.is_family_member(family_id)
    and exists (
      select 1
      from public.family_posts p
      where p.id = post_media.post_id
        and p.family_id = post_media.family_id
        and (p.author_id = auth.uid() or app.is_family_admin(p.family_id))
    )
    and (storage.foldername(storage_path))[1] = family_id::text
    and (storage.foldername(storage_path))[2] = post_id::text
  );

drop policy if exists post_media_delete on public.post_media;
create policy post_media_delete on public.post_media
  for delete using (
    app.is_family_member(family_id)
    and exists (
      select 1
      from public.family_posts p
      where p.id = post_media.post_id
        and p.family_id = post_media.family_id
        and (p.author_id = auth.uid() or app.is_family_admin(p.family_id))
    )
  );

-- Parent Home / care requests
drop policy if exists requests_update on public.care_requests;
create policy requests_update on public.care_requests
  for update to authenticated
  using (
    app.is_family_member(family_id)
    and (
      app.is_family_admin(family_id)
      or requested_by = auth.uid()
      or claimed_by = auth.uid()
      or (
        claimed_by is null
        and app.member_has_permission(family_id, 'viewRequests')
      )
    )
  )
  with check (
    app.is_family_member(family_id)
    and (
      app.is_family_admin(family_id)
      or requested_by = auth.uid()
      or claimed_by = auth.uid()
      or (
        claimed_by is null
        and app.member_has_permission(family_id, 'viewRequests')
      )
    )
  );

drop policy if exists requests_delete on public.care_requests;
create policy requests_delete on public.care_requests
  for delete using (
    app.is_family_member(family_id)
    and (requested_by = auth.uid() or app.is_family_admin(family_id))
  );

-- Coordination
drop policy if exists tasks_update on public.care_tasks;
create policy tasks_update on public.care_tasks
  for update using (
    app.is_family_member(family_id)
    and (
      app.is_family_admin(family_id)
      or created_by = auth.uid()
      or exists (
        select 1 from public.task_assignments ta
        where ta.task_id = care_tasks.id
          and ta.user_id = auth.uid()
      )
    )
  );

drop policy if exists tasks_delete on public.care_tasks;
create policy tasks_delete on public.care_tasks
  for delete using (
    app.is_family_member(family_id)
    and (created_by = auth.uid() or app.is_family_admin(family_id))
  );

drop policy if exists assignments_update on public.task_assignments;
create policy assignments_update on public.task_assignments
  for update using (
    app.is_family_member(family_id)
    and (
      user_id = auth.uid()
      or assigned_by = auth.uid()
      or app.is_family_admin(family_id)
    )
  );

drop policy if exists assignments_delete on public.task_assignments;
create policy assignments_delete on public.task_assignments
  for delete using (
    app.is_family_member(family_id)
    and (assigned_by = auth.uid() or app.is_family_admin(family_id))
  );

-- Medications
drop policy if exists medications_update on public.medications;
create policy medications_update on public.medications
  for update using (
    app.is_family_member(family_id)
    and (
      app.is_family_admin(family_id)
      or responsible_member_id = auth.uid()
      or created_by = auth.uid()
      or app.member_has_permission(family_id, 'manageMedications')
    )
  );

drop policy if exists medications_delete on public.medications;
create policy medications_delete on public.medications
  for delete using (
    app.is_family_member(family_id)
    and (app.is_family_admin(family_id) or created_by = auth.uid())
  );

drop policy if exists schedules_update on public.medication_schedules;
create policy schedules_update on public.medication_schedules
  for update using (
    app.is_family_member(family_id)
    and (
      app.is_family_admin(family_id)
      or exists (
        select 1 from public.medications m
        where m.id = medication_id
          and (m.responsible_member_id = auth.uid() or m.created_by = auth.uid())
      )
    )
  );

drop policy if exists schedules_delete on public.medication_schedules;
create policy schedules_delete on public.medication_schedules
  for delete using (
    app.is_family_member(family_id)
    and (
      app.is_family_admin(family_id)
      or exists (
        select 1 from public.medications m
        where m.id = medication_id
          and (m.responsible_member_id = auth.uid() or m.created_by = auth.uid())
      )
    )
  );

drop policy if exists logs_update on public.medication_logs;
create policy logs_update on public.medication_logs
  for update using (
    app.is_family_member(family_id)
    and logged_by = auth.uid()
    and logged_at > now() - interval '24 hours'
  );

drop policy if exists logs_delete on public.medication_logs;
create policy logs_delete on public.medication_logs
  for delete using (
    app.is_family_member(family_id)
    and logged_by = auth.uid()
    and logged_at > now() - interval '24 hours'
  );

-- Appointments and calendar
drop policy if exists appointments_update on public.appointments;
create policy appointments_update on public.appointments
  for update using (
    app.is_family_member(family_id)
    and (
      app.is_family_admin(family_id)
      or created_by = auth.uid()
      or transport_assigned_to = auth.uid()
      or app.member_has_permission(family_id, 'manageAppointments')
    )
  );

drop policy if exists appointments_delete on public.appointments;
create policy appointments_delete on public.appointments
  for delete using (
    app.is_family_member(family_id)
    and (created_by = auth.uid() or app.is_family_admin(family_id))
  );

drop policy if exists events_update on public.family_events;
create policy events_update on public.family_events
  for update using (
    app.is_family_member(family_id)
    and (created_by = auth.uid() or app.is_family_admin(family_id))
  );

drop policy if exists events_delete on public.family_events;
create policy events_delete on public.family_events
  for delete using (
    app.is_family_member(family_id)
    and (created_by = auth.uid() or app.is_family_admin(family_id))
  );

-- Memory vault
drop policy if exists albums_update on public.family_albums;
create policy albums_update on public.family_albums
  for update using (
    app.is_family_member(family_id)
    and (created_by = auth.uid() or app.is_family_admin(family_id))
  );

drop policy if exists albums_delete on public.family_albums;
create policy albums_delete on public.family_albums
  for delete using (
    app.is_family_member(family_id)
    and (created_by = auth.uid() or app.is_family_admin(family_id))
  );

drop policy if exists memories_update on public.family_memories;
create policy memories_update on public.family_memories
  for update using (
    app.is_family_member(family_id)
    and (created_by = auth.uid() or app.is_family_admin(family_id))
  );

drop policy if exists memories_delete on public.family_memories;
create policy memories_delete on public.family_memories
  for delete using (
    app.is_family_member(family_id)
    and (created_by = auth.uid() or app.is_family_admin(family_id))
  );


-- Storage mutations are revoked as soon as family membership ends as well.
drop policy if exists family_media_insert on storage.objects;
create policy family_media_insert on storage.objects
  for insert with check (
    bucket_id = 'family-media'
    and exists (
      select 1
      from public.family_posts p
      where p.id::text = (storage.foldername(name))[2]
        and p.family_id::text = (storage.foldername(name))[1]
        and app.is_family_member(p.family_id)
        and (p.author_id = auth.uid() or app.is_family_admin(p.family_id))
    )
  );

drop policy if exists family_media_delete on storage.objects;
create policy family_media_delete on storage.objects
  for delete using (
    bucket_id = 'family-media'
    and (
      exists (
        select 1
        from public.family_posts p
        where p.id::text = (storage.foldername(name))[2]
          and p.family_id::text = (storage.foldername(name))[1]
          and app.is_family_member(p.family_id)
          and (p.author_id = auth.uid() or app.is_family_admin(p.family_id))
      )
      or exists (
        select 1
        from public.family_memories m
        where m.storage_path = name
          and app.is_family_member(m.family_id)
          and (m.created_by = auth.uid() or app.is_family_admin(m.family_id))
      )
      or exists (
        select 1
        from public.family_albums a
        where a.cover_path = name
          and app.is_family_member(a.family_id)
          and (a.created_by = auth.uid() or app.is_family_admin(a.family_id))
      )
    )
  );
