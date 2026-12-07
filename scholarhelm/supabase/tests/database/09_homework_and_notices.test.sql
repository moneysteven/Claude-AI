-- Test 09 (Stage 5): posting homework, ticking it done, posting notices
-- and read receipts. Each person can act only within their own classes.
begin;
\ir _fixture.sql
select * from no_plan();

-- Homework
:login('teacher_a1');
select lives_ok($$select public.post_homework(tests.uid('cs_7a_math'), 'Fractions page 12', 'Questions 1 to 10', (now() at time zone 'America/Jamaica')::date + 3)$$,
                'homework: the 7A maths teacher can post for 7A maths');
select throws_ok($$select public.post_homework(tests.uid('cs_8b_math'), 'Not mine', null, (now() at time zone 'America/Jamaica')::date + 3)$$,
                 'PT403', 'not_allowed', 'homework: cannot post for a class they do not teach');
select throws_ok($$select public.post_homework(tests.uid('cs_7a_math'), 'Past', null, (now() at time zone 'America/Jamaica')::date - 1)$$,
                 'PT400', null, 'homework: due date cannot be in the past');
select throws_ok($$select public.post_homework(tests.uid('cs_7a_math'), '', null, (now() at time zone 'America/Jamaica')::date + 1)$$,
                 'PT400', null, 'homework: a title is required');
:login('teacher_b');
select throws_ok($$select public.post_homework(tests.uid('cs_7a_math'), 'Other school', null, (now() at time zone 'America/Jamaica')::date + 1)$$,
                 'PT403', 'not_allowed', 'homework: a teacher at another school cannot post');
:login('parent_a1');
select throws_ok($$select public.post_homework(tests.uid('cs_7a_math'), 'Parent', null, (now() at time zone 'America/Jamaica')::date + 1)$$,
                 'PT403', 'not_allowed', 'homework: a parent cannot post');
:login('admin_a');
select lives_ok($$select public.post_homework(tests.uid('cs_8b_math'), 'Office post for 8B', null, (now() at time zone 'America/Jamaica')::date + 2)$$,
                'homework: the school office can post for any class');

:login('student_a1', 'aal1');
select lives_ok($$select public.mark_homework_done((select id from public.homework where title = 'Fractions page 12'), true)$$,
                'homework: the 7A student ticks it done');
select is((select count(*)::int from public.homework_completions), 1, 'homework: the student sees their own tick');
select lives_ok($$select public.mark_homework_done((select id from public.homework where title = 'Fractions page 12'), true)$$,
                'homework: ticking twice is harmless');
select lives_ok($$select public.mark_homework_done((select id from public.homework where title = 'Fractions page 12'), false)$$,
                'homework: the student can untick');
select is((select count(*)::int from public.homework_completions), 0, 'homework: untick removes it');
:postgres
create temp table hw8b as select id from public.homework where title = 'Office post for 8B';
grant select on hw8b to authenticated;
:login('student_a1', 'aal1');
select throws_ok($$select public.mark_homework_done((select id from hw8b), true)$$,
                 'PT403', 'not_allowed', 'homework: cannot tick homework for another class');
:login('parent_a1');
select throws_ok($$select public.mark_homework_done((select id from public.homework where title = 'Fractions page 12'), true)$$,
                 'PT403', 'not_allowed', 'homework: a parent cannot tick for the child');

-- Notices
:login('teacher_a1');
select lives_ok($$select public.post_notice(tests.uid('school_a'), '7A quiz Friday', 'Revise fractions.', 'class', tests.uid('class_7a'))$$,
                'notices: a teacher can post to a class they teach');
select throws_ok($$select public.post_notice(tests.uid('school_a'), 'All parents', 'Hello', 'parents')$$,
                 'PT403', 'not_allowed', 'notices: a teacher cannot post to all parents');
select throws_ok($$select public.post_notice(tests.uid('school_a'), '8B', 'Hello', 'class', tests.uid('class_8b'))$$,
                 'PT403', 'not_allowed', 'notices: a teacher cannot post to a class they do not teach');
:login('admin_a');
select lives_ok($$select public.post_notice(tests.uid('school_a'), 'Sports day', 'Friday.', 'everyone')$$,
                'notices: the office can post to everyone');
select throws_ok($$select public.post_notice(tests.uid('school_a'), 'Bad', 'x', 'everyone', tests.uid('class_7a'))$$,
                 'PT400', null, 'notices: a class is given only for class notices');
select throws_ok($$select public.post_notice(tests.uid('school_a'), 'Wrong school class', 'x', 'class', tests.uid('class_4b'))$$,
                 'PT403', null, 'notices: cannot target a class at another school');
:login('admin_b');
select throws_ok($$select public.post_notice(tests.uid('school_a'), 'Not my school', 'x', 'everyone')$$,
                 'PT403', 'not_allowed', 'notices: an admin cannot post at another school');

:login('parent_a1');
select lives_ok($$select public.mark_notice_read((select id from public.notices where title = '7A quiz Friday'))$$,
                'notices: a 7A parent can mark the 7A notice read');
select is((select count(*)::int from public.notice_reads where user_id = tests.uid('parent_a1')), 1, 'notices: the read is recorded');
select lives_ok($$select public.mark_notice_read((select id from public.notices where title = '7A quiz Friday'))$$,
                'notices: marking read twice is harmless');
:login('parent_a2');
select is_empty($$select 1 from public.notices where title = '7A quiz Friday'$$, 'notices: an 8B parent cannot see the 7A notice');
:postgres
create temp table n7a as select id from public.notices where title = '7A quiz Friday';
grant select on n7a to authenticated;
:login('parent_a2');
select throws_ok($$select public.mark_notice_read((select id from n7a))$$, 'PT403', 'not_allowed',
                 'notices: cannot mark read a notice they are not meant to see');
:login('teacher_a1');
select is(public.notice_read_count((select id from n7a)), 1, 'notices: the author sees the read count');
:login('parent_a1');
select throws_ok($$select public.notice_read_count((select id from n7a))$$, 'PT403', 'not_allowed',
                 'notices: a parent cannot see read counts');

-- Nobody can write the tables directly.
:login('teacher_a1');
select throws_ok($$insert into public.homework (school_id, class_subject_id, title, due_on, posted_by)
                   values (tests.uid('school_a'), tests.uid('cs_7a_math'), 'direct', current_date, tests.uid('teacher_a1'))$$,
                 '42501', null, 'tables: no direct insert into homework');
select throws_ok($$insert into public.notice_reads (notice_id, user_id, school_id) values ((select id from n7a), tests.uid('teacher_a1'), tests.uid('school_a'))$$,
                 '42501', null, 'tables: no direct insert into notice reads');

:anon
select throws_ok($$select public.post_notice(tests.uid('school_a'), 'x', 'y', 'everyone')$$, '42501', null, 'signed-out: cannot post a notice');

select * from finish();
rollback;
