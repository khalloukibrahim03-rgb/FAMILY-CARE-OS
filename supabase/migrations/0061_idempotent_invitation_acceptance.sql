-- 0061_idempotent_invitation_acceptance.sql
-- Make acceptance safe to retry after an app restart and reject accounts
-- without a verified matching email (IS DISTINCT FROM handles NULL).

create or replace function public.accept_invitation(p_token text)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, auth, extensions, app
as $$
declare
  v_invite public.family_invitations%rowtype;
begin
  if auth.uid() is null then
    raise exception 'authentication required' using errcode = '28000';
  end if;
  if p_token is null or p_token !~ '^[0-9a-fA-F]{64}$' then
    raise exception 'invalid invitation token' using errcode = '22023';
  end if;

  select *
    into v_invite
  from public.family_invitations
  where token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
    and status in ('pending', 'accepted')
  limit 1
  for update;

  if not found then
    raise exception 'invitation not found or no longer valid';
  end if;

  if v_invite.email is distinct from auth.email()::extensions.citext then
    raise exception 'this invitation was sent to another email address';
  end if;

  -- The mobile client may be terminated after the database commit but before
  -- it clears the locally persisted token. A retry by the same member is safe.
  if v_invite.status = 'accepted' then
    if exists (
      select 1
      from public.family_members
      where family_id = v_invite.family_id
        and user_id = auth.uid()
    ) then
      return v_invite.family_id;
    end if;

    raise exception 'invitation already accepted';
  end if;

  if v_invite.expires_at < pg_catalog.now() then
    raise exception 'invitation expired';
  end if;

  if not exists (
    select 1
    from public.family_members
    where family_id = v_invite.family_id
      and user_id = auth.uid()
  ) then
    insert into public.family_members (
      family_id, user_id, role, display_name, invited_by
    )
    values (
      v_invite.family_id,
      auth.uid(),
      v_invite.role,
      coalesce(
        (select full_name from public.profiles where id = auth.uid()),
        ''
      ),
      v_invite.invited_by
    )
    on conflict (family_id, user_id) do nothing;
  end if;

  update public.family_invitations
  set status = 'accepted',
      accepted_at = coalesce(accepted_at, pg_catalog.now())
  where id = v_invite.id;

  return v_invite.family_id;
end;
$$;

revoke all on function public.accept_invitation(text) from public, anon;
grant execute on function public.accept_invitation(text) to authenticated;
