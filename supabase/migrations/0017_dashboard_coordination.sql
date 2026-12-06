-- 0017_dashboard_coordination.sql — Phase 4 coordination engine.
-- The dashboard lets family helpers claim and resolve care requests.
-- 0005 only allowed admins, the requester and the claimer to update a
-- request, so a regular member with the viewRequests permission could SEE
-- "Mom needs a ride" but could never pick it up. Grant update rights to
-- members whose membership permission viewRequests is enabled.

-- Hardened after audit (see 0018 for the field-level guard):
-- * the viewRequests arm uses app.member_has_permission(), which takes the
--   target family explicitly — the old inline subquery bound `family_id`
--   to the inner fm row (always true), so a member's flag from one family
--   leaked into every other family they belong to.
-- * helpers may only pick up UNCLAIMED requests (claimed_by is null): the
--   requester and the current claimer keep their own arms below, and the
--   guard trigger in 0018 stops claim-stealing in with check as well.

drop policy requests_update on public.care_requests;

create policy requests_update on public.care_requests
  for update to authenticated
  using (
    app.is_family_admin(family_id)
    or requested_by = auth.uid()
    or claimed_by = auth.uid()
    or (
      app.is_family_member(family_id)
      and claimed_by is null
      and app.member_has_permission(family_id, 'viewRequests')
    )
  )
  with check (
    app.is_family_admin(family_id)
    or requested_by = auth.uid()
    or claimed_by = auth.uid()
    or (
      app.is_family_member(family_id)
      and claimed_by is null
      and app.member_has_permission(family_id, 'viewRequests')
    )
  );
