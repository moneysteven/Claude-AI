-- Test 50: Helm AI, Part 7, observability (owner's all-in-one prompt, Stage 3; Friday 1 January 2027).
-- Thumbs on one's own answer; admins review thumbs-down answers; the Admin "Helm AI" overview is for the
-- school's admins only, shows masked questions, and its read is logged.
begin;
\ir _fixture.sql
select * from no_plan();

:postgres
update public.schools set is_demo = true where id in (tests.uid('school_a'), tests.uid('school_b'));
:login('parent_a1');
select (public.helm_begin(tests.uid('school_a'), 'parent', 'How is Sasha doing?')) ->> 'question_id' as q1 \gset
select public.helm_trace_write(:'q1', 'rules', null, '{}', 0, 0, 0, 20, null, 'How is [name] doing?') as t1 \gset

select throws_ok($$ select public.helm_rate(null, true) $$, 'PT404', 'not_found', 'observe: no trace, nothing rated');
select lives_ok(format($$ select public.helm_rate(%L, false, 'It did not say which subject.') $$, :'t1'), 'observe › the person gives a thumbs down with a reason');
:login('parent_a2');
select throws_ok(format($$ select public.helm_rate(%L, true) $$, :'t1'), 'PT404', 'not_found', 'observe › not on someone else''s answer');
:login('parent_a1');
select throws_ok($$ select public.helm_admin_overview(tests.uid('school_a')) $$, 'PT403', 'not_allowed', 'observe › a parent cannot open the overview');

:login('admin_a');
select is((public.helm_admin_overview(tests.uid('school_a'))) ->> 'asked_today', '1', 'observe › questions today');
select is((public.helm_admin_overview(tests.uid('school_a'))) -> 'top' -> 0 ->> 'question', 'How is [name] doing?', 'observe › top questions are masked');
select is((public.helm_admin_overview(tests.uid('school_a'))) -> 'review' -> 0 ->> 'reason', 'It did not say which subject.', 'observe › the thumbs-down answer is there to review');
select is((public.helm_admin_overview(tests.uid('school_a'))) ->> 'thumbs_down', '1', 'observe: counted');
select is((public.helm_admin_overview(tests.uid('school_a'))) -> 'budget' ->> 'state', 'ok', 'observe: cost against the cap is there');
select lives_ok(format($$ select public.helm_trace_review(%L) $$, :'t1'), 'observe › the admin marks it reviewed');
select is(jsonb_array_length((public.helm_admin_overview(tests.uid('school_a'))) -> 'review'), 0, 'observe: and it leaves the list');
:login('admin_b');
select throws_ok($$ select public.helm_admin_overview(tests.uid('school_a')) $$, 'PT403', 'not_allowed', 'observe › another school''s admin cannot open it');
select throws_ok(format($$ select public.helm_trace_review(%L) $$, :'t1'), 'PT403', 'not_allowed', 'observe: nor review its answers');
:postgres
select ok((select count(*) from public.audit_log where action = 'list_open' and table_name = 'helm_admin_overview' and actor_user_id = tests.uid('admin_a')) >= 1,
  'observe › opening the overview is logged (it shows names)');
select ok((select count(*) from public.audit_log where table_name = 'helm_traces' and action = 'update') >= 2, 'observe › audit: thumbs and reviews are in the audit log');

select * from finish();
rollback;
