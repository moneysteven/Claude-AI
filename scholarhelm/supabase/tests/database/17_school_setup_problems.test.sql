-- Test 17: school_setup_problems, the only server function no test called
-- (docs/GAP-ANALYSIS.md, T15). The school admin sees their own school's
-- directory problems and nobody else can ask.
begin;
\ir _fixture.sql
select * from no_plan();

-- School A is "secondary": no problem. Make school B a primary school whose
-- name says "High", which the directory check reports as a type problem.
update public.schools set name = 'Demo Primary High', school_type = 'primary' where id = tests.uid('school_b');

:login('admin_a');
select is(public.school_setup_problems(tests.uid('school_a')), '[]'::jsonb,
  'setup problems: the admin of a school with no problems gets an empty list');
select throws_ok($$select public.school_setup_problems(tests.uid('school_b'))$$, 'PT403', null,
  'setup problems: an admin cannot ask about another school');

:login('admin_b');
select is(jsonb_array_length(public.school_setup_problems(tests.uid('school_b'))), 1,
  'setup problems: the admin of school B sees one problem');
select is(public.school_setup_problems(tests.uid('school_b')) -> 0 ->> 'kind', 'type',
  'setup problems: it is the school type problem');
select ok(public.school_setup_problems(tests.uid('school_b')) -> 0 ->> 'problem' like 'Demo Primary High is typed primary%',
  'setup problems: the problem names the school and its type in plain words');

:login('admin_b', 'aal1');
select throws_ok($$select public.school_setup_problems(tests.uid('school_b'))$$, 'PT403', null,
  'setup problems: the admin must have used the authenticator code (aal2)');

:login('teacher_a1');
select throws_ok($$select public.school_setup_problems(tests.uid('school_a'))$$, 'PT403', null,
  'setup problems: a teacher cannot ask');
:login('parent_a1');
select throws_ok($$select public.school_setup_problems(tests.uid('school_a'))$$, 'PT403', null,
  'setup problems: a parent cannot ask');

:anon
select throws_ok($$select public.school_setup_problems(tests.uid('school_a'))$$, null, null,
  'setup problems: a signed-out visitor cannot ask');

:postgres
select * from finish();
rollback;
