-- Test 35: scale and reliability audit (owner, Monday 28 December 2026).
-- 1. Every foreign key has an index Postgres can use to check it, and the
--    hot reads have theirs. A new table with an unindexed key fails here.
-- 2. Row rules work the person's facts out once per query: no rule reads
--    auth.uid() or calls a per-row "is this person ..." helper for every row.
--    The helpers are fixed (search_path) and never volatile.
-- 3. The people list pages without skipping or repeating anyone; the
--    messages list shows only the person's own conversations.
-- 4. The morning register: a class of 40 is saved by ONE call, atomically;
--    sending the same save again (a retry after a lost answer) changes
--    nothing, writes no second audit entry and tells no parent twice; a
--    list with a pupil from another class saves nothing at all.
begin;
\ir _fixture.sql
select * from no_plan();

:postgres
-- Does an index on this table start with exactly these columns (in this order)?
create function pg_temp.has_index(p_table regclass, p_cols text[]) returns boolean language sql stable as $$
  select exists (
    select 1 from pg_index i
     where i.indrelid = p_table and i.indpred is null
       and (select array_agg(a.attname::text order by k.ord)
              from unnest((i.indkey::int2[])[0:cardinality(p_cols) - 1]) with ordinality k(attnum, ord)
              join pg_attribute a on a.attrelid = i.indrelid and a.attnum = k.attnum) = p_cols)
$$;

-- =====================================================================
-- 1. Indexes
-- =====================================================================
-- A key is covered by an index whose first columns are the key's columns
-- (in any order); for a school-and-row key such as (school_id, student_id),
-- an index that starts with the row column is enough (it is as selective).
-- An index limited to some rows only counts when its limit is
-- "<column> is not null": a key check always looks for a value.
create temp table fk_missing on commit drop as
with fk as (
  select c.conrelid, c.conrelid::regclass::text as tbl, c.conname, c.conkey,
         (select array_agg(k.attnum) from unnest(c.conkey) k(attnum)
            join pg_attribute a on a.attrelid = c.conrelid and a.attnum = k.attnum where a.attname <> 'school_id') as row_cols
    from pg_constraint c
   where c.contype = 'f' and c.connamespace in ('public'::regnamespace, 'private'::regnamespace)
)
select fk.tbl, fk.conname from fk
 where not exists (
   select 1 from pg_index i
    where i.indrelid = fk.conrelid
      and (i.indpred is null or pg_get_expr(i.indpred, i.indrelid) ~ '^\(?[a-z_]+ IS NOT NULL\)?$')
      and (((i.indkey::int2[])[0:cardinality(fk.conkey) - 1] @> fk.conkey
            and (i.indkey::int2[])[0:cardinality(fk.conkey) - 1] <@ fk.conkey)
           or (cardinality(fk.conkey) > 1 and (i.indkey::int2[])[0] = any (fk.row_cols))));
select is((select count(*)::int from fk_missing), 0,
  'indexes: every foreign key has an index that can check it (missing: '
  || coalesce((select string_agg(tbl || '.' || conname, ', ') from fk_missing), 'none') || ')');
select ok((select count(*) from pg_constraint where contype = 'f' and connamespace = 'public'::regnamespace) > 100,
  'indexes: the check really looked at the foreign keys (over 100 of them)');

-- The hot reads named in the audit.
select ok(pg_temp.has_index('public.students', '{school_id,id}'), 'indexes: students by school');
select ok(pg_temp.has_index('public.students', '{class_id}'), 'indexes: students by class (for every row, not only the undeleted)');
select ok(pg_temp.has_index('public.guardian_links', '{guardian_user_id}'), 'indexes: a parent''s links (parent_id)');
select ok(pg_temp.has_index('public.guardian_links', '{student_id}'), 'indexes: a pupil''s parents (student_id)');
select ok(pg_temp.has_index('public.student_link_codes', '{code}'), 'indexes: the permanent link code');
select ok((select indisunique from pg_index where indexrelid = 'public.student_link_codes_code'::regclass), 'indexes: each link code is unique');
select ok(exists (select 1 from pg_indexes where schemaname = 'public' and tablename = 'guardian_invites' and indexdef ~ '\(code_hash\)'),
  'indexes: invite codes are found by their hash, not by reading every invite');
