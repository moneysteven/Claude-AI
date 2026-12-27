-- Test 11 (Stage 5e): fees at the office, the admin's Alerts list and
-- the People directory. Who may do what, and what each person sees.
begin;
\ir _fixture.sql
select * from no_plan();

-- ---------------------------------------------------------------
-- Fees
-- ---------------------------------------------------------------
:login('teacher_a1');
select throws_ok($$select public.create_fee_item(tests.uid('school_a'), 'Lab fee', 2000, 7::smallint)$$, 'PT403', 'not_allowed',
                 'fees: a teacher cannot create a fee');
:login('admin_a', 'aal1');
select throws_ok($$select public.create_fee_item(tests.uid('school_a'), 'Lab fee', 2000, 7::smallint)$$, 'PT403', 'not_allowed',
                 'fees: the admin needs the authenticator code');
:login('admin_b');
select throws_ok($$select public.create_fee_item(tests.uid('school_a'), 'Lab fee', 2000, 7::smallint)$$, 'PT403', 'not_allowed',
                 'fees: not at another school');
:login('admin_a');
select throws_ok($$select public.create_fee_item(tests.uid('school_a'), 'Lab fee', 0, 7::smallint)$$, 'PT400', 'invalid_input',
                 'fees: the amount must be above zero');
select throws_ok($$select public.create_fee_item(tests.uid('school_a'), 'Lab fee', 2000, 14::smallint)$$, 'PT400', 'invalid_input',
                 'fees: grade 1 to 13 only');
select is((public.create_fee_item(tests.uid('school_a'), 'Lab fee', 2000, 7::smallint, '2027-01-15') ->> 'charged')::int, 13,
          'fees: charged to every enrolled grade 7 pupil (13)');
select is((select count(*)::int from public.fee_charges where student_id = tests.uid('student_a2')), 0,
          'fees: a grade 8 pupil is not charged a grade 7 fee');

-- Recording payments
select throws_ok($$select public.record_payment(tests.uid('student_a1'), 500, 'online', 'R-1001', (now() at time zone 'America/Jamaica')::date)$$,
                 'PT403', 'feature_off', 'payments: online payment is switched off');
select throws_ok($$select public.record_payment(tests.uid('student_a1'), 500, 'cash', 'R-1001', (now() at time zone 'America/Jamaica')::date + 1)$$,
                 'PT400', 'invalid_input', 'payments: not dated in the future');
select throws_ok($$select public.record_payment(tests.uid('student_a1'), 500, 'cash', 'bad receipt!', (now() at time zone 'America/Jamaica')::date)$$,
                 'PT400', 'invalid_input', 'payments: the receipt number is checked');
select lives_ok($$select public.record_payment(tests.uid('student_a1'), 1500, 'cash', 'r-1001', (now() at time zone 'America/Jamaica')::date)$$,
                'payments: the admin records a cash payment');
select is((select receipt_number from public.payments where student_id = tests.uid('student_a1')), 'R-1001',
          'payments: the receipt number is stored in capitals');
select throws_ok($$select public.record_payment(tests.uid('student_a2'), 100, 'cash', 'R-1001', (now() at time zone 'America/Jamaica')::date)$$,
                 'PT409', 'conflict', 'payments: a receipt number cannot be used twice');
select throws_ok($$select public.record_payment(tests.uid('student_b1'), 100, 'cash', 'R-2001', (now() at time zone 'America/Jamaica')::date)$$,
                 'PT403', 'not_allowed', 'payments: not for a student at another school');
select is((public.fee_statement(tests.uid('student_a1')) ->> 'balance')::numeric, 500.00, 'statement: J$2,000 charged less J$1,500 paid');
select is((public.fee_overview(tests.uid('school_a')) -> 'totals' ->> 'owing_students')::int, 13, 'overview: 13 pupils still owe');
select is(jsonb_array_length(public.fee_overview(tests.uid('school_a'), 'Sasha') -> 'students'), 1, 'overview: search by name');

-- The parent is told, and sees their own child's statement only.
:login('parent_a1');
select ok(exists (select 1 from public.notifications where kind = 'payment_recorded'), 'payments: the parent is told');
select is((public.fee_statement(tests.uid('student_a1')) ->> 'paid')::numeric, 1500.00, 'statement: the parent sees what was paid');
select throws_ok($$select public.fee_statement(tests.uid('student_a2'))$$, 'PT403', 'not_allowed',
                 'statement: not for someone else''s child');
select throws_ok($$select public.fee_overview(tests.uid('school_a'))$$, 'PT403', 'not_allowed', 'overview: not for parents');
select throws_ok($$select public.record_payment(tests.uid('student_a1'), 100, 'cash', 'R-3001', (now() at time zone 'America/Jamaica')::date)$$,
                 'PT403', 'not_allowed', 'payments: a parent cannot record a payment');

-- A fees clerk records payments but cannot void them or set fees.
:postgres
update public.memberships set capabilities = '{fees_clerk}' where id = tests.uid('m:teacher_a2');
:login('teacher_a2');
select lives_ok($$select public.record_payment(tests.uid('pupil_a1'), 2000, 'bank_transfer', 'R-1002', (now() at time zone 'America/Jamaica')::date)$$,
                'clerk: records a payment');
