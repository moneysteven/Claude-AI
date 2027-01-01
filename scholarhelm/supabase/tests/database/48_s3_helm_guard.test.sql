-- Test 48: Helm AI, Part 5, safeguarding alerts (owner's all-in-one prompt, Stage 3; Friday 1 January 2027).
-- When someone mentions danger, self-harm or abuse, the Edge Function shows the school's safeguarding
-- contacts and calls helm_safeguarding_alert: the question is kept for the school's admins only, and the
-- designated admin (or every admin, if none is chosen) is notified at once.
begin;
\ir _fixture.sql
select * from no_plan();

select is(has_table_privilege('authenticated', 'public.helm_alerts', 'insert'), false, 'guard › nobody writes alerts directly');
select is(has_function_privilege('anon', 'public.helm_safeguarding_alert(uuid, public.member_role, text, text)', 'execute'), false, 'guard: signed out cannot raise one');

:login('parent_a1');
select throws_ok($$ select public.helm_safeguarding_alert(tests.uid('school_b'), 'parent', 'danger', 'x') $$, 'PT403', 'not_allowed', 'guard: not at another school');
select throws_ok($$ select public.helm_safeguarding_alert(tests.uid('school_a'), 'parent', 'gossip', 'x') $$, 'PT400', 'invalid_input', 'guard: self_harm, abuse or danger only');
select lives_ok($$ select public.helm_safeguarding_alert(tests.uid('school_a'), 'parent', 'abuse', 'Someone is hurting my child') $$, 'guard › a parent''s words raise an alert');
select is_empty($$ select 1 from public.helm_alerts $$, 'guard › RLS: the parent cannot read the alert list');
:postgres
select is((select count(*)::int from public.notifications where kind = 'helm_safeguarding' and user_id = tests.uid('admin_a')), 1, 'guard: no lead chosen, so every admin at the school is told');
select is((select count(*)::int from public.notifications where kind = 'helm_safeguarding' and user_id = tests.uid('admin_b')), 0, 'guard: not another school''s admin');
select is((select link from public.notifications where kind = 'helm_safeguarding' limit 1), '/helm-ai', 'guard: the notification opens the Helm AI screen');

:login('admin_a');
select is((select question from public.helm_alerts), 'Someone is hurting my child', 'guard › the school admin reads what was asked');
select lives_ok($$ select public.helm_alert_handle((select id from public.helm_alerts limit 1)) $$, 'guard: and marks it followed up');
select isnt((select handled_at from public.helm_alerts limit 1), null, 'guard: followed up');
select throws_ok($$ select public.helm_set_safeguarding_lead(tests.uid('school_a'), tests.uid('teacher_a1')) $$, 'PT400', 'invalid_input', 'guard › the lead must be an admin at the school');
select lives_ok($$ select public.helm_set_safeguarding_lead(tests.uid('school_a'), tests.uid('admin_a')) $$, 'guard: the admin chooses the lead');
:login('admin_b');
select is_empty($$ select 1 from public.helm_alerts $$, 'guard › RLS: another school''s admin sees nothing');
select throws_ok($$ select public.helm_set_safeguarding_lead(tests.uid('school_a'), tests.uid('admin_b')) $$, 'PT403', 'not_allowed', 'guard: nor chooses a lead there');
:postgres
select ok((select count(*) from public.audit_log where table_name = 'helm_alerts') >= 2, 'guard › audit: alerts and follow-ups are in the audit log');

select * from finish();
rollback;