select ok(pg_temp.has_index('public.attendance_registers', '{class_id,register_date,session}'), 'indexes: a class''s register for a date');
select ok(pg_temp.has_index('public.attendance_registers', '{school_id,register_date}'), 'indexes: a school''s registers for a date');
select ok(pg_temp.has_index('public.attendance_marks', '{register_id,student_id}'), 'indexes: the marks of one register');
select ok(pg_temp.has_index('public.attendance_marks', '{student_id}'), 'indexes: one pupil''s attendance history');
select ok(pg_temp.has_index('public.marks', '{assessment_id,student_id}'), 'indexes: the marks of one assessment (gradebook)');
select ok(pg_temp.has_index('public.marks', '{student_id}'), 'indexes: one pupil''s marks');
select ok(pg_temp.has_index('public.assessments', '{term_id}'), 'indexes: assessments by term');
select ok(pg_temp.has_index('public.assessments', '{class_subject_id}'), 'indexes: assessments by class subject');
select ok(pg_temp.has_index('public.bus_positions', '{bus_id}'), 'indexes: one bus''s position (one row per bus)');
select ok(pg_temp.has_index('public.bus_positions', '{school_id,updated_at}'), 'indexes: old bus positions by school and time');
select ok(pg_temp.has_index('public.notices', '{school_id,publish_at}') or exists (
  select 1 from pg_indexes where tablename = 'notices' and indexdef ~ '\(school_id, publish_at DESC\)'), 'indexes: notices by school, newest first');
select ok(exists (select 1 from pg_indexes where tablename = 'audit_log' and indexdef ~ '\(school_id, at DESC\)'), 'indexes: the audit log by school, newest first');
select ok(exists (select 1 from pg_indexes where tablename = 'notifications' and indexdef ~ '\(user_id, created_at DESC\)'), 'indexes: a person''s notifications, newest first');
select ok(pg_temp.has_index('public.messages', '{conversation_id,created_at}'), 'indexes: one conversation''s messages in order');
select ok(pg_temp.has_index('public.conversations', '{guardian_user_id}') and pg_temp.has_index('public.conversations', '{staff_membership_id}'),
  'indexes: a person''s conversations, as parent and as staff');

-- =====================================================================
-- 2. Row rules
-- =====================================================================
-- (bus_positions keeps rls.sees_school_buses: one row per bus, and the rule
-- Realtime checks; test 20 makes sure it stays.)
create temp table pol on commit drop as
select schemaname || '.' || tablename || ' ' || policyname as name,
       coalesce(qual, '') || ' ' || coalesce(with_check, '') as expr
  from pg_policies where schemaname in ('public', 'private');
select is((select string_agg(name, ', ') from pol
            where replace(expr, '( SELECT auth.uid() AS uid)', '') ~ 'auth\.uid\(\)'), null,
  'rules: no row rule reads auth.uid() for every row (it is in a sub-select, worked out once per query)');
select is((select string_agg(name, ', ') from pol
            where expr ~ 'rls\.(is_admin|is_staff|is_guardian_of|is_student_self|has_role|has_cap|guardian_at_school|in_audience)\('), null,
  'rules: no row rule asks "is this person admin, staff, parent ..." for every row');
select ok((select count(*) from pol where expr ~ '\( SELECT rls\.my_[a-z_]+\(') > 60,
  'rules: the rules compare columns with the person''s facts (rls.my_... in a sub-select)');
select is((select string_agg(proname, ', ') from pg_proc where pronamespace = 'rls'::regnamespace and provolatile = 'v'), null,
  'rules: no helper is volatile (each can be worked out once per query)');
select is((select string_agg(proname, ', ') from pg_proc where pronamespace = 'rls'::regnamespace
            and not coalesce(proconfig @> array['search_path=""'], false)), null,
  'rules: every helper has a fixed, empty search_path');
select is((select string_agg(proname, ', ') from pg_proc where pronamespace = 'rls'::regnamespace and proname ~ '^my_' and not prosecdef), null,
  'rules: every "my facts" helper runs as its owner (security definer), so it is not slowed by the rules it serves');
select is(has_function_privilege('anon', 'rls.my_guardian_schools()', 'execute'), false, 'rules: a signed-out visitor cannot call the new helper');

:login('parent_a1');
select is(rls.my_guardian_schools(), array[tests.uid('school_a')], 'rules › parent: my_guardian_schools is the school of their children');
select is(rls.guardian_at_school(tests.uid('school_a')), true, 'rules › parent: the same answer as guardian_at_school (yes)');
select is(rls.guardian_at_school(tests.uid('school_b')), false, 'rules › parent: the same answer as guardian_at_school (no, another school)');
:login('teacher_a1');
select is(rls.my_guardian_schools(), '{}'::uuid[], 'rules › teacher: not a parent anywhere');
:login('parent_b');
select is(rls.my_guardian_schools(), array[tests.uid('school_b')], 'rules › another parent: only their own school');

