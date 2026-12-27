-- Test 06: messaging stays between a parent and their child's staff,
-- inside school hours, with moderation; emergency broadcasts reach the
-- right people; soft delete can be undone; cross-school tampering fails.
begin;
\ir _fixture.sql
select * from no_plan();

-- ---------------------------------------------------------------
-- Messaging
-- ---------------------------------------------------------------
:login('parent_a1');
select throws_ok($$select public.start_conversation(tests.uid('student_a1'), 'Homework', 'Question about homework', tests.uid('m:teacher_a1'))$$,
                 'PT403', 'outside_school_hours', 'messaging: closed until the school sets its hours');

:postgres
update public.school_settings set messaging_opens = '00:00', messaging_closes = '23:59:59', messaging_weekdays = '{1,2,3,4,5,6,7}'
 where school_id = tests.uid('school_a');

:login('parent_a1');
create temp table conv on commit drop as
  select public.start_conversation(tests.uid('student_a1'), 'Homework', 'Question about the maths homework.', tests.uid('m:teacher_a1')) as id;
select isnt((select id from conv), null, 'parent: can message their child''s teacher in school hours');
select throws_ok($$select public.start_conversation(tests.uid('student_a1'), 'Hi', 'Hello', tests.uid('m:teacher_a2'))$$,
                 'PT403', 'not_allowed', 'parent: cannot message a teacher who does not teach their child');
select throws_ok($$select public.start_conversation(tests.uid('student_a2'), 'Hi', 'Hello', tests.uid('m:teacher_a2'))$$,
                 'PT403', 'not_allowed', 'parent: cannot start a conversation about someone else''s child');
select throws_ok($$select public.start_conversation(tests.uid('student_a1'), 'Hi', '   ', tests.uid('m:teacher_a1'))$$,
                 'PT400', 'invalid_input', 'parent: an empty message is refused');

:login('parent_a2');
select is_empty('select 1 from public.conversations', 'another parent: cannot see the conversation');
select is_empty('select 1 from public.messages', 'another parent: cannot see the messages');
select throws_ok($$select public.send_message((select id from conv), 'Butting in')$$, 'PT403', 'not_allowed',
                 'another parent: cannot post into the conversation');
:login('teacher_a2');
select is_empty('select 1 from public.messages', 'another teacher: cannot see the messages');

:login('teacher_a1');
select is((select count(*)::int from public.messages), 1, 'the teacher: sees the parent''s message');
create temp table reply on commit drop as select public.send_message((select id from conv), 'Page 12, questions 1 to 5.') as id;
:postgres
select is((select count(*)::int from public.notifications where user_id = tests.uid('parent_a1') and kind = 'message'), 1,
          'parent: told there is a reply');

-- Report and moderation.
:login('parent_a1');
select isnt(public.report_message((select id from reply), 'This is not appropriate.'), null, 'parent: can report a message');
select throws_ok($$select public.report_message((select id from reply), 'Again please.')$$, 'PT409', 'conflict',
                 'parent: the same message cannot be reported twice by the same person');
select throws_ok($$select public.moderate_message((select id from reply), true, 'Hide it')$$, 'PT403', 'not_allowed',
                 'parent: cannot hide messages');
:postgres
select is((select count(*)::int from public.notifications where kind = 'message_reported' and user_id = tests.uid('admin_a')), 1,
          'admin: told a message was reported');

:login('admin_a');
select lives_ok($$select public.moderate_message((select id from reply), true, 'Reported by parent; under review')$$, 'admin: can hide a message');
:login('parent_a1');
select results_eq($$select body from public.messages where id = (select id from reply)$$, $$values ('[Hidden by the school]'::text)$$,
                  'parent: a hidden message shows only "[Hidden by the school]"');
select is_empty('select 1 from public.hidden_message_bodies', 'parent: cannot read the hidden original');
:login('admin_a');
select results_eq($$select original_body from public.hidden_message_bodies where message_id = (select id from reply)$$,
                  $$values ('Page 12, questions 1 to 5.'::text)$$, 'admin: the original is kept for the record');
select lives_ok($$select public.moderate_message((select id from reply), false, 'Reviewed; fine')$$, 'admin: can unhide');
select results_eq($$select body from public.messages where id = (select id from reply)$$, $$values ('Page 12, questions 1 to 5.'::text)$$,
                  'unhide: the original text comes back');

-- Students never message adults.
:login('student_a1', 'aal1');
select throws_ok($$select public.send_message((select id from conv), 'Hi')$$, 'PT403', 'not_allowed',
                 'student: cannot post into their parent''s conversation');

-- ---------------------------------------------------------------
-- Emergency broadcast
-- ---------------------------------------------------------------
:login('admin_a');
create temp table bc on commit drop as
  select public.send_emergency_broadcast(tests.uid('school_a'), 'weather', 'School closed', 'Closed today because of heavy rain.') as r;
select is((select (r ->> 'recipients')::int from bc), 7,
          'broadcast: reaches every active parent and staff member of the school (7 people; the Bus Driver role was removed in Checkpoint 4)');
:postgres
select is((select count(*)::int from public.broadcast_receipts where broadcast_id = (select (r ->> 'broadcast_id')::uuid from bc)
            and user_id in (tests.uid('parent_b'), tests.uid('admin_b'), tests.uid('student_a1'))), 0,
          'broadcast: nobody from another school and no students');

