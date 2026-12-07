-- 0028_invitation_membership_integrity.sql
-- Invitations must never downgrade an existing member's role. Lock the
-- invitation while accepting it and leave an existing membership untouched.

create or replace function public.create_invitation(
  p_family_id uuid,
  p_email citext,
  p_role public.family_member_role default 'member'
)
returns text
language plpgsql
security definer
set search_path = public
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

  if exists (
    select 1
    from public.family_members fm
    join public.profiles p on p.id = fm.user_id
    where fm.family_id = p_family_id
      and p.email = p_email
  ) then
    raise exception 'user is already a family member';
  end if;

  update public.family_invitations
  set status = 'revoked'
  where family_id = p_family_id
    and email = p_email
    and status = 'pending';

  v_token := encode(extensions.gen_random_bytes(32), 'hex');
  insert into public.family_invitations (family_id, invited_by, email, token_hash, role)
  values (
    p_family_id,
    auth.uid(),
    p_email,
    encode(extensions.digest(v_token, 'sha256'), 'hex'),
    p_role
  );
  return v_token;
end;
$$;

create or replace function public.accept_invitation(p_token text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_invite public.family_invitations%rowtype;
begin
  if auth.uid() is null then
    raise exception 'authentication required';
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
  if v_invite.email <> auth.email() then
    raise exception 'this invitation was sent to another email address';
  end if;

  -- If another authorized flow added this person after the invitation was
  -- issued, accept the link without changing their existing role or settings.
  if not exists (
    select 1
    from public.family_members
    where family_id = v_invite.family_id
      and user_id = auth.uid()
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
