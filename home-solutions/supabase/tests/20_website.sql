-- Website batch events (migration 20261202000100_website.sql): log_site_events(jsonb) stores a
-- batch through app.log_site_event, keeps its whitelist and PII stripping, caps at 20, and
-- anon can call it but cannot read site_events.
begin;
select plan(9);

select has_function('public', 'log_site_events', array['jsonb'], 'log_site_events(jsonb) exists');
select ok(has_function_privilege('anon', 'public.log_site_events(jsonb)', 'execute'), 'anon may call log_site_events');

delete from public.site_events where session_id = 'b0000000-0000-0000-0000-0000000000e1';

set local role anon;
select is(public.log_site_events('[
  {"name":"page_view","props":{"path":"/","sid":"b0000000-0000-0000-0000-0000000000e1"}},
  {"name":"call_tapped","props":{"branch":"negril","phone":"8765551234","sid":"b0000000-0000-0000-0000-0000000000e1"}},
  {"name":"not_an_event","props":{"sid":"b0000000-0000-0000-0000-0000000000e1"}},
  {"props":{"sid":"b0000000-0000-0000-0000-0000000000e1"}},
  "junk"
]'::jsonb), 2, 'two valid events stored; unknown names and malformed entries skipped');
select is(public.log_site_events('{"name":"page_view"}'::jsonb), 0, 'a non-array is ignored');
select is(public.log_site_events(null), 0, 'null is ignored');
select throws_ok($$select count(*) from public.site_events$$, '42501', null, 'anon still cannot read site_events');
reset role;

select is((select count(*) from public.site_events where session_id = 'b0000000-0000-0000-0000-0000000000e1'), 2::bigint, 'stored with the session id');
select is((select props from public.site_events where session_id = 'b0000000-0000-0000-0000-0000000000e1' and name = 'call_tapped'),
  '{"branch":"negril"}'::jsonb, 'personal-looking props are stripped, branch kept');

set local role anon;
select is(public.log_site_events((select jsonb_agg(jsonb_build_object('name','page_view','props',
  jsonb_build_object('path','/x','sid','b0000000-0000-0000-0000-0000000000e2'))) from generate_series(1, 30))), 20, 'at most 20 events per call');
reset role;

select * from finish();
rollback;
