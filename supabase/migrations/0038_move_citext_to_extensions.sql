-- 0038_move_citext_to_extensions.sql
-- Keep extension objects out of the exposed public schema. The RPC accepts
-- plain text so PostgREST does not need to expose extension-specific types.
alter extension citext set schema extensions;

drop function public.create_invitation(uuid, extensions.citext, public.family_member_role);

create function public.create_invitation(
  p_family_id uuid,
  p_email text,
  p_role public.family_member_role default 'member'
)
returns text
language plpgsql
security definer
set search_path = pg_catalog, public, auth, extensions, app
as $$
declare
  v_token text;
  v_email text := lower(btrim(p_email));
begin
  if auth.uid() is null then
    raise exception 'authentication required' using errcode = '28000';
  end if;
  if p_family_id is null then
    raise exception 'family is required' using errcode = '22023';
  end if;
  if p_email is null
     or length(v_email) not between 5 and 254
     or v_email !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' then
    raise exception 'valid invitation email required' using errcode = '22023';
  end if;
  if p_role is null or p_role = 'owner' then
    raise exception 'cannot invite an owner' using errcode = '22023';
  end if;
  if not app.is_family_admin(p_family_id) then
    raise exception 'family admin required' using errcode = '42501';
  end if;

  if exists (
    select 1
    from public.family_members fm
    join public.profiles p on p.id = fm.user_id
    where fm.family_id = p_family_id
      and p.email = v_email::extensions.citext
  ) then
    raise exception 'user is already a family member';
  end if;

  update public.family_invitations
  set status = 'revoked'
  where family_id = p_family_id
    and email = v_email::extensions.citext
    and status = 'pending';

  v_token := encode(extensions.gen_random_bytes(32), 'hex');
  insert into public.family_invitations (family_id, invited_by, email, token_hash, role)
  values (
    p_family_id,
    auth.uid(),
    v_email::extensions.citext,
    encode(extensions.digest(v_token, 'sha256'), 'hex'),
    p_role
  );
  return v_token;
end;
$$;

revoke all on function public.create_invitation(uuid, text, public.family_member_role) from public, anon;
grant execute on function public.create_invitation(uuid, text, public.family_member_role) to authenticated;

-- Refresh the invitation-acceptance body after relocating citext: PL/pgSQL
-- stores its source text, so explicitly update the qualified type reference.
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
  if v_invite.email <> auth.email()::extensions.citext then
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
