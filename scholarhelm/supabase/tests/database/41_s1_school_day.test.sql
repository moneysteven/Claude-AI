-- Test 41: one shared School Calendar / Term State (Stage 1, Checkpoint 1, item 2; 31 December 2026).
-- public.school_day(p_school, p_date) says whether a day is a school day at the school, why not
-- (weekend, public holiday, school holiday, between terms) and the next school day, to every
-- member of the school and to nobody else.
begin;
\ir _fixture.sql
select * from no_plan();

:postgres
-- A second term after the Christmas break (the fixture has Term 1 only), and a school holiday.
insert into public.terms (id, school_id, academic_year_id, term_no, name, starts_on, ends_on) values
  (tests.uid('term_a2'), tests.uid('school_a'), tests.uid('year_a'), 2, 'Term 2', '2027-01-06', '2027-04-01');
insert into public.calendar_events (school_id, title, kind, audience, starts_at, ends_at, created_by)
values (tests.uid('school_a'), 'Sports day break', 'holiday', 'everyone',
        '2026-11-12 08:00-05', '2026-11-13 15:00-05', tests.uid('admin_a'));

select tests.login('teacher_a1');
select is(public.school_day(tests.uid('school_a'), '2026-12-16') ->> 'school_day', 'true', 'school day › a term-time Wednesday is a school day');
select is(public.school_day(tests.uid('school_a'), '2026-12-16') ->> 'next_school_day', null, 'school day › no next day is given on a school day');
select is(public.school_day(tests.uid('school_a'), '2026-12-31') ->> 'school_day', 'false', 'school day › 31 December is not a school day');
select is(public.school_day(tests.uid('school_a'), '2026-12-31') ->> 'reason', 'term_break', 'school day › 31 December is between terms');
select is(public.school_day(tests.uid('school_a'), '2026-12-31') ->> 'next_school_day', '2027-01-06', 'school day › the next school day is the first day of Term 2');
select is(public.school_day(tests.uid('school_a'), '2026-12-25') ->> 'reason', 'holiday', 'school day › Christmas Day is a public holiday');
select is(public.school_day(tests.uid('school_a'), '2026-12-25') ->> 'reason_name', 'Christmas Day', 'school day › the holiday is named');
select is(public.school_day(tests.uid('school_a'), '2026-12-19') ->> 'reason', 'weekend', 'school day › a Saturday is the weekend');
select is(public.school_day(tests.uid('school_a'), '2026-11-12') ->> 'reason_name', 'Sports day break', 'school day › a school holiday on the calendar counts');

select tests.login('student_a1', 'aal1');
select is(public.school_day(tests.uid('school_a'), '2026-12-31') ->> 'reason', 'term_break', 'school day › a student of the school can ask');
select tests.login('parent_a1', 'aal1');
select is(public.school_day(tests.uid('school_a'), '2026-12-31') ->> 'reason', 'term_break', 'school day › a parent at the school can ask');
select tests.login('admin_a');
select is(public.school_day(tests.uid('school_a'), '2026-12-16') ->> 'school_day', 'true', 'school day › the school admin can ask');

select tests.login('admin_b');
select throws_ok($$ select public.school_day(tests.uid('school_a'), '2026-12-16') $$, 'PT403', 'not_allowed', 'school day › another school''s admin is refused');
select tests.login('teacher_a1');
select throws_ok($$ select public.school_day(tests.uid('school_b'), '2026-12-16') $$, 'PT403', 'not_allowed', 'school day › a teacher is refused at another school');
select throws_ok($$ select public.school_day(tests.uid('school_a'), current_date + 500) $$, 'PT400', 'invalid_input', 'school day › a date more than a year away is refused');
select tests.as_anon();
select throws_ok($$ select public.school_day(tests.uid('school_a'), '2026-12-16') $$, '42501', null, 'school day › signed-out visitors cannot call it');

select * from finish();
rollback;