:login('parent_a1');
select lives_ok($$select public.mark_broadcast_seen((select (r ->> 'broadcast_id')::uuid from bc))$$, 'parent: marks it seen');
select throws_ok($$select public.broadcast_status((select (r ->> 'broadcast_id')::uuid from bc))$$, 'PT403', 'not_allowed',
                 'parent: cannot see who has read it');
:login('parent_b');
select throws_ok($$select public.mark_broadcast_seen((select (r ->> 'broadcast_id')::uuid from bc))$$, 'PT404', 'not_found',
                 'parent of another school: has no copy to mark');
:login('admin_a');
select is(public.broadcast_status((select (r ->> 'broadcast_id')::uuid from bc)) ->> 'seen', '1', 'admin: sees 1 of 9 have read it');

select lives_ok($$select public.send_emergency_broadcast(tests.uid('school_a'), 'other', 'Update ' || g, 'Update number ' || g) from generate_series(2, 5) g$$,
                'broadcast: 5 in one hour are allowed');
select throws_ok($$select public.send_emergency_broadcast(tests.uid('school_a'), 'other', 'Sixth', 'One too many.')$$, 'PT429', 'rate_limited',
                 'broadcast: a 6th in the same hour is refused (stops a stolen account flooding parents)');

-- ---------------------------------------------------------------
-- Soft delete and restore
-- ---------------------------------------------------------------
:login('teacher_a1');
select throws_ok($$select public.soft_delete('notices', tests.uid('notice_parents_a'), 'Remove it')$$, 'PT403', 'not_allowed',
                 'teacher: cannot delete school records');
:login('admin_a');
select throws_ok($$select public.soft_delete('audit_log', gen_random_uuid(), 'Cover my tracks')$$, 'PT400', 'invalid_input',
                 'admin: the audit log cannot be deleted through soft delete');
select lives_ok($$select public.soft_delete('notices', tests.uid('notice_parents_a'), 'Posted by mistake')$$, 'admin: can delete a notice');
:login('parent_a1');
select is_empty($$select 1 from public.notices where id = tests.uid('notice_parents_a')$$, 'parent: the deleted notice disappears');
:login('admin_a');
select lives_ok($$select public.restore('notices', tests.uid('notice_parents_a'))$$, 'admin: can restore it within 30 days');
:login('parent_a1');
select isnt_empty($$select 1 from public.notices where id = tests.uid('notice_parents_a')$$, 'parent: the restored notice is back');
:postgres
update public.notices set deleted_at = now() - interval '31 days' where id = tests.uid('notice_staff_a');
:login('admin_a');
select throws_ok($$select public.restore('notices', tests.uid('notice_staff_a'))$$, 'PT403', 'not_allowed',
                 'admin: cannot restore after the 30-day window');
:postgres
select private.purge_soft_deleted();
select is((select count(*)::int from public.notices where id = tests.uid('notice_staff_a')), 0,
          'nightly clean-up: a record deleted over 30 days ago is permanently removed');
select is((select count(*)::int from public.notices where id = tests.uid('notice_parents_a')), 1,
          'nightly clean-up: records not deleted are untouched');

-- ---------------------------------------------------------------
-- Cross-school tampering: school B accounts using school A ids
-- ---------------------------------------------------------------
:login('admin_b');
select throws_ok($$select public.send_emergency_broadcast(tests.uid('school_a'), 'lockdown', 'Fake', 'Fake lockdown')$$, 'PT403', 'not_allowed',
                 'admin of school B: cannot broadcast to school A');
select throws_ok($$select public.admin_change_mark(tests.uid('mark_a1'), 1, 'Tamper', 1)$$, 'PT403', 'not_allowed',
                 'admin of school B: cannot change a school A mark');
select throws_ok($$select public.soft_delete('students', tests.uid('student_a1'), 'Tamper')$$, 'PT403', 'not_allowed',
                 'admin of school B: cannot delete a school A student');
select throws_ok($$select public.moderate_message((select id from reply), true, 'Tamper')$$, 'PT403', 'not_allowed',
                 'admin of school B: cannot moderate school A messages');
select tests.count_visible('admin_b', tests.uid('school_a'));
:postgres
select is((select count(*)::int from tests.findings where who = 'admin_b' and rows_seen > 0 and table_name <> 'privacy_notices'), 0,
          'admin of school B: sees no rows of school A in any table');
:login('teacher_b');
select throws_ok($$select public.submit_register(tests.uid('class_7a'), '2026-12-01', '[]')$$, 'PT403', 'not_allowed',
                 'teacher of school B: cannot take a school A register');
select throws_ok($$select public.review_absence_note(gen_random_uuid(), true)$$, 'PT403', null,
                 'teacher of school B: cannot review an absence note that is not theirs');
:login('parent_b');
select throws_ok($$select public.submit_absence_note(tests.uid('student_a1'), current_date, current_date, 'Tamper')$$, 'PT403', 'not_allowed',
                 'parent of school B: cannot send an absence note for a school A child');
select throws_ok($$select public.start_conversation(tests.uid('student_a1'), 'Hi', 'Hello', tests.uid('m:teacher_a1'))$$, 'PT403', 'not_allowed',
                 'parent of school B: cannot message a school A teacher');

select * from finish();
rollback;