-- =====================================================================
-- 3. Lists
-- =====================================================================
:login('admin_a');
create temp table everyone on commit drop as select row_number() over () as n, * from public.people_directory(tests.uid('school_a'), 'students');
grant all on everyone to authenticated;
create temp table paged (n serial, id uuid) on commit drop;
grant all on paged to authenticated;
grant usage on sequence paged_n_seq to authenticated;
insert into paged (id) select id from public.people_directory(tests.uid('school_a'), 'students', null, 5, 0);
insert into paged (id) select id from public.people_directory(tests.uid('school_a'), 'students', null, 5, 5);
insert into paged (id) select id from public.people_directory(tests.uid('school_a'), 'students', null, 5, 10);
select is((select count(*)::int from public.people_directory(tests.uid('school_a'), 'students', null, 5, 0)), 5, 'people › pages: 5 asked, 5 given');
select is((select count(*)::int from paged), (select count(*)::int from everyone), 'people › pages: three pages hold everyone');
select is((select count(distinct id)::int from paged), (select count(*)::int from paged), 'people › pages: nobody appears twice');
select results_eq('select id from paged order by n', 'select id from everyone order by n', 'people › pages: in the same order as the whole list');
select is((select count(*)::int from public.people_directory(tests.uid('school_a'), 'students', null, 0, 0)), 1, 'people › pages: a page size under 1 is treated as 1');
select is((select count(*)::int from public.people_directory(tests.uid('school_a'), 'students', null, 5, 1000)), 0, 'people › pages: past the end is empty');
select is((select count(*)::int from public.people_directory(tests.uid('school_a'), 'staff', null, 2, 0)), 2, 'people › pages: staff pages too');
select is((select count(*)::int from public.people_directory(tests.uid('school_a'), 'parents', null, 1, 1)), 1, 'people › pages: parents pages too');
:login('admin_b');
select throws_ok($$select * from public.people_directory(tests.uid('school_a'), 'students', null, 5, 0)$$, 'PT403', 'not_allowed',
  'people › pages: another school''s admin is still refused');

:postgres
insert into public.conversations (id, school_id, student_id, guardian_user_id, staff_membership_id, subject) values
  (tests.uid('conv_s1'), tests.uid('school_a'), tests.uid('student_a1'), tests.uid('parent_a1'), tests.uid('m:teacher_a1'), 'One'),
  (tests.uid('conv_s2'), tests.uid('school_a'), tests.uid('student_a2'), tests.uid('parent_a2'), tests.uid('m:teacher_a2'), 'Two');
insert into public.messages (school_id, conversation_id, sender_user_id, body, created_at) values
  (tests.uid('school_a'), tests.uid('conv_s1'), tests.uid('parent_a1'), 'Older', now() - interval '1 hour'),
  (tests.uid('school_a'), tests.uid('conv_s1'), tests.uid('teacher_a1'), 'Newer', now()),
  (tests.uid('school_a'), tests.uid('conv_s2'), tests.uid('parent_a2'), 'Hello', now());
:login('parent_a1');
select is(jsonb_array_length(public.my_conversations()), 1, 'messages list › parent: only their own conversation');
select is(public.my_conversations() -> 0 ->> 'last_body', 'Newer', 'messages list › parent: with the newest message');
select is((public.my_conversations() -> 0 ->> 'last_from_me')::boolean, false, 'messages list › parent: the newest was not from them');
:login('teacher_a2');
select is(public.my_conversations() -> 0 ->> 'id', tests.uid('conv_s2')::text, 'messages list › teacher: their own conversation');
select is(jsonb_array_length(public.my_conversations()), 1, 'messages list › teacher: not another teacher''s');
:login('outsider');
select is(public.my_conversations(), '[]'::jsonb, 'messages list › someone with no conversations: an empty list');

-- =====================================================================
-- 4. The morning register: one call for a class of 40
-- =====================================================================
:postgres
insert into public.students (id, school_id, student_number, first_name, last_name, class_id)
select tests.uid('rush' || g), tests.uid('school_a'), 'DHS-R' || lpad(g::text, 2, '0'), 'Rush', 'Pupil' || g, tests.uid('class_7a')
  from generate_series(1, 27) g;
create function pg_temp.audits() returns int language sql stable security definer as $$
  select count(*)::int from public.audit_log where table_name in ('attendance_registers', 'attendance_marks') $$;
grant execute on function pg_temp.audits() to authenticated;
create function pg_temp.alerts() returns int language sql stable security definer as $$
  select count(*)::int from public.notifications where kind like 'attendance_%' $$;
