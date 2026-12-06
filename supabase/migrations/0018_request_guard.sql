-- 0018_request_guard.sql — field-level guard for care_requests updates.
-- Row-level security (0005 + 0017) decides WHICH rows a member may touch;
-- it cannot decide WHICH COLUMNS they may change. This trigger completes
-- the picture:
--   * family_id is immutable for everyone — every permission check is
--     anchored on the request's family, so moving a row between families
--     would bypass RLS entirely.
--   * non-admins may only change the coordination fields (status,
--     claimed_by, resolved_at); request content is admin-only.
--   * a claim must take an UNCLAIMED request, by the actor themself, with
--     the viewRequests permission (or by the requester).
--   * status transitions are a one-way ladder: open → claimed → resolved /
--     cancelled; terminal states stay terminal for non-admins.
-- Admins (owner/admin role) keep full control for support and fixes.

create or replace function app.care_requests_guard_update()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  v_uid  uuid := auth.uid();
  v_can_claim boolean;
begin
  -- everyone: the family anchor can never move
  if new.family_id is distinct from old.family_id then
    raise exception 'family_id is immutable on care_requests';
  end if;

  -- admins manage freely (audit trail keeps the history)
  if app.is_family_admin(new.family_id) or app.is_platform_admin() then
    return new;
  end if;

  -- non-admins: content fields are protected
  if new.requested_by  is distinct from old.requested_by
     or new.request_type is distinct from old.request_type
     or new.details      is distinct from old.details
     or new.created_at   is distinct from old.created_at then
    raise exception 'only family admins can change request content';
  end if;

  -- terminal states are immutable for non-admins
  if old.status in ('resolved', 'cancelled') then
    raise exception 'request is already %; only admins can reopen it', old.status;
  end if;

  -- claim rules: only from an unclaimed row, for yourself, with permission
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

  -- status ladder for non-admins
  if new.status <> old.status then
    if old.status = 'open' and new.status = 'claimed' then
      -- claim path; claimed_by rules above already validated it
      null;
    elsif old.status in ('open', 'claimed') and new.status = 'resolved' then
      if old.claimed_by = v_uid or old.requested_by = v_uid then
        new.resolved_at := coalesce(new.resolved_at, now());
      else
        raise exception 'only the claimer or the requester can resolve';
      end if;
    elsif new.status = 'cancelled' then
      if old.requested_by <> v_uid then
        raise exception 'only the requester can cancel a request';
      end if;
    else
      raise exception 'status transition % -> % is not allowed here',
        old.status, new.status;
    end if;
  else
    -- status unchanged: coordination fields must not drift silently
    if new.claimed_by is distinct from old.claimed_by
       or new.resolved_at is distinct from old.resolved_at then
      raise exception 'claimed_by / resolved_at need a status change';
    end if;
  end if;

  return new;
end;
$$;

create trigger care_requests_guard_update
  before update on public.care_requests
  for each row execute function app.care_requests_guard_update();
