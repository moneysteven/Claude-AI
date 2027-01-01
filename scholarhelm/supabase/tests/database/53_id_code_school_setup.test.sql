-- Test 53: the owner's decisions of Friday 1 January 2027.
--   * Every student has a school-only ID code (ID-XXXX-XXXX-XXXX) for attendance, library, canteen and gate
--     check-in. Only the student and the admins of the student's school read it; parents never. Staff check
--     a code for their own school only. The admin reissues it and the old code stops working at once. It can
--     never link a parent: linking with it fails exactly like a wrong code.
--   * The family sees each child's ID card (name, grade, class, school, initials) with no code at all.
--   * A parent or the student reports a card lost; the school admins are alerted; the admin reissues.
--   * The school admin keeps the PEP, CSEC and CAPE topics and edits the uniform and booklist.
begin;
\ir _fixture.sql
select * from no_plan();

:postgres
update public.students set date_of_birth = '2013-05-01' where id = tests.uid('student_a1');
create temp table k (who text primary key, code text) on commit drop;
grant all on k to authenticated;
insert into k select 'sasha_id', code from public.student_id_codes where student_id = tests.uid('student_a1');
insert into k select 'sasha_link', code from public.student_link_codes where student_id = tests.uid('student_a1');
insert into k select 'bree_id', code from public.student_id_codes where student_id = tests.uid('student_b1');
create function pg_temp.code(p text) returns text language sql stable as $$ select code from k where who = p $$;
grant execute on function pg_temp.code(text) to authenticated;

-- =====================================================================
-- idcode › who can call what, and the browser writes nothing directly
-- =====================================================================
select is(has_function_privilege('anon', 'public.lookup_student_id_code(text, text)', 'execute'), false, 'idcode › a signed-out visitor cannot check a code');
select is(has_function_privilege('anon', 'public.my_student_id_code()', 'execute'), false, 'idcode: a signed-out visitor cannot read a code');
select is(has_function_privilege('anon', 'public.report_id_card_lost(uuid, text)', 'execute'), false, 'lost › a signed-out visitor cannot report a card lost');
select is(has_function_privilege('anon', 'public.family_id_cards()', 'execute'), false, 'card: a signed-out visitor cannot read a family card');
select is(has_function_privilege('anon', 'public.add_revision_topic(uuid, text, text, text)', 'execute'), false, 'topics: a signed-out visitor cannot add a topic');
select is(has_function_privilege('authenticated', 'private.issue_id_code(uuid, text)', 'execute'), false, 'idcode: the browser cannot make codes');
select is(has_function_privilege('authenticated', 'private.seed_sample_revision_topics(uuid, uuid)', 'execute'), false, 'topics: the browser cannot load sample topics');
select is((select relrowsecurity from pg_class where oid = 'public.student_id_codes'::regclass), true, 'idcode: row rules are on for ID codes');
select is((select relrowsecurity from pg_class where oid = 'public.id_card_reports'::regclass), true, 'lost: row rules are on for lost-card reports');
select is((select relrowsecurity from pg_class where oid = 'public.revision_topics'::regclass), true, 'topics: row rules are on for topics');

-- =====================================================================
-- idcode › format: one per student, never the parent code's shape
-- =====================================================================
select is((select count(*)::int from public.students s where not exists (select 1 from public.student_id_codes c where c.student_id = s.id)), 0,
  'idcode › every student has a school ID code (made when the student was added)');
select is((select count(*)::int from public.student_id_codes where code !~ '^ID-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$'), 0,
  'idcode: every code looks like ID-4KMR-7Q2X-9DHS');
select is((select count(*)::int from public.student_id_codes i join public.student_link_codes l on l.student_id = i.student_id
            where i.code = l.code or private.normalise_link_code(i.code) is not null), 0,
  'idcode › no ID code is, or reads as, a parent code');
select is((select count(*)::int from public.student_link_codes where private.normalise_id_code(code) is not null), 0,
  'idcode › no parent code reads as an ID code');
select ok(exists (select 1 from pg_indexes where tablename = 'student_id_codes' and indexname = 'student_id_codes_code' and indexdef ilike '%unique%'),
  'idcode: the database refuses two students with the same ID code');
