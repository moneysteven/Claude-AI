-- Step 4b (docs/PHASES.md): calendar, permission slips, meetings, weekly
-- summary, term report, homework hand-in, staff search, primary schools.
begin;
\ir _fixture.sql
select * from no_plan();

-- =====================================================================
-- calendar › admin adds event and families see it
-- =====================================================================
select tests.login('admin_a');
create temp table cal_ev on commit drop as
  select public.add_calendar_event(tests.uid('school_a'), 'Sports day', '2026-12-17', null, 'sports', 'Wear house colours.') as id;
grant select on cal_ev to public;
select throws_ok(format('select public.add_calendar_event(%L, %L, %L)', tests.uid('school_b'), 'Not mine', '2026-12-17'), 'PT403', null,
  'calendar: an admin cannot add to another school''s calendar');
select throws_ok(format('select public.add_calendar_event(%L, %L, %L, %L)', tests.uid('school_a'), 'Backwards', '2026-12-17', '2026-12-10'), 'PT400', null,
  'calendar: the last day cannot be before the first');
select tests.login('parent_a1');
select ok(public.school_calendar(tests.uid('school_a'), '2026-12-01', '2026-12-31') @> jsonb_build_array(jsonb_build_object('title', 'Sports day', 'kind', 'sports', 'from', '2026-12-17')),
  'calendar › admin adds event and families see it');
select ok(public.school_calendar(tests.uid('school_a'), '2026-12-01', '2026-12-31') @> '[{"title": "Christmas Day", "kind": "holiday"}]',
  'calendar: national holidays are on it');
select ok(public.school_calendar(tests.uid('school_a'), '2026-12-01', '2026-12-31') @> '[{"title": "Term 1 ends", "kind": "term", "from": "2026-12-18"}]',
  'calendar: term dates are on it');
select throws_ok(format('select public.add_calendar_event(%L, %L, %L)', tests.uid('school_a'), 'Parent event', '2026-12-17'), 'PT403', null,
  'calendar: a parent cannot add events');
select throws_ok(format('select public.remove_calendar_event(%L)', (select id from cal_ev)), 'PT403', null, 'calendar: a parent cannot remove events');
select tests.login('student_a1');
select ok(public.school_calendar(tests.uid('school_a'), '2026-12-01', '2026-12-31') @> '[{"title": "Sports day"}]', 'calendar: students see it');
select tests.login('parent_b');
select throws_ok(format('select public.school_calendar(%L, %L, %L)', tests.uid('school_a'), '2026-12-01', '2026-12-31'), 'PT403', null,
  'calendar: another school''s family cannot read it');
select throws_ok(format('select public.school_calendar(%L, %L, %L)', tests.uid('school_b'), '2026-01-01', '2026-12-31'), 'PT400', null,
  'calendar: one month at a time');
select tests.login('admin_a');
select lives_ok(format('select public.remove_calendar_event(%L)', (select id from cal_ev)), 'calendar: the admin removes an event');
select ok(not (public.school_calendar(tests.uid('school_a'), '2026-12-01', '2026-12-31') @> '[{"title": "Sports day"}]'), 'calendar: a removed event is gone');
reset role;
select ok(exists (select 1 from public.audit_log where table_name = 'calendar_events' and note = 'Calendar event removed'), 'calendar: changes are in the audit log');

select * from finish();
rollback;
