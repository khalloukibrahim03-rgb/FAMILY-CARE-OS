-- 0042_feedback_rate_limit_concurrency.test.sql
-- Two independent PostgreSQL sessions contend for the same user's final
-- feedback slot. The first transaction deliberately holds the advisory lock
-- after its INSERT; the second must wait, then observe the committed row and
-- fail the rolling-window limit instead of slipping through.
begin;
select * from no_plan();

-- dblink provides independent server sessions; a single pgTAP transaction
-- cannot reproduce a cross-session advisory-lock race.
create extension if not exists dblink with schema extensions;

create temporary table feedback_concurrency_fixture (
  user_id uuid primary key,
  first_message text not null,
  second_message text not null
) on commit drop;

insert into feedback_concurrency_fixture
values (
  gen_random_uuid(),
  'concurrency-first-' || gen_random_uuid()::text,
  'concurrency-second-' || gen_random_uuid()::text
);

select is(
  extensions.dblink_connect(
    'feedback_rate_first',
    'dbname=' || current_database() || ' application_name=feedback_rate_first'
  ),
  'OK',
  'first independent database session connects'
);

select is(
  extensions.dblink_connect(
    'feedback_rate_second',
    'dbname=' || current_database() || ' application_name=feedback_rate_second'
  ),
  'OK',
  'second independent database session connects'
);

-- All setup is committed on the independent session so both concurrent
-- transactions can see the same user and the nine existing submissions.
select extensions.dblink_exec(
  'feedback_rate_first',
  format(
    'insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at) values (%L::uuid, %L, %L, %L, %L, now(), now(), now())',
    (select user_id::text from feedback_concurrency_fixture),
    'authenticated',
    'authenticated',
    'feedback-concurrency-' || (select user_id::text from feedback_concurrency_fixture) || '@example.invalid',
    ''
  )
);

select extensions.dblink_exec(
  'feedback_rate_first',
  format(
    'insert into public.feedback (user_id, message) select %L::uuid, %L || n::text from generate_series(1, 9) as n',
    (select user_id::text from feedback_concurrency_fixture),
    'concurrency-seed-'
  )
);

select is(
  (select count(*)::int
   from public.feedback
   where user_id = (select user_id from feedback_concurrency_fixture)),
  9,
  'fixture has nine submissions before the concurrent requests'
);

-- Begin both transactions and establish the same authenticated identity.
-- The first successful insert retains its transaction-scoped advisory lock
-- until explicitly committed below.
select extensions.dblink_exec('feedback_rate_first', 'begin');
select extensions.dblink_exec('feedback_rate_second', 'begin');

select extensions.dblink_exec('feedback_rate_first', 'set local role authenticated');
select extensions.dblink_exec(
  'feedback_rate_first',
  format(
    'set local request.jwt.claim.sub = %L',
    (select user_id::text from feedback_concurrency_fixture)
  )
);

select extensions.dblink_exec('feedback_rate_second', 'set local role authenticated');
select extensions.dblink_exec(
  'feedback_rate_second',
  format(
    'set local request.jwt.claim.sub = %L',
    (select user_id::text from feedback_concurrency_fixture)
  )
);

select is(
  extensions.dblink_send_query(
    'feedback_rate_first',
    format(
      'insert into public.feedback (user_id, message) values (%L::uuid, %L) returning message',
      (select user_id::text from feedback_concurrency_fixture),
      (select first_message from feedback_concurrency_fixture)
    )
  ),
  1,
  'first insert is dispatched asynchronously'
);

select is(
  (select count(*)::int
   from extensions.dblink_get_result('feedback_rate_first') as result(message text)),
  1,
  'first insert succeeds and holds the per-user transaction advisory lock'
);

select is(
  extensions.dblink_send_query(
    'feedback_rate_second',
    format(
      'insert into public.feedback (user_id, message) values (%L::uuid, %L) returning message',
      (select user_id::text from feedback_concurrency_fixture),
      (select second_message from feedback_concurrency_fixture)
    )
  ),
  1,
  'second insert is dispatched while the first transaction still holds its lock'
);

-- Wait until PostgreSQL confirms the second session is blocked on a lock.
-- This makes the test exercise actual contention rather than merely issuing
-- two sequential requests close together.
do $$
declare
  v_waiting boolean := false;
  v_attempt integer;
begin
  for v_attempt in 1..250 loop
    select exists (
      select 1
      from pg_stat_activity
      where application_name = 'feedback_rate_second'
        and wait_event_type = 'Lock'
        and query ilike 'insert into public.feedback%'
    )
    into v_waiting;

    exit when v_waiting;
    perform pg_sleep(0.02);
  end loop;

  if not v_waiting then
    raise exception 'second feedback insert did not reach the expected lock wait';
  end if;
end;
$$;

select ok(
  exists (
    select 1
    from pg_stat_activity
    where application_name = 'feedback_rate_second'
      and wait_event_type = 'Lock'
      and query ilike 'insert into public.feedback%'
  ),
  'second session is waiting on the first transaction lock'
);

-- Releasing the first transaction makes its tenth row visible. The waiting
-- transaction then acquires the same advisory lock and must reject its row.
select extensions.dblink_exec('feedback_rate_first', 'commit');

select is(
  (select count(*)::int
   from extensions.dblink_get_result('feedback_rate_second', false) as result(message text)),
  0,
  'second concurrent insert returns no row because the rate limit rejects it'
);

select like(
  extensions.dblink_error_message('feedback_rate_second'),
  '%feedback_rate_limit_exceeded%',
  'second concurrent insert fails with the expected rolling-window limit error'
);

select extensions.dblink_exec('feedback_rate_second', 'rollback');

select is(
  (select count(*)::int
   from public.feedback
   where user_id = (select user_id from feedback_concurrency_fixture)),
  10,
  'exactly one of the two concurrent submissions is accepted'
);

select is(
  (select count(*)::int
   from public.feedback
   where user_id = (select user_id from feedback_concurrency_fixture)
     and message = (select second_message from feedback_concurrency_fixture)),
  0,
  'the second submission was not persisted'
);

-- Disconnect commits/rollbacks are explicit above. Remove committed fixtures
-- before returning control to the pgTAP transaction.
select extensions.dblink_disconnect('feedback_rate_first');
select extensions.dblink_disconnect('feedback_rate_second');

select extensions.dblink_exec(
  'feedback_rate_first',
  'select 1'
);

-- The first connection has been disconnected; use the test session (which is
-- the migration-test owner) to remove committed rows and the disposable user.
delete from public.feedback
where user_id = (select user_id from feedback_concurrency_fixture);

delete from auth.users
where id = (select user_id from feedback_concurrency_fixture);

select * from finish();
rollback;