create temp table many on commit drop as select private.random_id_code() as code from generate_series(1, 20000);
select is((select count(distinct code)::int from many), 20000, 'idcode: 20,000 new codes in a row are all different');
select is(private.normalise_id_code('id 4kmr 7q2x 9dhs'), 'ID-4KMR-7Q2X-9DHS', 'idcode: case and spaces do not matter');
select is(private.normalise_id_code('4KMR-7Q2X-9DHS'), null, 'idcode: the ID at the front is required');
select is(private.normalise_link_code('ID-4KMR-7Q2X-9D'), null, 'idcode › the parent code reader refuses anything starting ID-');
select is(private.normalise_link_code('SH-8K4M-92QX-7P'), 'SH-8K4M-92QX-7P', 'idcode: the parent code reader still reads a parent code');

-- Direct writes are refused, even for the admin.
select tests.login('admin_a');
select throws_ok($$ update public.student_id_codes set version = 9 where student_id = tests.uid('student_a1') $$, '42501', null,
  'idcode › even the admin cannot change a code directly');
select throws_ok($$ insert into public.id_card_reports (school_id, student_id, reported_by) values (tests.uid('school_a'), tests.uid('student_a1'), tests.uid('admin_a')) $$,
  '42501', null, 'lost › a report cannot be written directly');
select throws_ok($$ insert into public.revision_topics (school_id, exam_level, subject, topic, topic_key, created_by)
  values (tests.uid('school_a'), 'csec', 'Maths', 'Sets', 'csec-maths-sets', tests.uid('admin_a')) $$, '42501', null,
  'topics › even the admin cannot write the topics table directly');
select throws_ok($$ delete from public.student_id_codes $$, '42501', null, 'idcode: nor delete codes directly');

-- =====================================================================
-- idcode › who reads the code
-- =====================================================================
select tests.login('student_a1', 'aal1');
select is((select count(*)::int from public.student_id_codes), 1, 'idcode › a student reads exactly one code ...');
select is((select student_id from public.student_id_codes), tests.uid('student_a1'), 'idcode › ... their own');
select is((public.my_student_id_code() ->> 'code'), pg_temp.code('sasha_id'), 'idcode › the student''s card shows their own ID code');
select is((public.my_student_id_code() ->> 'version')::int, 1, 'idcode: the first card is version 1');
select tests.login('student_a2', 'aal1');
select is((select count(*)::int from public.student_id_codes where student_id = tests.uid('student_a1')), 0, 'idcode › another student cannot read it');
select tests.login('parent_a1', 'aal1');
select is((select count(*)::int from public.student_id_codes), 0, 'idcode › a parent never reads an ID code, not even their own child''s');
select throws_ok($$ select public.my_student_id_code() $$, 'PT403', 'not_allowed', 'idcode › a parent has no ID code of their own to read');
select tests.login('teacher_a1');
select is((select count(*)::int from public.student_id_codes), 0, 'idcode: a teacher does not list codes (they check one instead)');
select tests.login('admin_a');
select is((select count(*)::int from public.student_id_codes), 14, 'idcode › the school admin reads the codes of their own school (to print cards)');
select tests.login('admin_a', 'aal1');
select is((select count(*)::int from public.student_id_codes), 0, 'idcode: not without the authenticator sign-in');
select tests.login('admin_b');
select is((select count(*)::int from public.student_id_codes where school_id = tests.uid('school_a')), 0, 'idcode › another school''s admin reads none');

-- =====================================================================
-- idcode › staff check a code (attendance, library, canteen, gate)
-- =====================================================================
select tests.login('teacher_a1');
select is((public.lookup_student_id_code(pg_temp.code('sasha_id'), 'gate') ->> 'found')::boolean, true, 'idcode › a teacher checks a student''s code at the gate');
select is((public.lookup_student_id_code(lower(replace(pg_temp.code('sasha_id'), '-', ' ')), 'library') ->> 'first_name'), 'Sasha',
  'idcode: a typed code in lower case with spaces finds the same student');
