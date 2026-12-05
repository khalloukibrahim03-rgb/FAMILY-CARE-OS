-- 0015_server_functions.sql — privileged workflows as server-side functions.
-- Clients call these via supabase.rpc(); all authorization happens here.

-- Create a family: caller becomes its owner.
create or replace function public.create_family(
  p_name text,
  p_timezone text default null
)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  v_family uuid;
begin
  if auth.uid() is null then
    raise exception 'authentication required';
  end if;
  if exists (
    select 1 from public.family_members where user_id = auth.uid()
  ) then
    -- a user may join several families over time, but creating is for a
    -- first family; extend in Phase 2 if multi-family is desired
    raise exception 'you already belong to a family';
  end if;

  insert into public.families (name, timezone)
  values (p_name, coalesce(p_timezone, 'America/New_York'))
  returning id into v_family;

  insert into public.family_members (family_id, user_id, role, display_name)
  values (
    v_family,
    auth.uid(),
    'owner',
    coalesce((select full_name from public.profiles where id = auth.uid()), '')
  );

  return v_family;
end;
$$;

-- Create an invitation; returns the RAW token (to embed in the invite link).
create or replace function public.create_invitation(
  p_family_id uuid,
  p_email citext,
  p_role public.family_member_role default 'member'
)
returns text
language plpgsql security definer set search_path = public
as $$
declare
  v_token text;
begin
  if not app.is_family_admin(p_family_id) then
    raise exception 'family admin required';
  end if;
  if p_role = 'owner' then
    raise exception 'cannot invite an owner';
  end if;

  -- replace any pending invitation for the same email
  update public.family_invitations
  set status = 'revoked'
  where family_id = p_family_id and email = p_email and status = 'pending';

  v_token := encode(gen_random_bytes(32), 'hex');
  insert into public.family_invitations (family_id, invited_by, email, token_hash, role)
  values (
    p_family_id,
    auth.uid(),
    p_email,
    encode(digest(v_token, 'sha256'), 'hex'),
    p_role
  );
  return v_token;
end;
$$;

-- Accept an invitation: must be signed in AS the invited email.
create or replace function public.accept_invitation(p_token text)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  v_invite public.family_invitations%rowtype;
begin
  if auth.uid() is null then
    raise exception 'authentication required';
  end if;

  select * into v_invite
  from public.family_invitations
  where token_hash = encode(digest(p_token, 'sha256'), 'hex')
    and status = 'pending'
  limit 1;

  if not found then
    raise exception 'invitation not found or no longer valid';
  end if;
  if v_invite.expires_at < now() then
    raise exception 'invitation expired';
  end if;
  if v_invite.email <> auth.email() then
    raise exception 'this invitation was sent to another email address';
  end if;

  insert into public.family_members (family_id, user_id, role, display_name, invited_by)
  values (
    v_invite.family_id,
    auth.uid(),
    v_invite.role,
    coalesce((select full_name from public.profiles where id = auth.uid()), ''),
    v_invite.invited_by
  )
  on conflict (family_id, user_id) do update
    set role = excluded.role, joined_at = now();

  update public.family_invitations
  set status = 'accepted', accepted_at = now()
  where id = v_invite.id;

  return v_invite.family_id;
end;
$$;

-- Revoke a pending invitation.
create or replace function public.revoke_invitation(p_invitation_id uuid)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  update public.family_invitations
  set status = 'revoked'
  where id = p_invitation_id
    and status = 'pending'
    and app.is_family_admin(family_id);
  if not found then
    raise exception 'invitation not found, already handled, or not an admin';
  end if;
end;
$$;

grant execute on function public.create_family(text, text) to authenticated;
grant execute on function public.create_invitation(uuid, citext, public.family_member_role) to authenticated;
grant execute on function public.accept_invitation(text) to authenticated;
grant execute on function public.revoke_invitation(uuid) to authenticated;
