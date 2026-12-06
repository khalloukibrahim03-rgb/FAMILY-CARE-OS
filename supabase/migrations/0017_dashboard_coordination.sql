-- 0017_dashboard_coordination.sql — Phase 4 coordination engine.
-- The dashboard lets family helpers claim and resolve care requests.
-- 0005 only allowed admins, the requester and the claimer to update a
-- request, so a regular member with the viewRequests permission could SEE
-- "Mom needs a ride" but could never pick it up. Grant update rights to
-- members whose membership permission viewRequests is enabled.

drop policy requests_update on public.care_requests;

create policy requests_update on public.care_requests
  for update using (
    app.is_family_admin(family_id)
    or requested_by = auth.uid()
    or claimed_by = auth.uid()
    or (
      app.is_family_member(family_id)
      and coalesce(
            (select fm.permissions->>'viewRequests'
             from public.family_members fm
             where fm.family_id = family_id and fm.user_id = auth.uid()),
            'false')::boolean
    )
  );