select is((public.lookup_student_id_code(pg_temp.code('sasha_id'), 'canteen') ->> 'class'), '7A', 'idcode: the check shows the class');
select ok(not (public.lookup_student_id_code(pg_temp.code('sasha_id'), 'attendance') ? 'code'), 'idcode: the answer never repeats the code');
select is((public.lookup_student_id_code('ID-ZZZZ-ZZZZ-ZZZZ') ->> 'reason'), 'no_match', 'idcode: an unknown code is not found');
select is((public.lookup_student_id_code(pg_temp.code('sasha_link')) ->> 'reason'), 'no_match', 'idcode › a parent code is not a school ID code');
select throws_ok($$ select public.lookup_student_id_code(pg_temp.code('sasha_id'), 'party') $$, 'PT400', 'invalid_input', 'idcode: only the four uses (or a plain check)');
select is((public.lookup_student_id_code(pg_temp.code('bree_id')) - 'purpose'), (public.lookup_student_id_code('ID-ZZZZ-ZZZZ-ZZZZ') - 'purpose'),
  'idcode › another school''s code answers exactly like a wrong one');
select tests.login('teacher_b');
select is((public.lookup_student_id_code(pg_temp.code('sasha_id')) ->> 'found')::boolean, false, 'idcode › a teacher at another school cannot find this school''s student');
select tests.login('admin_a');
select is((public.lookup_student_id_code(pg_temp.code('sasha_id')) ->> 'found')::boolean, true, 'idcode: the admin can check a code too');
select tests.login('parent_a1', 'aal1');
select throws_ok($$ select public.lookup_student_id_code(pg_temp.code('sasha_id')) $$, 'PT403', 'not_allowed', 'idcode › a parent cannot check codes');
select tests.login('student_a1', 'aal1');
select throws_ok($$ select public.lookup_student_id_code(pg_temp.code('sasha_id')) $$, 'PT403', 'not_allowed', 'idcode › a student cannot check codes');
select tests.login('teacher_a1', 'aal1');
select throws_ok($$ select public.lookup_student_id_code(pg_temp.code('sasha_id')) $$, 'PT403', 'not_allowed', 'idcode: a teacher needs the authenticator sign-in');
:anon
select throws_ok($$ select public.lookup_student_id_code('ID-ZZZZ-ZZZZ-ZZZZ') $$, '42501', null, 'idcode › signed out, nothing can be checked');
:postgres
select is((select count(*)::int from public.audit_log where actor_user_id = tests.uid('teacher_a1') and table_name = 'student_id_codes' and action = 'record_open'), 8,
  'idcode › every check is written in the audit log (found or not)');
select is((select new_data ->> 'purpose' from public.audit_log where actor_user_id = tests.uid('teacher_a1') and table_name = 'student_id_codes' order by id limit 1), 'gate',
  'idcode: the log says what the check was for');
select is((select count(*)::int from public.audit_log where (coalesce(new_data::text, '') || coalesce(old_data::text, '') || coalesce(note, ''))
            like '%' || pg_temp.code('sasha_id') || '%'), 0, 'idcode › the code itself never goes in the audit log');

-- =====================================================================
-- idcode › it can never link a parent
-- =====================================================================
select tests.login('parent_b', 'aal1');
create temp table lr (which text, r jsonb) on commit drop;
grant all on lr to authenticated;
insert into lr values ('id', public.link_child_by_code(pg_temp.code('sasha_id'), '2013-05-01'));
insert into lr values ('wrong', public.link_child_by_code('SH-ZZZZ-ZZZZ-ZZ', '2013-05-01'));
select is((select r ->> 'linked' from lr where which = 'id'), 'false', 'idcode › a school ID code with the right date of birth does not link a parent');
select is((select r - 'tries_left' from lr where which = 'id'), (select r - 'tries_left' from lr where which = 'wrong'),
  'idcode › linking with a school ID code fails exactly like a wrong code (same answer, no hint)');
select is((select (r ->> 'tries_left')::int from lr where which = 'id') - 1, (select (r ->> 'tries_left')::int from lr where which = 'wrong'),
  'idcode: and it counts as a wrong try like any other');
:postgres
select is((select count(*)::int from public.guardian_links where guardian_user_id = tests.uid('parent_b') and student_id = tests.uid('student_a1')), 0,
  'idcode › no link was made');

