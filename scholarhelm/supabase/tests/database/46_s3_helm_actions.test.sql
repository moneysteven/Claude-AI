-- Test 46: Helm AI, Part 3, actions (owner's all-in-one prompt, Stage 3; Friday 1 January 2027).
-- An action is stored pending; only its owner can take it, once, before it expires; Helm AI's own
-- rules (role at the school, under 13, switched off) are checked at propose and again at Confirm;
-- reminders are the person's own; due reminders become the person's own notification.
begin;
\ir _fixture.sql
select * from no_plan();

select is(has_table_privilege('authenticated', 'public.helm_actions', 'insert'), false, 'actions › nobody writes actions directly');
select is(has_table_privilege('authenticated', 'public.helm_reminders', 'update'), false, 'actions: nor reminders');
select is(has_function_privilege('anon', 'public.helm_action_propose(uuid, public.member_role, text, text, text, jsonb, jsonb)', 'execute'), false, 'actions: signed out cannot propose');
select is(has_function_privilege('authenticated', 'private.helm_send_due_reminders()', 'execute'), false, 'actions: the reminder sender is server-only');
select ok(exists (select 1 from cron.job where jobname = 'scholarhelm-helm-reminders'), 'actions: due reminders are sent every five minutes');

-- ---------------------------------------------------------------------
-- propose, take, finish, cancel
-- ---------------------------------------------------------------------
:login('parent_a1');
select throws_ok($$ select public.helm_action_propose(tests.uid('school_b'), 'parent', 'absence_note', 'low', 'Note', '[]', '{}') $$, 'PT403', 'not_allowed',
  'actions › propose: not at another school');
select throws_ok($$ select public.helm_action_propose(tests.uid('school_a'), 'teacher', 'merit', 'low', 'Merit', '[]', '{}') $$, 'PT403', 'not_allowed',
  'actions: not in a role they do not hold');
select throws_ok($$ select public.helm_action_propose(tests.uid('school_a'), 'parent', 'Bad Tool!', 'low', 'x', '[]', '{}') $$, 'PT400', 'invalid_input',
  'actions: the tool name is checked');
select throws_ok($$ select public.helm_action_propose(tests.uid('school_a'), 'parent', 'absence_note', 'extreme', 'x', '[]', '{}') $$, 'PT400', 'invalid_input',
  'actions: the risk is low or high');
select throws_ok($$ select public.helm_action_propose(tests.uid('school_a'), 'parent', 'absence_note', 'low', 'x', '{}', '{}') $$, 'PT400', 'invalid_input',
  'actions: the summary is a list');
create temp table t_a (id uuid) on commit drop;
grant all on t_a to authenticated;
insert into t_a select (public.helm_action_propose(tests.uid('school_a'), 'parent', 'absence_note', 'low', 'Absence note for Sasha',
  '["Friday 1 January 2027"]', '{"student_id": "x"}') ->> 'id')::uuid;
select is((select status from public.helm_actions where id = (select id from t_a)), 'pending', 'actions: stored, pending');
select ok((select expires_at between now() + interval '14 minutes' and now() + interval '16 minutes' from public.helm_actions where id = (select id from t_a)),
  'actions: it waits 15 minutes');
:login('parent_a2');
select is_empty($$ select 1 from public.helm_actions $$, 'actions › RLS: another parent cannot see it');
select throws_ok($$ select public.helm_action_take((select id from t_a)) $$, 'PT404', 'not_found', 'actions: nor confirm it');
select throws_ok($$ select public.helm_action_cancel((select id from t_a)) $$, 'PT404', 'not_found', 'actions: nor cancel it');
:login('parent_a1');
select is((public.helm_action_take((select id from t_a))) ->> 'tool', 'absence_note', 'actions › take: the owner confirms it, and gets what was stored');
select is((select status from public.helm_actions where id = (select id from t_a)), 'running', 'actions: now running');
select throws_ok($$ select public.helm_action_take((select id from t_a)) $$, 'PT400', 'invalid_input', 'actions: a second Confirm is refused');
select lives_ok($$ select public.helm_action_finish((select id from t_a), true, '{"text": "Absence note sent", "at": "8:02 am"}') $$, 'actions › finish: the receipt is kept');
select is((select receipt ->> 'text' from public.helm_actions where id = (select id from t_a)), 'Absence note sent', 'actions: the receipt');
select throws_ok($$ select public.helm_action_finish((select id from t_a), true, null) $$, 'PT404', 'not_found', 'actions: finished only once');

-- Cancel, and expiry.
truncate t_a;
insert into t_a select (public.helm_action_propose(tests.uid('school_a'), 'parent', 'reminder', 'low', 'Reminder', '[]', '{}') ->> 'id')::uuid;
select lives_ok($$ select public.helm_action_cancel((select id from t_a)) $$, 'actions › cancel');
select throws_ok($$ select public.helm_action_take((select id from t_a)) $$, 'PT400', 'invalid_input', 'actions: a cancelled action cannot be confirmed');
truncate t_a;
insert into t_a select (public.helm_action_propose(tests.uid('school_a'), 'parent', 'reminder', 'low', 'Reminder', '[]', '{}') ->> 'id')::uuid;
:postgres
update public.helm_actions set expires_at = now() - interval '1 minute' where id = (select id from t_a);
select ok((select count(*) from public.audit_log where table_name = 'helm_actions') >= 3, 'actions › audit: every change is in the audit log');
:login('parent_a1');
select throws_ok($$ select public.helm_action_take((select id from t_a)) $$, 'PT400', 'invalid_input', 'actions › expiry: after 15 minutes it cannot be confirmed');

-- Helm AI switched off for the role after the card was shown: Confirm is refused.
truncate t_a;
insert into t_a select (public.helm_action_propose(tests.uid('school_a'), 'parent', 'reminder', 'low', 'Reminder', '[]', '{}') ->> 'id')::uuid;
:postgres
insert into public.helm_settings (school_id, parent_on) values (tests.uid('school_a'), false)
  on conflict (school_id) do update set parent_on = false;
:login('parent_a1');
select throws_ok($$ select public.helm_action_take((select id from t_a)) $$, 'PT403', 'feature_off', 'actions: switched off since, so Confirm is refused');
:postgres
update public.helm_settings set parent_on = true where school_id = tests.uid('school_a');

-- A student under 13 cannot propose at all.
:login('student_a1');
select throws_ok($$ select public.helm_action_propose(tests.uid('school_a'), 'student', 'reminder', 'low', 'Reminder', '[]', '{}') $$, 'PT403', 'feature_off',
  'actions: a student under 13 (or with no date of birth) cannot use actions');

-- ---------------------------------------------------------------------
-- reminders
-- ---------------------------------------------------------------------
:login('parent_a1');
select is((public.helm_reminder_add(tests.uid('school_a'), 'reminder', 'Pay the auxiliary fee', now() + interval '2 days')) ->> 'title', 'Pay the auxiliary fee',
  'reminders › add: the person''s own reminder');
select throws_ok($$ select public.helm_reminder_add(tests.uid('school_b'), 'reminder', 'x', now() + interval '1 day') $$, 'PT403', 'not_allowed', 'reminders: only at their own school');
select throws_ok($$ select public.helm_reminder_add(tests.uid('school_a'), 'reminder', 'x', now() + interval '500 days') $$, 'PT400', 'invalid_input', 'reminders: within a year');
select throws_ok($$ select public.helm_reminder_add(tests.uid('school_a'), 'alarm', 'x', now() + interval '1 day') $$, 'PT400', 'invalid_input', 'reminders: reminder, planner or study');
select is((select count(*)::int from public.helm_reminders), 1, 'reminders: the parent reads their own');
:login('parent_a2');
select is((select count(*)::int from public.helm_reminders), 0, 'reminders › RLS: nobody else reads them');
select throws_ok($$ select public.helm_reminder_set((select id from public.helm_reminders limit 1), true) $$, 'PT404', 'not_found', 'reminders: nor ticks them');
:postgres
update public.helm_reminders set due_at = now() - interval '1 minute' where user_id = tests.uid('parent_a1');
select is(private.helm_send_due_reminders(), 1, 'reminders › due: one notification');
select is((select title || ': ' || body from public.notifications where user_id = tests.uid('parent_a1') and kind = 'helm_reminder'), 'Reminder: Pay the auxiliary fee',
  'reminders: to the person who set it');
select is(private.helm_send_due_reminders(), 0, 'reminders: sent once');

select * from finish();
rollback;
