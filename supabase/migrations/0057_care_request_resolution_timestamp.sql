-- 0057_care_request_resolution_timestamp.sql
-- A non-admin requester/claimer may resolve an eligible request, but the
-- resolution timestamp is authoritative server data, not client input.

create or replace function app.care_requests_guard_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_can_claim boolean;
begin
  if new.family_id is distinct from old.family_id then
    raise exception 'family_id is immutable on care_requests';
  end if;

  if app.is_family_admin(new.family_id) or app.is_platform_admin() then
    return new;
  end if;

  if new.requested_by is distinct from old.requested_by
     or new.request_type is distinct from old.request_type
     or new.details is distinct from old.details
     or new.created_at is distinct from old.created_at then
    raise exception 'only family admins can change request content';
  end if;

  if old.status in ('resolved', 'cancelled') then
    raise exception 'request is already %; only admins can reopen it', old.status;
  end if;

  if new.claimed_by is distinct from old.claimed_by then
    if old.claimed_by is not null then
      raise exception 'request is already claimed';
    end if;
    if new.claimed_by is null then
      raise exception 'set status instead of clearing a claim';
    end if;
    if new.claimed_by <> v_uid then
      raise exception 'cannot claim on behalf of another member';
    end if;
    v_can_claim := app.member_has_permission(new.family_id, 'viewRequests');
    if not (v_can_claim or new.requested_by = v_uid) then
      raise exception 'missing viewRequests permission to claim';
    end if;
    if new.status <> 'claimed' then
      raise exception 'claiming must set status to claimed';
    end if;
  end if;

  if new.status <> old.status then
    if old.status = 'open' and new.status = 'claimed' then
      -- Claiming is not resolution; preserve the original resolution value.
      new.resolved_at := old.resolved_at;
    elsif old.status in ('open', 'claimed') and new.status = 'resolved' then
      if old.claimed_by = v_uid or old.requested_by = v_uid then
        -- Always use the database clock; never trust a client timestamp.
        new.resolved_at := pg_catalog.now();
      else
        raise exception 'only the claimer or the requester can resolve';
      end if;
    elsif new.status = 'cancelled' then
      if old.requested_by <> v_uid then
        raise exception 'only the requester can cancel a request';
      end if;
      -- Cancellation must not create a misleading resolution timestamp.
      new.resolved_at := old.resolved_at;
    else
      raise exception 'status transition % -> % is not allowed here',
        old.status, new.status;
    end if;
  else
    if new.claimed_by is distinct from old.claimed_by
       or new.resolved_at is distinct from old.resolved_at then
      raise exception 'claimed_by / resolved_at need a status change';
    end if;
  end if;

  return new;
end;
$$;