-- =====================================================================
-- card › the family's ID card: no code of any kind
-- =====================================================================
select tests.login('parent_a1', 'aal1');
select is(jsonb_array_length(public.family_id_cards()), 1, 'card › a parent sees one card per child (their own only)');
select is((public.family_id_cards() -> 0 ->> 'first_name'), 'Sasha', 'card: the child''s name');
select is((public.family_id_cards() -> 0 ->> 'initials'), 'SP', 'card: initials (the app has no student photos)');
select is((public.family_id_cards() -> 0 ->> 'grade')::int, 7, 'card: the grade');
select is((public.family_id_cards() -> 0 ->> 'class'), '7A', 'card: the class');
select is((public.family_id_cards() -> 0 ->> 'school'), 'Demo High School', 'card: the school');
select ok(not (public.family_id_cards() -> 0 ?| array['code', 'student_number', 'link_code', 'id_code', 'date_of_birth']), 'card › no code field at all');
select is(strpos(public.family_id_cards()::text, pg_temp.code('sasha_id')) + strpos(public.family_id_cards()::text, pg_temp.code('sasha_link'))
          + strpos(public.family_id_cards()::text, 'DHS-0001'), 0, 'card › neither code nor the student number appears anywhere in the answer');
select tests.login('parent_b', 'aal1');
select is((public.family_id_cards() -> 0 ->> 'first_name'), 'Bree', 'card › another family sees only their own child');
select tests.login('outsider', 'aal1');
select is(public.family_id_cards(), '[]'::jsonb, 'card: someone with no children sees no card');
select tests.login('teacher_a1');
select is(public.family_id_cards(), '[]'::jsonb, 'card: a teacher sees no family card');
:postgres
select ok(exists (select 1 from public.audit_log where actor_user_id = tests.uid('parent_a1') and action = 'list_open' and table_name = 'family_id_cards'),
  'card: opening the family cards is logged');

-- =====================================================================
-- lost › report lost, alert the office, reissue
-- =====================================================================
select tests.login('parent_a1', 'aal1');
select throws_ok($$ select public.report_id_card_lost(tests.uid('student_a2')) $$, 'PT403', 'not_allowed', 'lost › a parent cannot report another family''s child''s card');
select throws_ok($$ select public.report_id_card_lost(tests.uid('student_b1')) $$, 'PT403', 'not_allowed', 'lost › nor a child at another school');
select is((public.report_id_card_lost(tests.uid('student_a1'), 'Lost on the bus') ->> 'already')::boolean, false, 'lost › a parent reports their child''s card lost');
select is((public.report_id_card_lost(tests.uid('student_a1')) ->> 'already')::boolean, true, 'lost: a second report answers with the open one');
select ok((public.family_id_cards() -> 0 -> 'lost_report') is not null, 'lost: the family card shows it was reported');
:postgres
select is((select count(*)::int from public.notifications where kind = 'id_card_lost' and user_id = tests.uid('admin_a')), 1, 'lost › the school admin is alerted once');
select is((select link from public.notifications where kind = 'id_card_lost' and user_id = tests.uid('admin_a')), '/school-setup?section=lost', 'lost: the alert opens Lost cards in School setup');
select is((select count(*)::int from public.notifications where kind = 'id_card_lost' and user_id in (tests.uid('admin_b'), tests.uid('teacher_a1'), tests.uid('parent_a2'))), 0,
  'lost › nobody else is alerted (not another school, not teachers, not other parents)');
select ok(exists (select 1 from public.audit_log where table_name = 'id_card_reports' and actor_user_id = tests.uid('parent_a1') and action = 'create'), 'lost › the report is logged');
select tests.login('student_a1', 'aal1');
select is((select count(*)::int from public.id_card_reports), 1, 'lost: the student sees the report');
select tests.login('parent_a2', 'aal1');
select is((select count(*)::int from public.id_card_reports), 0, 'lost › another family sees none');
select tests.login('admin_b');
select is((select count(*)::int from public.id_card_reports), 0, 'lost › another school''s admin sees none');
select throws_ok($$ select public.admin_id_card_reports(tests.uid('school_a')) $$, 'PT403', 'not_allowed', 'lost › nor lists them');
select tests.login('teacher_a1');
select throws_ok($$ select public.admin_id_card_reports(tests.uid('school_a')) $$, 'PT403', 'not_allowed', 'lost: a teacher cannot list lost cards');
select tests.login('admin_a');
select is(jsonb_array_length(public.admin_id_card_reports(tests.uid('school_a'))), 1, 'lost › the admin lists the lost card');
select is((public.admin_id_card_reports(tests.uid('school_a')) -> 0 ->> 'first_name'), 'Sasha', 'lost: with the student''s name');
:anon
select throws_ok($$ select public.report_id_card_lost(tests.uid('student_a1')) $$, '42501', null, 'lost › signed out, nothing can be reported');

