begin;
select plan(4);

select ok(
  has_function_privilege('authenticated', 'public.is_platform_admin()', 'EXECUTE'),
  'authenticated users can check their platform-admin status'
);
select ok(
  not has_function_privilege('anon', 'public.is_platform_admin()', 'EXECUTE'),
  'anonymous users cannot call the platform-admin status function'
);
select ok(
  not has_function_privilege('public', 'public.is_platform_admin()', 'EXECUTE'),
  'the function is not executable by PUBLIC'
);
select ok(
  public.is_platform_admin() = false,
  'an unauthenticated SQL test session is not a platform admin'
);

select * from finish();
rollback;
