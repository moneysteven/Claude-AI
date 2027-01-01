-- Test 49: Helm AI, Part 6, cost control (owner's all-in-one prompt, Stage 3; Friday 1 January 2027).
-- The shared cache (no direct access; cleared when the school's documents change), traces (per school,
-- admins only, no user id), and the monthly spend cap with alerts at 80% and 100%.
begin;
\ir _fixture.sql
select * from no_plan();

:postgres
update public.schools set is_demo = true where id in (tests.uid('school_a'), tests.uid('school_b'));

select is(has_table_privilege('authenticated', 'public.helm_cache', 'select'), false, 'cost › nobody reads the cache table directly');
select is(has_table_privilege('authenticated', 'public.helm_cache', 'insert'), false, 'cost: nor writes it');
select is(has_table_privilege('authenticated', 'public.helm_traces', 'insert'), false, 'cost › nobody writes traces directly');
select hasnt_column('public', 'helm_traces', 'user_id', 'cost › traces keep no user id');

-- Cache: members put and get through the functions; keys are per school and role.
:login('parent_a1');
select lives_ok($$ select public.helm_cache_put(tests.uid('school_a'), 'parent', repeat('a', 64), '{"answer":"Wednesday 6 January 2027."}', repeat('b', 64)) $$, 'cost › a member saves an answer');
select is((public.helm_cache_get(tests.uid('school_a'), 'parent', repeat('a', 64))) -> 'answer' ->> 'answer', 'Wednesday 6 January 2027.', 'cost: and it is found again');
select is(public.helm_cache_get(tests.uid('school_a'), 'parent', repeat('c', 64)), null, 'cost: another key finds nothing');
select throws_ok($$ select public.helm_cache_get(tests.uid('school_b'), 'parent', repeat('a', 64)) $$, 'PT403', 'not_allowed', 'cost › not another school''s cache');
select throws_ok($$ select public.helm_cache_put(tests.uid('school_a'), 'parent', 'short', '{}', repeat('b', 64)) $$, 'PT400', 'invalid_input', 'cost: keys are checked');
:login('teacher_a1');
select is(public.helm_cache_get(tests.uid('school_a'), 'teacher', repeat('a', 64)), null, 'cost › another role has its own cache');
:login('admin_a', 'aal2');
select lives_ok($$ select public.helm_doc_save(tests.uid('school_a'), null, 'Handbook', 'handbook', 'Phones stay off.') $$, 'cost: the admin changes a document');
:postgres
select is((select count(*)::int from public.helm_cache where school_id = tests.uid('school_a')), 0, 'cost › the school''s cache is cleared when its documents change');

-- Traces: written once per question by the person who asked it; admins of that school read them.
:login('parent_a1');
select (public.helm_begin(tests.uid('school_a'), 'parent', 'When does school reopen?')) ->> 'question_id' as q1 \gset
select lives_ok(format($$ select public.helm_trace_write(%L, 'rules', null, '{"Term calendar"}', 0, 0, 0, 12, null, 'When does school reopen?') $$, :'q1'), 'cost › the trace is written');
select throws_ok(format($$ select public.helm_trace_write(%L, 'rules', null, '{}', 0, 0, 0, 12, null, 'again') $$, :'q1'), 'PT404', 'not_found', 'cost: only once per question');
select throws_ok(format($$ select public.helm_trace_write(%L, 'teleport', null, '{}', 0, 0, 0, 12, null, 'x') $$, :'q1'), 'PT400', 'invalid_input', 'cost: routes are checked');
:login('parent_a2');
select throws_ok(format($$ select public.helm_trace_write(%L, 'rules', null, '{}', 0, 0, 0, 12, null, 'x') $$, :'q1'), 'PT404', 'not_found', 'cost › not for someone else''s question');
select is_empty($$ select 1 from public.helm_traces $$, 'cost › RLS: a parent sees no traces');
:login('admin_a');
select is((select route from public.helm_traces), 'rules', 'cost › the school admin reads the school''s traces');
:login('admin_b');
select is_empty($$ select 1 from public.helm_traces $$, 'cost › RLS: another school''s admin sees none');

-- Budget: no cap, state ok; amounts only for admins.
:login('parent_a1');
select is(public.helm_budget(tests.uid('school_a'), 'parent'), '{"state": "ok"}'::jsonb, 'cost › a parent sees only the state, never amounts');
:login('parent_a2');
select throws_ok($$ select public.helm_save_budget(tests.uid('school_a'), 100) $$, 'PT403', 'not_allowed', 'cost: only admins set the cap');
:login('admin_a');
select is((public.helm_save_budget(tests.uid('school_a'), 10)) ->> 'state', 'ok', 'cost › the admin sets a J$10 cap');
:login('parent_a1');
select (public.helm_begin(tests.uid('school_a'), 'parent', 'Explain fractions')) ->> 'question_id' as q2 \gset
select lives_ok(format($$ select public.helm_trace_write(%L, 'big', null, '{}', 900, 120, 8.5, 900, null, 'Explain fractions') $$, :'q2'), 'cost: a J$8.50 answer');
select is((public.helm_budget(tests.uid('school_a'), 'parent')) ->> 'state', 'warn', 'cost › 85% of the cap: warn');
:postgres
select is((select count(*)::int from public.notifications where kind = 'helm_budget' and user_id = tests.uid('admin_a') and title like '%80%%'), 1, 'cost › the admin is alerted at 80%');
:login('parent_a1');
select (public.helm_begin(tests.uid('school_a'), 'parent', 'Explain decimals')) ->> 'question_id' as q3 \gset
select lives_ok(format($$ select public.helm_trace_write(%L, 'big', null, '{}', 900, 120, 2, 900, null, 'Explain decimals') $$, :'q3'), 'cost: J$2 more');
select is((public.helm_budget(tests.uid('school_a'), 'parent')) ->> 'state', 'capped', 'cost › 105%: capped (the router then uses cache and small model only)');
:postgres
select is((select count(*)::int from public.notifications where kind = 'helm_budget' and user_id = tests.uid('admin_a')), 2, 'cost › and alerted once more at 100%');
select is((select count(*)::int from public.notifications where kind = 'helm_budget' and user_id = tests.uid('admin_b')), 0, 'cost: not another school''s admin');
:login('admin_a');
select is((public.helm_budget(tests.uid('school_a'), 'school_admin')) ->> 'percent', '105', 'cost › the admin sees the spend against the cap');
:postgres
select ok((select count(*) from public.audit_log where table_name in ('helm_traces', 'helm_cache')) >= 3, 'cost › audit: cache and trace rows are in the audit log');

select * from finish();
rollback;