-- Reissue
select tests.login('teacher_a1');
select throws_ok($$ select public.reissue_student_id_code(tests.uid('student_a1'), 'Card lost') $$, 'PT403', 'not_allowed', 'reissue › a teacher cannot reissue');
select tests.login('admin_b');
select throws_ok($$ select public.reissue_student_id_code(tests.uid('student_a1'), 'Card lost') $$, 'PT403', 'not_allowed', 'reissue › another school''s admin cannot');
select tests.login('parent_a1', 'aal1');
select throws_ok($$ select public.reissue_student_id_code(tests.uid('student_a1'), 'Card lost') $$, 'PT403', 'not_allowed', 'reissue › a parent cannot');
select tests.login('admin_a', 'aal1');
select throws_ok($$ select public.reissue_student_id_code(tests.uid('student_a1'), 'Card lost') $$, 'PT403', 'not_allowed', 'reissue: not without the authenticator sign-in');
select tests.login('admin_a');
select throws_ok($$ select public.reissue_student_id_code(tests.uid('student_a1'), 'x') $$, 'PT400', 'invalid_input', 'reissue: a reason is needed');
insert into lr values ('new', public.reissue_student_id_code(tests.uid('student_a1'), 'Card lost on the bus'));
select isnt((select r ->> 'code' from lr where which = 'new'), pg_temp.code('sasha_id'), 'reissue › the admin gets a new code');
select is((select (r ->> 'version')::int from lr where which = 'new'), 2, 'reissue: the card is now version 2');
select tests.login('teacher_a1');
select is((public.lookup_student_id_code(pg_temp.code('sasha_id')) ->> 'found')::boolean, false, 'reissue › the old code stops working at once');
select is((public.lookup_student_id_code(pg_temp.code('sasha_id')) ->> 'reason'), 'replaced', 'reissue: the check says the card was replaced');
select is((public.lookup_student_id_code((select r ->> 'code' from lr where which = 'new')) ->> 'first_name'), 'Sasha', 'reissue › the new code works');
select tests.login('teacher_b');
select is((public.lookup_student_id_code(pg_temp.code('sasha_id')) ->> 'reason'), 'no_match', 'reissue: another school is not told the card was replaced');
select tests.login('student_a1', 'aal1');
select is((public.my_student_id_code() ->> 'code'), (select r ->> 'code' from lr where which = 'new'), 'reissue › the student''s card shows the new code');
:postgres
select is((select status from public.id_card_reports where student_id = tests.uid('student_a1')), 'reissued', 'reissue › the lost-card report is closed as reissued');
select ok(exists (select 1 from public.audit_log where table_name = 'student_id_codes' and action = 'update' and actor_user_id = tests.uid('admin_a')
                    and note like '%Card lost on the bus%'), 'reissue › the reissue and its reason are logged');
select is((select count(*)::int from public.audit_log where (coalesce(new_data::text, '') || coalesce(old_data::text, '') || coalesce(note, ''))
            like '%' || (select r ->> 'code' from lr where which = 'new') || '%'), 0, 'reissue: the new code is not in the audit log either');
select is((select count(*)::int from public.notifications where kind = 'id_card_reissued' and user_id = tests.uid('student_a1')), 1, 'reissue: the student is told');
select is((select count(*)::int from private.retired_id_codes where code_hash = encode(extensions.digest(pg_temp.code('sasha_id'), 'sha256'), 'hex')), 1,
  'reissue: only a hash of the old code is kept');

