-- INSERT ... RETURNING must work for active members, while former members
-- must lose access to posts they authored after removal from the family.
begin;
select plan(3);

insert into auth.users (id, email) values
  ('66700000-0000-0000-0000-000000000001', 'membership-owner@example.test'),
  ('66700000-0000-0000-0000-000000000002', 'membership-member@example.test');

select set_config('request.jwt.claims',
  '{"sub":"66700000-0000-0000-0000-000000000001","role":"authenticated"}', true);
set local role authenticated;

select lives_ok(
  $$ select public.create_family('Membership Guard Family', 'UTC') $$,
  'owner creates a family'
);

reset role;
insert into public.family_members (family_id, user_id, role)
select family_id, '66700000-0000-0000-0000-000000000002', 'member'
from public.family_members
where user_id = '66700000-0000-0000-0000-000000000001'
limit 1;

select set_config('request.jwt.claims',
  '{"sub":"66700000-0000-0000-0000-000000000002","role":"authenticated"}', true);
set local role authenticated;

select lives_ok(
  $$ with f as (
       select family_id from public.family_members
       where user_id = '66700000-0000-0000-0000-000000000002' limit 1
     )
     insert into public.family_posts (family_id, author_id, content)
     select family_id, '66700000-0000-0000-0000-000000000002', 'private post'
     from f returning id $$,
  'active member can insert a post and read it through RETURNING'
);

reset role;
delete from public.family_members
where user_id = '66700000-0000-0000-0000-000000000002';

set local role authenticated;
select is(
  (select count(*)::int from public.family_posts),
  0,
  'former member cannot read their own post after membership removal'
);

reset role;
select * from finish();
rollback;
