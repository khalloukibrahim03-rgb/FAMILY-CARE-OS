begin;
select plan(4);

insert into auth.users (
  id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at
) values
  ('a0540000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'appt-owner@example.invalid', '', now(), now(), now()),
  ('a0540000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'appt-creator@example.invalid', '', now(), now(), now()),
  ('a0540000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'appt-driver@example.invalid', '', now(), now(), now());

insert into public.families (id, name)
values ('a0540000-0000-4000-8000-000000000010', 'Appointment guard family');

insert into public.family_members (family_id, user_id, role)
values
 ('a0540000-0000-4000-8000-000000000010', 'a0540000-0000-4000-8000-000000000001', 'owner'),
 ('a0540000-0000-4000-8000-000000000010', 'a0540000-0000-4000-8000-000000000002', 'member'),
 ('a0540000-0000-4000-8000-000000000010', 'a0540000-0000-4000-8000-000000000003', 'member');

insert into public.appointments (
 id, family_id, title, category, appointment_at,
 transport_assigned_to, created_by
) values (
 'a0540000-0000-4000-8000-000000000020',
 'a0540000-0000-4000-8000-000000000010',
 'Doctor visit', 'medical', now() + interval '1 day',
 'a0540000-0000-4000-8000-000000000003',
 'a0540000-0000-4000-8000-000000000002'
);

set local role authenticated;
select set_config('request.jwt.claim.sub', 'a0540000-0000-4000-8000-000000000003', true);

select throws_ok(
 $$update public.appointments set title = 'Changed by driver'
   where id = 'a0540000-0000-4000-8000-000000000020'$$,
 '42501',
 'transport assignees may only update appointment status',
 'transport assignees cannot edit appointment content'
);

select lives_ok(
 $$update public.appointments set status = 'completed'
   where id = 'a0540000-0000-4000-8000-000000000020'$$,
 'transport assignees can complete the appointment'
);

select throws_ok(
 $$update public.appointments set status = 'cancelled'
   where id = 'a0540000-0000-4000-8000-000000000020'$$,
 '23514',
 'appointment status transition is not allowed',
 'a completed appointment cannot be moved back to cancelled by an assignee'
);

reset role;
select is(
 (select title from public.appointments where id = 'a0540000-0000-4000-8000-000000000020'),
 'Doctor visit',
 'the appointment content remains unchanged'
);

select * from finish();
rollback;
