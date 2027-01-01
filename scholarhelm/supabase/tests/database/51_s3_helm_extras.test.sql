-- Test 51: Helm AI, Part 8, extras (owner's all-in-one prompt, Stage 3; Friday 1 January 2027).
-- The morning brief setting and its notification (opt-in, at the chosen time, never in quiet hours, only
-- while Helm AI is available), and "What Helm AI remembers" (own notes only; delete one or all).
begin;
\ir _fixture.sql
select * from no_plan();

:postgres
update public.schools set is_demo = true where id in (tests.uid('school_a'), tests.uid('school_b'));
select is(has_table_privilege('authenticated', 'public.helm_prefs', 'insert'), false, 'extras › nobody writes preferences directly');
select is(has_table_privilege('authenticated', 'public.helm_memory', 'insert'), false, 'extras: nor memory');

:login('parent_a1');
select throws_ok($$ select public.helm_prefs_set(true, '04:00') $$, 'PT400', 'invalid_input', 'extras: the brief time is 5:00 to 10:00 am');
select is((public.helm_prefs_set(true, '05:00')) ->> 'brief_on', 'true', 'extras › a parent switches the morning brief on');
select lives_ok($$ select public.helm_memory_add(tests.uid('school_a'), 'parent', 'I prefer short answers.') $$, 'extras › a note is remembered');
select lives_ok($$ select public.helm_memory_add(tests.uid('school_a'), 'parent', 'Call me Andrea.') $$, 'extras: and another');
select throws_ok($$ select public.helm_memory_add(tests.uid('school_b'), 'parent', 'x y') $$, 'PT403', 'not_allowed', 'extras: not at another school');
select is((select count(*)::int from public.helm_memory), 2, 'extras: the parent sees their own notes');
:login('parent_a2');
select is_empty($$ select 1 from public.helm_memory $$, 'extras › RLS: nobody else sees them');
select is(public.helm_memory_forget(null), 0, 'extras › nor can delete them');
select is_empty($$ select 1 from public.helm_prefs $$, 'extras: nor the brief setting');

-- The brief: sent once at the chosen time, not in quiet hours.
:postgres
-- Monday 4 January 2027 at 6:31 am in Jamaica; the brief is set for 6:30 am; quiet hours 10 pm to 7 am.
update public.helm_prefs set brief_at = '06:30' where user_id = tests.uid('parent_a1');
insert into public.notification_prefs (user_id, attendance, grades, homework, quiet_hours, quiet_start, quiet_end)
values (tests.uid('parent_a1'), true, true, true, true, '22:00', '07:00')
on conflict (user_id) do update set quiet_hours = true, quiet_start = excluded.quiet_start, quiet_end = excluded.quiet_end;
select is(private.helm_send_briefs('2027-01-04 06:20'), 0, 'extras: not before the chosen time');
select is(private.helm_send_briefs('2027-01-04 06:31'), 0, 'extras › in quiet hours (10 pm to 7 am): no brief');
update public.notification_prefs set quiet_hours = false where user_id = tests.uid('parent_a1');
select is(private.helm_send_briefs('2027-01-04 06:31'), 1, 'extras › outside quiet hours: the brief notification');
select is((select link from public.notifications where kind = 'helm_brief' and user_id = tests.uid('parent_a1')), '/today?helm=brief', 'extras: it opens Helm AI with the brief');
select is((select body from public.notifications where kind = 'helm_brief' and user_id = tests.uid('parent_a1')), 'Open Helm AI for today at a glance.', 'extras: it holds no records, only a nudge');
select is(private.helm_send_briefs('2027-01-04 06:41'), 0, 'extras › once a day');
insert into public.helm_settings (school_id, parent_on) values (tests.uid('school_a'), false) on conflict (school_id) do update set parent_on = false;
select is(private.helm_send_briefs('2027-01-05 06:31'), 0, 'extras › not while Helm AI is off for parents');

:login('parent_a1');
select is(public.helm_memory_forget((select id from public.helm_memory where note = 'Call me Andrea.')), 1, 'extras › delete one note');
select is(public.helm_memory_forget(null), 1, 'extras › delete all');
select is_empty($$ select 1 from public.helm_memory $$, 'extras: nothing left');
:postgres
select ok((select count(*) from public.audit_log where table_name in ('helm_memory', 'helm_prefs')) >= 4, 'extras › audit: notes and settings are in the audit log');

select * from finish();
rollback;