select ok((public.fee_overview(tests.uid('school_a')) -> 'totals' ->> 'paid')::numeric = 3500, 'clerk: sees the overview');
select throws_ok($$select public.void_payment((select id from public.payments where receipt_number = 'R-1002'), 'Typed wrong')$$,
                 'PT403', 'not_allowed', 'clerk: cannot void a payment');
select throws_ok($$select public.create_fee_item(tests.uid('school_a'), 'Trip', 500)$$, 'PT403', 'not_allowed',
                 'clerk: cannot set a fee');
:login('teacher_a2', 'aal1');
select throws_ok($$select public.fee_overview(tests.uid('school_a'))$$, 'PT403', 'not_allowed',
                 'clerk: needs the authenticator code');

-- Voiding
:login('admin_a');
select throws_ok($$select public.void_payment((select id from public.payments where receipt_number = 'R-1002'), 'x')$$,
                 'PT400', 'invalid_input', 'void: a reason is needed');
select lives_ok($$select public.void_payment((select id from public.payments where receipt_number = 'R-1002'), 'Typed the wrong pupil')$$,
                'void: the admin voids a payment with a reason');
select throws_ok($$select public.void_payment((select id from public.payments where receipt_number = 'R-1002'), 'Again')$$,
                 'PT409', 'conflict', 'void: only once');
select is((public.fee_statement(tests.uid('pupil_a1')) ->> 'paid')::numeric, 0::numeric, 'void: a voided payment does not count');
select ok((public.fee_statement(tests.uid('pupil_a1')) -> 'payments' -> 0 ->> 'voided')::boolean, 'void: but it stays on record');

-- ---------------------------------------------------------------
-- Alerts list
-- ---------------------------------------------------------------
select ok(jsonb_typeof(public.admin_alerts(tests.uid('school_a')) -> 'sos') = 'array', 'alerts: the admin gets the list (the SOS list stays empty: Bus SOS went with the Bus Driver role)');
select ok(jsonb_array_length(public.admin_alerts(tests.uid('school_a')) -> 'incidents') >= 0, 'alerts: incidents are included');
select throws_ok($$select public.admin_alerts(tests.uid('school_b'))$$, 'PT403', 'not_allowed', 'alerts: not another school');
:login('teacher_a1');
select throws_ok($$select public.admin_alerts(tests.uid('school_a'))$$, 'PT403', 'not_allowed', 'alerts: not for teachers');

-- A reported message appears, and moderating it clears it.
:postgres
insert into public.conversations (id, school_id, student_id, guardian_user_id, staff_membership_id, subject) values
  (tests.uid('conv_11'), tests.uid('school_a'), tests.uid('student_a1'), tests.uid('parent_a1'), tests.uid('m:teacher_a1'), 'Test');
insert into public.messages (id, school_id, conversation_id, sender_user_id, body) values
  (tests.uid('msg_11'), tests.uid('school_a'), tests.uid('conv_11'), tests.uid('parent_a1'), 'Rude words here');
insert into public.message_reports (school_id, message_id, reported_by, reason) values
  (tests.uid('school_a'), tests.uid('msg_11'), tests.uid('teacher_a1'), 'Rude to staff');
:login('admin_a');
select is(public.admin_alerts(tests.uid('school_a')) -> 'reports' -> 0 ->> 'body', 'Rude words here', 'alerts: a reported message is listed');
select lives_ok($$select public.moderate_message(tests.uid('msg_11'), true, 'Breaks the school''s rules')$$, 'alerts: the admin hides it');
select is(jsonb_array_length(public.admin_alerts(tests.uid('school_a')) -> 'reports'), 0, 'alerts: and it leaves the list');

-- ---------------------------------------------------------------
-- People directory
-- ---------------------------------------------------------------
select is((select count(*)::int from public.people_directory(tests.uid('school_a'), 'students')), 14, 'people: all 14 students');
select is((select count(*)::int from public.people_directory(tests.uid('school_a'), 'students', 'DHS-0001')), 1, 'people: search by number');
select ok((select count(*) from public.people_directory(tests.uid('school_a'), 'staff')) >= 5, 'people: staff are listed');
select ok(exists (select 1 from public.people_directory(tests.uid('school_a'), 'parents') where detail like '%Sasha%'),
          'people: parents with their children');
select ok(not exists (select 1 from public.people_directory(tests.uid('school_a'), 'students') where name like '%Parentb%'),
          'people: no students from another school');
select throws_ok($$select * from public.people_directory(tests.uid('school_a'), 'everyone')$$, 'PT400', 'invalid_input',
                 'people: only the three lists');
:login('parent_a1');
select throws_ok($$select * from public.people_directory(tests.uid('school_a'), 'students')$$, 'PT403', 'not_allowed',
                 'people: not for parents');

-- my_pupils: a teacher sees only the pupils they teach.
:login('teacher_a1');
select is((select count(*)::int from public.my_pupils()), 13, 'pupils: the 7A teacher sees 13 pupils');
select ok(not exists (select 1 from public.my_pupils() where student_id = tests.uid('student_a2')), 'pupils: not 8B');
:login('parent_a1');
select is((select count(*)::int from public.my_pupils()), 0, 'pupils: none for a parent');

-- Signed out: nothing.
:anon
select throws_ok($$select public.fee_statement(tests.uid('student_a1'))$$, '42501', null, 'signed out: no statement');

select * from finish();
rollback;