grant execute on function pg_temp.alerts() to authenticated;
create function pg_temp.marks_today() returns int language sql stable security definer as $$
  select count(*)::int from public.attendance_marks m join public.attendance_registers r on r.id = m.register_id
   where r.class_id = tests.uid('class_7a') and r.register_date = (now() at time zone 'America/Jamaica')::date $$;
grant execute on function pg_temp.marks_today() to authenticated;
create function pg_temp.registers_today() returns int language sql stable security definer as $$
  select count(*)::int from public.attendance_registers r
   where r.register_date = (now() at time zone 'America/Jamaica')::date $$;
grant execute on function pg_temp.registers_today() to authenticated;

:login('teacher_a1');
select is((select count(*)::int from public.pupil_list(p_class => tests.uid('class_7a'))), 40, 'register › 40: the class now has 40 pupils');

-- A list with a pupil from another class: refused, and nothing at all is written.
select throws_ok($$select public.submit_register(tests.uid('class_7a'), (now() at time zone 'America/Jamaica')::date,
  jsonb_build_array(jsonb_build_object('student_id', tests.uid('rush1'), 'status', 'absent'),
                    jsonb_build_object('student_id', tests.uid('student_a2'), 'status', 'absent')), 'day', null, tests.uid('rush-bad'))$$,
  'PT403', 'not_allowed', 'register › 40: a pupil from another class in the list is refused');
select is(pg_temp.registers_today(), 0, 'register › 40: after the refusal there is no register for today (all or nothing)');
select is(pg_temp.marks_today(), 0, 'register › 40: and no marks');

select pg_temp.audits() as audits_before, pg_temp.alerts() as alerts_before \gset
create temp table save1 on commit drop as
select public.submit_register(tests.uid('class_7a'), (now() at time zone 'America/Jamaica')::date,
  jsonb_build_array(jsonb_build_object('student_id', tests.uid('student_a1'), 'status', 'absent'),
                    jsonb_build_object('student_id', tests.uid('rush5'), 'status', 'late', 'minutes_late', 10),
                    jsonb_build_object('student_id', tests.uid('rush9'), 'status', 'absent')),
  'day', null, tests.uid('rush-1')) as r;
select is((select (r ->> 'changed')::int from save1), 40, 'register › 40: ONE call marks all 40 pupils');
select is(pg_temp.marks_today(), 40, 'register › 40: 40 marks are stored');
select is(pg_temp.registers_today(), 1, 'register › 40: one register for the class and day');
select ok(pg_temp.audits() > :audits_before, 'register › 40: the save is in the audit log');
select is(pg_temp.alerts() - :alerts_before, 1, 'register › 40: the parent of the absent pupil with a parent is told once');
select pg_temp.audits() as audits_after, pg_temp.alerts() as alerts_after \gset

-- The phone lost the answer and sends the same save again (same event id).
create temp table save2 on commit drop as
select public.submit_register(tests.uid('class_7a'), (now() at time zone 'America/Jamaica')::date,
  jsonb_build_array(jsonb_build_object('student_id', tests.uid('student_a1'), 'status', 'absent'),
                    jsonb_build_object('student_id', tests.uid('rush5'), 'status', 'late', 'minutes_late', 10),
                    jsonb_build_object('student_id', tests.uid('rush9'), 'status', 'absent')),
  'day', null, tests.uid('rush-1')) as r;
select is((select (r ->> 'duplicate')::boolean from save2), true, 'register › retry: the same save sent again is recognised');
select is((select (r ->> 'changed')::int from save2), 0, 'register › retry: and changes nothing');
select is((select r ->> 'register_id' from save2), (select r ->> 'register_id' from save1), 'register › retry: the same register');
select is(pg_temp.marks_today(), 40, 'register › retry: still 40 marks, none doubled');
select is(pg_temp.audits(), :audits_after, 'register › retry: no second audit entry');
select is(pg_temp.alerts(), :alerts_after, 'register › retry: no parent is told twice');

-- A real change later (new event id, the version the phone last saw).
select is((public.submit_register(tests.uid('class_7a'), (now() at time zone 'America/Jamaica')::date,
  jsonb_build_array(jsonb_build_object('student_id', tests.uid('student_a1'), 'status', 'absent')),
  'day', (select (r ->> 'version')::int from save1), tests.uid('rush-2')) ->> 'changed')::int, 2,
  'register › change: only the two pupils whose mark changed are written');

-- Another teacher cannot save this class, even with a valid list.
:login('teacher_a2');
select throws_ok($$select public.submit_register(tests.uid('class_7a'), (now() at time zone 'America/Jamaica')::date, '[]', 'day', null, tests.uid('rush-3'))$$,
  'PT403', 'not_allowed', 'register › wrong class: the teacher of 8B cannot save 7A');

select * from finish();
rollback;
