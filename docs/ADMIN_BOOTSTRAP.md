# Initial platform administrator bootstrap

The admin dashboard is protected by `app.is_platform_admin()` and table-level RLS. New accounts are always created with `profiles.app_role = 'user'`; users cannot promote themselves through the app.

## One-time setup

1. Create the owner's account through the normal sign-up flow and verify the email.
2. Open the correct Supabase project's **SQL Editor** using an owner-level project account.
3. Replace `OWNER_EMAIL@example.com` below with the exact email used for that account.
4. Run the script as one transaction and confirm it reports the expected account.

```sql
begin;

do $$
declare
  target_user_id uuid;
begin
  select id
    into target_user_id
    from auth.users
   where lower(email) = lower('OWNER_EMAIL@example.com');

  if target_user_id is null then
    raise exception 'No Auth user found for the supplied email';
  end if;

  -- The profile guard intentionally blocks ordinary updates to app_role.
  -- This temporary trigger disable is restricted to the trusted SQL Editor
  -- owner session and is automatically rolled back if the transaction fails.
  alter table public.profiles disable trigger profiles_guard_changes;

  update public.profiles
     set app_role = 'admin'
   where id = target_user_id;

  if not found then
    raise exception 'The Auth user exists but their profile was not found';
  end if;

  alter table public.profiles enable trigger profiles_guard_changes;
end
$$;

select id, email, app_role
  from public.profiles
 where lower(email) = lower('OWNER_EMAIL@example.com');

commit;
```

5. Sign out and sign back in to FAMILY CARE OS. The Settings screen should now show **Open admin dashboard**.

## Remove administrator access

Run the same controlled procedure, but set `app_role = 'user'` in the update statement. Never expose this operation through a client-facing endpoint.

## Safety notes

- Do not grant admin to an unverified or shared mailbox.
- Do not add a service-role key to the app or repository.
- Do not change the profile guard or grant users direct update rights to `app_role`.
- The dashboard's hidden link is only a convenience; the RPC and RLS policies enforce authorization.
- Keep payments disabled. This dashboard does not expose payment activation controls.