-- Card found: the admin closes a report without a new code.
select tests.login('student_a1', 'aal1');
select is((public.report_id_card_lost(tests.uid('student_a1')) ->> 'already')::boolean, false, 'lost › the student can report their own card lost');
:postgres
select id as rep from public.id_card_reports where student_id = tests.uid('student_a1') and status = 'open' \gset
select tests.login('teacher_a1');
select throws_ok(format($$ select public.close_id_card_report(%L) $$, :'rep'), 'PT403', 'not_allowed', 'lost: a teacher cannot close a report');
select tests.login('admin_b');
select throws_ok(format($$ select public.close_id_card_report(%L) $$, :'rep'), 'PT403', 'not_allowed', 'lost: another school''s admin cannot close it');
select tests.login('admin_a');
select lives_ok(format($$ select public.close_id_card_report(%L) $$, :'rep'), 'lost › the admin closes it when the card is found');
:postgres
select is((select status from public.id_card_reports where id = :'rep'), 'closed', 'lost: the report is closed');
select is((select version from public.student_id_codes where student_id = tests.uid('student_a1')), 2, 'lost: closing does not change the code');

-- Rate limit: at most 10 reports a day per person.
select tests.login('parent_a1', 'aal1');
select lives_ok($$ select public.report_id_card_lost(tests.uid('student_a1')) from generate_series(1, 8) $$, 'lost: up to 10 reports a day are answered');
select throws_ok($$ select public.report_id_card_lost(tests.uid('student_a1')) $$, 'PT429', 'rate_limited', 'lost › more than 10 reports a day are refused');

-- =====================================================================
-- topics › the admin keeps the PEP, CSEC and CAPE topics
-- =====================================================================
select tests.login('admin_a');
select lives_ok($$ select public.add_revision_topic(tests.uid('school_a'), 'csec', 'Mathematics', 'Algebra') $$, 'topics › the admin adds a CSEC topic');
select throws_ok($$ select public.add_revision_topic(tests.uid('school_a'), 'gcse', 'Mathematics', 'Algebra') $$, 'PT400', 'invalid_input', 'topics: only PEP, CSEC or CAPE');
select throws_ok($$ select public.add_revision_topic(tests.uid('school_a'), 'csec', 'M', 'Algebra') $$, 'PT400', 'invalid_input', 'topics: a subject name is needed');
select lives_ok($$ select public.add_revision_topic(tests.uid('school_a'), 'csec', 'Mathematics', 'Algebra') $$, 'topics: the same topic twice gets its own key');
:postgres
select is((select topic_key from public.revision_topics where school_id = tests.uid('school_a') order by created_at, topic_key limit 1), 'csec-mathematics-algebra',
  'topics: a new topic gets a short key like the old ones');
