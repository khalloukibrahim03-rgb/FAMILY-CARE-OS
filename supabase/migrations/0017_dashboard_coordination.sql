-- 0017_dashboard_coordination.sql — Phase 4 coordination engine.
-- The dashboard lets family helpers claim and resolve care requests.
-- 0005 only allowed admins, the requester and the claimer to update a
-- request, so a regular member with the viewRequests permission could SEE
-- "Mom needs a ride" but could never pick it up. Grant update rights to
-- members whose membership permission viewRequests is enabled.

DROP POLICY IF EXISTS "requests_update" ON public.care_requests;

CREATE POLICY "requests_update"
  ON public.care_requests
  FOR UPDATE
  TO authenticated
  USING (
    public.is_family_member(family_id)
    AND (
      -- admins always can
      public.member_has_permission(family_id, 'manageRequests')
      -- the requester may update their own request (cancel / mark done)
      OR requester_id = auth.uid()
      -- the current claimer may progress the request they picked up
      OR claimed_by = auth.uid()
      -- members with viewRequests may claim / resolve (dashboard flow)
      OR (
        claimed_by IS NULL
        AND public.member_has_permission(family_id, 'viewRequests')
      )
    )
  )
  WITH CHECK (
    public.is_family_member(family_id)
    AND (
      public.member_has_permission(family_id, 'manageRequests')
      OR requester_id = auth.uid()
      OR claimed_by = auth.uid()
      OR (
        claimed_by IS NULL
        AND public.member_has_permission(family_id, 'viewRequests')
      )
    )
  );
