-- Require an actual matching email claim when accepting email invitations.
-- SQL's <> comparison yields NULL when auth.email() is NULL, and PL/pgSQL
-- does not treat NULL as TRUE in an IF condition. IS DISTINCT FROM closes it.
-- Preserve the hardened function definition from migration 0038, including
-- its locked search_path, token validation, and extensions.citext reference.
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
    and status = 'pending'
  limit 1
  for update;

  if not found then
    raise exception 'invitation not found or no longer valid';
  end if;
  if v_invite.expires_at < now() then
    raise exception 'invitation expired';
  end if;
  if v_invite.email is distinct from auth.email()::extensions.citext then
    raise exception 'this invitation was sent to another email address';
  end if;

  if not exists (
    select 1 from public.family_members
    where family_id = v_invite.family_id and user_id = auth.uid()
  ) then
    insert into public.family_members (family_id, user_id, role, display_name, invited_by)
    values (
      v_invite.family_id,
      auth.uid(),
      v_invite.role,
      coalesce((select full_name from public.profiles where id = auth.uid()), ''),
      v_invite.invited_by
    )
    on conflict (family_id, user_id) do nothing;
  end if;

  update public.family_invitations
  set status = 'accepted', accepted_at = now()
  where id = v_invite.id;

  return v_invite.family_id;
end;
$$;
