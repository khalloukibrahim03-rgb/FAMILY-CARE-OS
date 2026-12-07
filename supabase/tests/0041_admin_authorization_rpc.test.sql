begin;
select plan(3);

select ok(
  has_function_privilege('authenticated', 'public.is_platform_admin()', 'EXECUTE'),
  'authenticated users can check their platform-admin status'
);
select ok(
  not has_function_privilege('anon', 'public.is_platform_admin()', 'EXECUTE'),
  'anonymous users cannot call the platform-admin status function'
);
select ok(
  public.is_platform_admin() = false,
  'an unauthenticated SQL test session is not a platform admin'
);

select * from finish();
rollback;
