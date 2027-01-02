-- Test 55: reads that count themselves are not counted as changes (Saturday 2 January 2027).
-- Opening many screens quickly must never hit the change limit (120 a minute); changes still do.
begin;
\ir _fixture.sql
select * from no_plan();

:postgres
select ok((select bool_and(p.prosrc like '%private.count_read()%') from pg_proc p
            where p.pronamespace = 'public'::regnamespace and p.proname = 'family_day'),
  'reads › family_day counts its own reads');
select ok((select bool_and(p.prosrc like '%private.count_read()%') from pg_proc p
            where p.pronamespace = 'public'::regnamespace and p.proname = 'home_family'),
  'reads › home_family counts its own reads');
select is((select max_hits from private.rate_limit_rules where fn = 'reads'), 600, 'reads › their own limit is still 600 a minute');

:login('parent_a2');
do $$ begin perform set_config('request.path', '/rpc/family_day', true); end $$;
do $$ begin perform api_guard.pre_request() from generate_series(1, 150); end $$;
select lives_ok($$select api_guard.pre_request()$$, 'reads › the 151st screen read in a minute is not refused by the change limit');
do $$ begin perform set_config('request.path', '/rpc/home_family', true); end $$;
select lives_ok($$select api_guard.pre_request()$$, 'reads › Home still opens');
:postgres
select is((select coalesce(sum(hits), 0)::int from public.rate_limit_counters
            where bucket = 'api_writes' and subject = tests.uid('parent_a2')::text), 0,
  'reads › no change was counted for those reads');

:login('parent_a2');
do $$ begin perform set_config('request.path', '/rpc/send_message', true); end $$;
do $$ begin perform api_guard.pre_request() from generate_series(1, 120); end $$;
select throws_ok($$select api_guard.pre_request()$$, 'PT429', 'rate_limited', 'changes › the 121st change in a minute is still refused');
do $$ begin perform set_config('request.path', '/rpc/no_such_function', true); end $$;
select throws_ok($$select api_guard.pre_request()$$, 'PT429', 'rate_limited', 'changes › an unknown function counts as a change');
do $$ begin perform set_config('request.path', '/rest/v1/messages', true); end $$;
select throws_ok($$select api_guard.pre_request()$$, 'PT429', 'rate_limited', 'changes › a table write counts as a change');

select * from finish();
rollback;
