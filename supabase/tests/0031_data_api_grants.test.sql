begin;
select plan(14);

select ok(has_table_privilege('authenticated', 'public.profiles', 'SELECT'), 'authenticated can read own profile through RLS');
select ok(has_table_privilege('authenticated', 'public.profiles', 'UPDATE'), 'authenticated can update own profile through RLS');
select ok(not has_table_privilege('authenticated', 'public.profiles', 'DELETE'), 'authenticated cannot directly delete profiles');
select ok(not has_table_privilege('anon', 'public.profiles', 'SELECT'), 'anon cannot read profiles');
select ok(not has_table_privilege('public', 'public.profiles', 'SELECT'), 'PUBLIC cannot read profiles');
select ok(has_table_privilege('authenticated', 'public.medications', 'SELECT,INSERT,UPDATE,DELETE'), 'authenticated has medication CRUD subject to RLS');
select ok(not has_table_privilege('anon', 'public.medications', 'SELECT'), 'anon cannot read medications');
select ok(not has_table_privilege('public', 'public.medications', 'SELECT'), 'PUBLIC cannot read medications');
select ok(has_table_privilege('anon', 'public.feedback', 'INSERT'), 'anon can submit feedback');
select ok(not has_table_privilege('anon', 'public.feedback', 'SELECT'), 'anon cannot read feedback');
select ok(has_table_privilege('anon', 'public.app_config', 'SELECT'), 'anon can read the whitelisted public app config');
select ok(has_table_privilege('authenticated', 'public.app_config', 'SELECT'), 'authenticated can read app config');
select ok(has_function_privilege('authenticated', 'public.create_family(text,text)', 'EXECUTE'), 'authenticated can call create_family');
select ok(not has_function_privilege('anon', 'public.create_family(text,text)', 'EXECUTE'), 'anon cannot call create_family');

select * from finish();
rollback;
