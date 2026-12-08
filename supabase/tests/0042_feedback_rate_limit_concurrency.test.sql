-- 0042_feedback_rate_limit_concurrency.test.sql
-- Two independent PostgreSQL sessions contend for the same user's final
-- feedback slot. The first transaction deliberately holds the advisory lock
-- after its INSERT; the second must wait, then observe the committed row and
-- fail the rolling-window limit instead of slipping through.
begin;
select * from no_plan();
set local search_path = public, extensions;

-- dblink provides independent server sessions; a single pgTAP transaction
-- cannot reproduce a cross-session advisory-lock race. Create it only in this
-- test database, inside the test transaction; the final ROLLBACK removes the
-- extension setup as well. This is deliberately not a production migration.
create extension if not exists dblink with schema extensions;

create temporary table feedback_concurrency_fixture (
  user_id uuid primary key,
  first_message text not null,
  second_message text not null
) on commit drop;

-- dblink_connect requires password authentication for non-superusers. Use
-- the server's own TCP address (not loopback, which is trust-authenticated
-- in the local Supabase container) and the Supabase CLI local default password.

insert into feedback_concurrency_fixture
values (
  gen_random_uuid(),
  'concurrency-first-' || gen_random_uuid()::text,
  'concurrency-second-' || gen_random_uuid()::text
);

select is(
  dblink_connect(
    'feedback_rate_first',
    'dbname=' || current_database() || ' user=postgres password=postgres hostaddr=' || host(inet_server_addr()) || ' port=' || inet_server_port()::text || ' connect_timeout=3 application_name=feedback_rate_first'
  ),
  'OK',
  'first independent database session connects'
);

select is(
  dblink_connect(
    'feedback_rate_second',
    'dbname=' || current_database() || ' user=postgres password=postgres hostaddr=' || host(inet_server_addr()) || ' port=' || inet_server_port()::text || ' connect_timeout=3 application_name=feedback_rate_second'
  ),
  'OK',
  'second independent database session connects'
);

-- All setup is committed on the independent session so both concurrent
-- transactions can see the same user and the nine existing submissions.
select dblink_exec(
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

-- Test-only invoker helper: catch the expected trigger exception remotely
-- and return its message as a row, so the dblink result can be asserted
-- without treating the expected rejection as a test-runner SQL failure.
select dblink_exec(
  'feedback_rate_first',
  $ddl$create function public._pgtap_feedback_concurrency_attempt(p_user_id uuid, p_message text)
      returns text
      language plpgsql
      set search_path = pg_catalog, public
      as $body$
      begin
        insert into public.feedback (user_id, message) values (p_user_id, p_message);
        return 'insert_succeeded';
      exception when sqlstate 'P0001' then
        return sqlerrm;
      end;
      $body$;
      grant execute on function public._pgtap_feedback_concurrency_attempt(uuid, text) to authenticated;$ddl$
);

-- Seed the nine rows through the same authenticated trigger path as
-- production. The auth.users fixture itself is created by the postgres role.
select dblink_exec('feedback_rate_first', 'begin');
select dblink_exec('feedback_rate_first', 'set local role authenticated');
select dblink_exec(
  'feedback_rate_first',
  format(
    'set local request.jwt.claim.sub = %L',
    (select user_id::text from feedback_concurrency_fixture)
  )
);
select dblink_exec(
  'feedback_rate_first',
  format(
    'insert into public.feedback (user_id, message) select %L::uuid, %L || n::text from generate_series(1, 9) as n',
    (select user_id::text from feedback_concurrency_fixture),
    'concurrency-seed-'
  )
);
select dblink_exec('feedback_rate_first', 'commit');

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
select dblink_exec('feedback_rate_first', 'begin');
select dblink_exec('feedback_rate_second', 'begin');

select dblink_exec('feedback_rate_first', 'set local role authenticated');
select dblink_exec(
  'feedback_rate_first',
  format(
    'set local request.jwt.claim.sub = %L',
    (select user_id::text from feedback_concurrency_fixture)
  )
);

select dblink_exec('feedback_rate_second', 'set local role authenticated');
select dblink_exec(
  'feedback_rate_second',
  format(
    'set local request.jwt.claim.sub = %L',
    (select user_id::text from feedback_concurrency_fixture)
  )
);

select is(
  dblink_send_query(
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
   from dblink_get_result('feedback_rate_first') as result(message text)),
  1,
  'first insert succeeds and holds the per-user transaction advisory lock'
);

-- Drain the final empty result to return the dblink connection to idle state.
select is(
  (select count(*)::int
   from dblink_get_result('feedback_rate_first') as result(message text)),
  0,
  'first asynchronous command is fully drained while its transaction stays open'
);

select is(
  dblink_send_query(
    'feedback_rate_second',
    format(
      'select public._pgtap_feedback_concurrency_attempt(%L::uuid, %L)',
      (select user_id::text from feedback_concurrency_fixture),
      (select second_message from feedback_concurrency_fixture)
    )
  ),
  1,
  'second insert attempt is dispatched while the first transaction still holds its lock'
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
        and query ilike 'select public._pgtap_feedback_concurrency_attempt%'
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
      and query ilike 'select public._pgtap_feedback_concurrency_attempt%'
  ),
  'second session is waiting on the first transaction lock'
);

-- Releasing the first transaction makes its tenth row visible. The waiting
-- transaction then acquires the same advisory lock and must reject its row.
select dblink_exec('feedback_rate_first', 'commit');

select is(
  (select result
   from dblink_get_result('feedback_rate_second') as result(result text)),
  'feedback_rate_limit_exceeded',
  'second concurrent insert is rejected by the rolling-window rate limit'
);

select is(
  (select count(*)::int
   from dblink_get_result('feedback_rate_second') as result(result text)),
  0,
  'second asynchronous result is fully drained'
);

select dblink_exec('feedback_rate_second', 'rollback');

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

-- The fixture rows were committed by the independent session, so clean
-- them up through that same session (the pgTAP transaction's final ROLLBACK
-- cannot undo commits made by dblink connections).
select dblink_exec(
  'feedback_rate_first',
  format(
    'delete from public.feedback where user_id = %L::uuid',
    (select user_id::text from feedback_concurrency_fixture)
  )
);

select dblink_exec(
  'feedback_rate_first',
  'drop function public._pgtap_feedback_concurrency_attempt(uuid, text)'
);

select dblink_exec(
  'feedback_rate_first',
  format(
    'delete from auth.users where id = %L::uuid',
    (select user_id::text from feedback_concurrency_fixture)
  )
);

select dblink_disconnect('feedback_rate_first');
select dblink_disconnect('feedback_rate_second');

select * from finish();
rollback;
