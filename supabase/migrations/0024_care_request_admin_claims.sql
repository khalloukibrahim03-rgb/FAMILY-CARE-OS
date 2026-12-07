-- 0024_care_request_admin_claims.sql
-- Keep the claimant invariant without overriding the family-admin workflow.
-- Family admins may assign a request to another member, but the assignee must
-- still belong to that request's family. Non-admin helpers may claim only
-- for themselves.

create or replace function app.require_claimant_for_claim()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.status = 'open' and new.status = 'claimed' then
    if old.claimed_by is not null then
      raise exception 'request is already claimed';
    end if;
    if new.claimed_by is null then
      raise exception 'claiming requires claimed_by';
    end if;

    -- Admins retain their documented ability to coordinate/assign work.
    -- The assignee must nevertheless be a member of the same family.
    perform app.require_family_member(new.family_id, new.claimed_by);

    if not (app.is_family_admin(new.family_id) or app.is_platform_admin()) then
      if auth.uid() is null or new.claimed_by is distinct from auth.uid() then
        raise exception 'cannot claim on behalf of another member';
      end if;
    end if;
  end if;
  return new;
end;
$$;