select is((select count(distinct topic_key)::int from public.revision_topics where school_id = tests.uid('school_a')), 2, 'topics: keys stay unique');
select id as topic from public.revision_topics where topic_key = 'csec-mathematics-algebra' \gset
select tests.login('teacher_a1');
select throws_ok($$ select public.add_revision_topic(tests.uid('school_a'), 'csec', 'Maths', 'Sets') $$, 'PT403', 'not_allowed', 'topics › a teacher cannot add');
select throws_ok(format($$ select public.edit_revision_topic(%L, 'Maths', 'Sets') $$, :'topic'), 'PT403', 'not_allowed', 'topics › nor edit');
select tests.login('admin_b');
select throws_ok($$ select public.add_revision_topic(tests.uid('school_a'), 'csec', 'Maths', 'Sets') $$, 'PT403', 'not_allowed', 'topics › another school''s admin cannot add');
select throws_ok(format($$ select public.remove_revision_topic(%L) $$, :'topic'), 'PT403', 'not_allowed', 'topics › nor remove');
select is((select count(*)::int from public.revision_topics where school_id = tests.uid('school_a')), 0, 'topics › nor read another school''s topics');
select tests.login('parent_a1', 'aal1');
select throws_ok($$ select public.add_revision_topic(tests.uid('school_a'), 'csec', 'Maths', 'Sets') $$, 'PT403', 'not_allowed', 'topics › a parent cannot add');
select is((select count(*)::int from public.revision_topics), 2, 'topics › a parent at the school reads the topics');
select lives_ok($$ select public.set_revision_check(tests.uid('student_a1'), 'csec-mathematics-algebra', true) $$, 'topics › a tick on a database topic works');
select tests.login('parent_b', 'aal1');
select is((select count(*)::int from public.revision_topics), 0, 'topics: a parent at another school reads none');
select tests.login('admin_a');
select lives_ok(format($$ select public.edit_revision_topic(%L, 'Mathematics', 'Algebra and equations') $$, :'topic'), 'topics › the admin edits a topic');
:postgres
select is((select topic_key from public.revision_topics where id = :'topic'), 'csec-mathematics-algebra', 'topics › editing keeps the key ...');
select is((select count(*)::int from public.revision_checks where topic_key = 'csec-mathematics-algebra'), 1, 'topics › ... so the family''s tick stays on it');
select tests.login('admin_a');
select lives_ok(format($$ select public.remove_revision_topic(%L) $$, :'topic'), 'topics › the admin removes a topic');
:postgres
select ok(exists (select 1 from public.audit_log where table_name = 'revision_topics' and action = 'update' and actor_user_id = tests.uid('admin_a')), 'topics › an edit is logged');
select ok(exists (select 1 from public.audit_log where table_name = 'revision_topics' and action = 'delete' and actor_user_id = tests.uid('admin_a')), 'topics: a removal is logged');
:anon
select throws_ok($$ select public.add_revision_topic(tests.uid('school_a'), 'csec', 'Maths', 'Sets') $$, '42501', null, 'topics › signed out, nothing can be added');
:postgres
update public.schools set is_demo = false where id = tests.uid('school_a');
select throws_ok($$ select private.seed_sample_revision_topics(tests.uid('school_a'), tests.uid('admin_a')) $$, 'P0001', null,
  'topics: sample topics are for a demo school only');

-- =====================================================================
-- supplies › the admin edits an item
-- =====================================================================
select tests.login('admin_a');
select lives_ok($$ select public.add_supply_item(tests.uid('school_a'), 7::smallint, 'uniform', 'School shirt (TEST)') $$, 'supplies › the admin adds an item');
:postgres
select id as item from public.supply_items where item = 'School shirt (TEST)' \gset
select tests.login('admin_a');
select lives_ok(format($$ select public.edit_supply_item(%L, 'uniform', 'School blouse (TEST)', 'White, short sleeves') $$, :'item'), 'supplies › the admin edits an item');
select is((select item || ' / ' || detail from public.supply_items where id = :'item'), 'School blouse (TEST) / White, short sleeves', 'supplies: the edit is saved');
select throws_ok(format($$ select public.edit_supply_item(%L, 'shoes', 'School blouse (TEST)') $$, :'item'), 'PT400', 'invalid_input', 'supplies: only uniform, book or stationery');
select throws_ok(format($$ select public.edit_supply_item(%L, 'uniform', 'x') $$, :'item'), 'PT400', 'invalid_input', 'supplies: an item needs a name');
select throws_ok(format($$ update public.supply_items set item = 'Direct' where id = %L $$, :'item'), '42501', null, 'supplies › the list is not edited directly');
select tests.login('teacher_a1');
select throws_ok(format($$ select public.edit_supply_item(%L, 'uniform', 'Teacher edit') $$, :'item'), 'PT403', 'not_allowed', 'supplies › a teacher cannot edit');
select tests.login('admin_b');
select throws_ok(format($$ select public.edit_supply_item(%L, 'uniform', 'Other school') $$, :'item'), 'PT403', 'not_allowed', 'supplies › another school''s admin cannot edit');
select tests.login('parent_a1', 'aal1');
select throws_ok(format($$ select public.edit_supply_item(%L, 'uniform', 'Parent edit') $$, :'item'), 'PT403', 'not_allowed', 'supplies › a parent cannot edit');
:anon
select throws_ok(format($$ select public.edit_supply_item(%L, 'uniform', 'Anon') $$, :'item'), '42501', null, 'supplies › signed out, nothing can be edited');
:postgres
select ok(exists (select 1 from public.audit_log where table_name = 'supply_items' and action = 'update' and actor_user_id = tests.uid('admin_a')), 'supplies › the edit is logged');

select * from finish();
rollback;
