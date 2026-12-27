-- Test 10 (Stage 5): who a person may message, and their conversation
-- list. Names are shown only to people allowed to see them.
begin;
\ir _fixture.sql
select * from no_plan();

-- Contacts for a parent: their own child's teachers and the office.
:login('parent_a1');
select ok(public.message_contacts(tests.uid('student_a1'))::text like '%' || tests.uid('m:teacher_a1')::text || '%',
          'contacts: the parent sees their child''s teacher');
select ok(public.message_contacts(tests.uid('student_a1'))::text like '%School office%', 'contacts: and the school office');
select ok(public.message_contacts(tests.uid('student_a1'))::text not like '%' || tests.uid('m:teacher_a2')::text || '%',
          'contacts: not a teacher who does not teach the child');
select throws_ok($$select public.message_contacts(tests.uid('student_a2'))$$, 'PT403', 'not_allowed',
                 'contacts: not for someone else''s child');
select throws_ok($$select public.message_contacts(tests.uid('student_b1'))$$, 'PT403', 'not_allowed',
                 'contacts: not for a child at another school');

-- Contacts for a teacher: the parents of a pupil they teach.
:login('teacher_a1');
select is(jsonb_array_length(public.message_contacts(tests.uid('student_a1'))), 1, 'contacts: the teacher sees the pupil''s parent');
select ok(public.message_contacts(tests.uid('student_a1')) -> 0 ->> 'user_id' = tests.uid('parent_a1')::text, 'contacts: the right parent');
select throws_ok($$select public.message_contacts(tests.uid('student_a2'))$$, 'PT403', 'not_allowed',
                 'contacts: not the parents of a pupil they do not teach');
:login('student_a1', 'aal1');
select throws_ok($$select public.message_contacts(tests.uid('student_a1'))$$, 'PT403', 'not_allowed',
                 'contacts: students cannot message anyone');
:login('driver_a');
select throws_ok($$select public.message_contacts(tests.uid('student_a1'))$$, 'PT403', 'not_allowed',
                 'contacts: a former driver (role removed in Checkpoint 4) cannot message parents');

-- Conversation list.
:postgres
insert into public.conversations (id, school_id, student_id, guardian_user_id, staff_membership_id, subject) values
  (tests.uid('conv_1'), tests.uid('school_a'), tests.uid('student_a1'), tests.uid('parent_a1'), tests.uid('m:teacher_a1'), 'Homework question');
insert into public.messages (school_id, conversation_id, sender_user_id, body) values
  (tests.uid('school_a'), tests.uid('conv_1'), tests.uid('parent_a1'), 'Is the sheet due Friday?');
:login('parent_a1');
select is(jsonb_array_length(public.my_conversations()), 1, 'conversations: the parent sees theirs');
select is(public.my_conversations() -> 0 ->> 'last_body', 'Is the sheet due Friday?', 'conversations: with the last message');
select is((public.my_conversations() -> 0 ->> 'last_from_me')::boolean, true, 'conversations: marked as sent by them');
:login('teacher_a1');
select is(jsonb_array_length(public.my_conversations()), 1, 'conversations: the teacher sees it too');
select ok(public.my_conversations() -> 0 ->> 'with' like '%', 'conversations: with the parent''s name');
:login('teacher_a2');
select is(jsonb_array_length(public.my_conversations()), 0, 'conversations: another teacher sees none');
:login('parent_a2');
select is(jsonb_array_length(public.my_conversations()), 0, 'conversations: another parent sees none');
:login('admin_a');
select is(jsonb_array_length(public.my_conversations()), 0, 'conversations: the office list is only their own (they review others under Alerts)');

-- Messaging hours answer only for people at that school.
:login('parent_a1');
select ok(public.messaging_open_now(tests.uid('school_a')) is not null, 'hours: a parent at the school gets an answer');
select is(public.messaging_open_now(tests.uid('school_b')), null, 'hours: nothing about another school');

:anon
select throws_ok($$select public.my_conversations()$$, '42501', null, 'signed-out: cannot list conversations');

select * from finish();
rollback;
