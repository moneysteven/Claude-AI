# Check results (step 1 check script)

Written 2026-12-15 17:48 UTC from commit 4f78011 with 11 uncommitted change(s). How to read it: `docs/CHECKS.md`.
Screenshots are not committed; they are kept with the test run (`app/check-results/audit/shots/`, made with `AUDIT_SHOTS=1`).

## audit-all, in each of the six projects

| Test | small phone day | small phone night | phone day | phone night | computer day | computer night |
|---|---|---|---|---|---|---|
| audit-all › every screen | pass | pass | pass | pass | pass | pass |
| audit-all › no console errors | pass | pass | pass | pass | pass | pass |
| audit-all › no sideways scroll | pass | pass | pass | pass | pass | pass |
| audit-all › tap targets 44px | pass | pass | pass | pass | pass | pass |
| audit-all › input text 16px | pass | pass | pass | pass | pass | pass |
| audit-all › contrast AA | pass | pass | pass | pass | pass | pass |
| audit-all › keyboard focus visible | pass | pass | pass | pass | pass | pass |
| audit-all › every button and link has a name | pass | pass | pass | pass | pass | pass |
| audit-all › demo label on every screen | pass | pass | pass | pass | pass | pass |
| audit-all › open time under 1.5s | FAIL | FAIL | FAIL | FAIL | FAIL | FAIL |

## The other step 1 tests

| Test | Result |
|---|---|
| journeys › sign in and take the register with keyboard only | pass |
| journeys › parent reads marks with keyboard only | pass |
| ui › report button 44px | pass |
| coverage › app code measured | pass |
| coverage › core sql functions at least 90% of statements | pass |
| secret-scan › repository and history clean | pass |
| secret-scan › scanner finds a planted fake key (self-test) | pass |
| secret-scan › allow-list names exactly the two demo values | pass |

## Coverage

- App code (Vitest unit tests, `@vitest/coverage-v8`): statements 15.1% (619 of 4098), branches 14.4%, functions 13.03%, lines 15.08%. The browser tests (Playwright) are not counted in this figure.
- Server code, PL/pgSQL functions (plpgsql_check profiler while the pgTAP tests run): **91.8% of statements** (1113 of 1213) in 135 functions. 0 function(s) are never run by a test.
- Server code, SQL-language functions: the profiler cannot count their statements, so this is **functions called, not coverage**: 18 of 78 are called by name in a test (not called: `rls.is_staff(uuid)`, `rls.can_read_student(uuid)`, `private.soft_delete_table_ok(text)`, `private.is_primary(uuid)`, `rls.is_form_teacher(uuid)`, `private.current_year(uuid)`, `rls.assessment_released(uuid)`, `rls.role_verified(member_role)`, `rls.family_on_bus(uuid)`, `rls.has_cap(uuid,staff_capability)`, `private.distance_m(numeric,numeric,numeric,numeric)`, `private.parish_at(numeric,numeric)`, `rls.is_guardian_of(uuid)`, `rls.can_see_profile(uuid)`, `rls.is_admin(uuid)`, `rls.can_read_class(uuid)`, `rls.my_membership(uuid,member_role)`, `rls.drives_route(uuid)`, `rls.class_of_assessment(uuid)`, `rls.teaches_student(uuid)`, `rls.route_of_trip(uuid)`, `private.merit_label(merit_reason)`, `rls.session_id()`, `private.messaging_open(uuid)`, `private.notify_guardians(uuid,text,text,text,text)`, `rls.class_of_class_subject(uuid)`, `private.route_parishes(uuid)`, `private.can_handle_fees(uuid)`, `rls.drives_bus(uuid)`, `private.point(numeric,numeric)`, `rls.guardian_at_school(uuid)`, `rls.teaches_class(uuid)`, `private.today_jm()`, `rls.in_audience(uuid,audience,uuid)`, `rls.school_of_student(uuid)`, `rls.is_student_self(uuid)`, `private.my_family_students()`, `private.ministry_school_ids()`, `rls.in_class_family(uuid)`, `rls.in_conversation(uuid)`, `private.words_distance(double precision)`, `private.long_date(date)`, `private.request_device()`, `rls.drives_trip(uuid)`, `private.student_name(uuid)`, `private.default_grades(school_type)`, `private.counsellor_key()`, `private.current_term(uuid)`, `rls.family_on_route(uuid)`, `private.student_login_problem(uuid,uuid)`, `rls.on_trusted_phone()`, `private.child_progress(uuid)`, `rls.class_of_student(uuid)`, `private.parish_name(parish)`, `rls.teaches_subject(uuid)`, `rls.aal2()`, `rls.ministry_sees_school(uuid)`, `private.ministry_label(text,uuid)`, `rls.has_role(uuid,member_role[])`, `private.minutes_of(time without time zone)`).

<details><summary>37 PL/pgSQL function(s) below 90% of statements</summary>

| Function | Statements | Run by a test | % |
|---|---|---|---|
| `set_school_pin(uuid,numeric,numeric,text)` | 6 | 4 | 66.7 |
| `private.class_subject_teacher_changed()` | 3 | 2 | 66.7 |
| `rls.uuid_or_null(text)` | 3 | 2 | 66.7 |
| `private.school_grade_defaults()` | 7 | 5 | 71.4 |
| `start_conversation(uuid,text,text,uuid,uuid)` | 18 | 13 | 72.2 |
| `upsert_marks(uuid,jsonb)` | 33 | 24 | 72.7 |
| `start_trip(uuid,uuid)` | 15 | 11 | 73.3 |
| `raise_sos(uuid,numeric,numeric,text,uuid)` | 12 | 9 | 75 |
| `restore(text,uuid)` | 12 | 9 | 75 |
| `remove_class(uuid)` | 8 | 6 | 75 |
| `private.require_signed_in()` | 4 | 3 | 75 |
| `private.request_ip()` | 4 | 3 | 75 |
| `private.block_demo_when_live()` | 4 | 3 | 75 |
| `tick_study_topic(uuid,boolean)` | 13 | 10 | 76.9 |
| `end_trip(uuid)` | 9 | 7 | 77.8 |
| `submit_register(uuid,date,jsonb,register_session,integer,uuid)` | 56 | 44 | 78.6 |
| `give_consent(uuid,uuid,text[])` | 10 | 8 | 80 |
| `rename_class(uuid,text)` | 10 | 8 | 80 |
| `absence_photos_status(uuid)` | 5 | 4 | 80 |
| `ministry_enrolment(text)` | 5 | 4 | 80 |
| `withdraw_consent(uuid,text)` | 5 | 4 | 80 |
| `set_route_cross_parish(uuid,boolean)` | 5 | 4 | 80 |
| `correct_attendance(uuid,attendance_status,text,integer,integer)` | 16 | 13 | 81.3 |
| `merits_teacher(uuid)` | 6 | 5 | 83.3 |
| `mark_notifications_read(uuid[])` | 6 | 5 | 83.3 |
| `acknowledge_privacy_notice(uuid)` | 6 | 5 | 83.3 |
| `admin_change_mark(uuid,numeric,text,integer)` | 13 | 11 | 84.6 |
| `record_rider_event(uuid,uuid,rider_event_kind,timestamp with time zone,uuid)` | 13 | 11 | 84.6 |
| `fee_overview(uuid,text)` | 7 | 6 | 85.7 |
| `message_contacts(uuid)` | 8 | 7 | 87.5 |
| `set_grading_scale(uuid,jsonb)` | 17 | 15 | 88.2 |
| `create_fee_item(uuid,text,numeric,smallint,date)` | 17 | 15 | 88.2 |
| `give_merit(uuid,integer,merit_reason)` | 18 | 16 | 88.9 |
| `sba_grid(uuid)` | 9 | 8 | 88.9 |
| `unlink_guardian(uuid,text)` | 9 | 8 | 88.9 |
| `add_counsellor_note(uuid,text)` | 9 | 8 | 88.9 |
| `private.hook_password_verification_attempt(jsonb)` | 9 | 8 | 88.9 |

</details>

## Small check scripts

| Check | Result | When it blocks |
|---|---|---|
| Syntax (`app/scripts/check-syntax.mjs`: demo file script parts with `node --check`, changed files) | pass: check-syntax: 10 part(s) and file(s) checked, 0 fault(s) | Every round |
| Colours only from tokens (`app/scripts/check-tokens.mjs`) | 82 colour(s) outside the tokens | From step 2 (`tokens are the only source of colour`) |
| Screen text through `t()` (`app/scripts/check-strings.mjs`) | 879 piece(s) of text in 56 file(s) | Reports in step 2, blocks from the end of step 2 |

## Every screen

Each cell: **pass** or **FAIL** for that screen in that project, then the open time (median of three, CPU 4 times slower, Fast 3G, warm service worker). The open time is measured once per address pattern, on the first role that opens it.

| Role | Screen | small phone day | small phone night | phone day | phone night | computer day | computer night |
|---|---|---|---|---|---|---|---|
| signed out | `/sign-in` | pass 0.09 s | pass 0.10 s | pass 0.18 s | pass 0.14 s | pass 0.14 s | pass 0.11 s |
| signed out | `/forgot-password` | pass 0.15 s | pass 0.17 s | pass 0.22 s | pass 0.18 s | pass 0.16 s | pass 0.17 s |
| signed out | `/reset-password` | pass 0.13 s | pass 0.17 s | pass 0.18 s | pass 0.24 s | pass 0.15 s | pass 0.20 s |
| school_admin | `/today` | pass 1.47 s | pass 1.45 s | pass 1.50 s | FAIL 1.61 s | pass 1.48 s | FAIL 1.53 s |
| school_admin | `/more` | pass 0.91 s | pass 0.91 s | pass 0.91 s | pass 0.91 s | pass 0.91 s | pass 0.95 s |
| school_admin | `/me` | pass 0.90 s | pass 0.87 s | pass 1.03 s | pass 0.94 s | pass 0.87 s | pass 0.99 s |
| school_admin | `/settings` | pass 0.80 s | pass 0.88 s | pass 0.95 s | pass 0.89 s | pass 0.82 s | pass 0.88 s |
| school_admin | `/settings/devices` | pass 1.48 s | pass 1.47 s | FAIL 1.51 s | FAIL 1.52 s | pass 1.44 s | FAIL 1.54 s |
| school_admin | `/settings/security` | pass 0.86 s | pass 0.92 s | pass 0.92 s | pass 0.93 s | pass 0.85 s | pass 0.92 s |
| school_admin | `/help` | pass 0.92 s | pass 0.86 s | pass 0.91 s | pass 0.86 s | pass 0.84 s | pass 0.92 s |
| school_admin | `/about` | pass 0.85 s | pass 0.84 s | pass 0.91 s | pass 0.90 s | pass 0.84 s | pass 0.83 s |
| school_admin | `/privacy` | pass 1.44 s | pass 1.49 s | FAIL 1.50 s | FAIL 1.50 s | pass 1.47 s | FAIL 1.52 s |
| school_admin | `/notifications` | pass 1.46 s | pass 1.49 s | pass 1.46 s | pass 1.47 s | pass 1.48 s | pass 1.44 s |
| school_admin | `/attendance` | pass 1.49 s | pass 1.49 s | FAIL 1.59 s | FAIL 1.55 s | pass 1.50 s | FAIL 1.56 s |
| school_admin | `/people` | FAIL 1.50 s | FAIL 1.56 s | FAIL 1.63 s | FAIL 1.57 s | FAIL 1.52 s | FAIL 1.60 s |
| school_admin | `/alerts` | FAIL 1.51 s | pass 1.48 s | FAIL 1.56 s | FAIL 1.52 s | pass 1.46 s | pass 1.49 s |
| school_admin | `/register` | pass 1.49 s | pass 1.49 s | FAIL 1.50 s | pass 1.47 s | pass 1.47 s | pass 1.47 s |
| school_admin | `/notices` | pass 1.45 s | pass 1.49 s | FAIL 1.50 s | pass 1.47 s | pass 1.47 s | pass 1.47 s |
| school_admin | `/messages` | pass 1.47 s | FAIL 1.54 s | FAIL 1.54 s | FAIL 1.55 s | pass 1.47 s | pass 1.50 s |
| school_admin | `/fees` | FAIL 1.55 s | FAIL 1.73 s | FAIL 1.59 s | FAIL 1.66 s | FAIL 1.53 s | FAIL 1.56 s |
| school_admin | `/school-settings` | FAIL 2.03 s | FAIL 2.14 s | FAIL 2.06 s | FAIL 2.08 s | FAIL 2.00 s | FAIL 2.04 s |
| school_admin | `/overview` | FAIL 1.50 s | FAIL 1.61 s | FAIL 1.56 s | FAIL 1.55 s | pass 1.49 s | FAIL 1.52 s |
| school_admin | `/merits` | pass 1.44 s | FAIL 1.56 s | pass 1.47 s | FAIL 1.51 s | FAIL 1.50 s | pass 1.46 s |
| school_admin | `/early-warning` | pass 1.49 s | FAIL 1.54 s | pass 1.48 s | FAIL 1.52 s | pass 1.48 s | pass 1.49 s |
| school_admin | `/alerts/broadcast` | pass 0.84 s | pass 0.94 s | pass 0.91 s | pass 1.10 s | pass 0.93 s | pass 0.86 s |
| school_admin | `/alerts/broadcast/:id` | pass 1.48 s | FAIL 1.54 s | FAIL 1.53 s | FAIL 1.56 s | pass 1.46 s | pass 1.46 s |
| school_admin | `/broadcast/:id` | pass 1.47 s | pass 1.45 s | FAIL 1.55 s | FAIL 1.52 s | pass 1.42 s | pass 1.43 s |
| school_admin | `/fees/:id` | pass 1.49 s | FAIL 1.53 s | FAIL 1.52 s | FAIL 1.54 s | FAIL 1.55 s | pass 1.48 s |
| student | `/today` | pass | pass | pass | pass | pass | pass |
| student | `/more` | pass | pass | pass | pass | pass | pass |
| student | `/me` | pass | pass | pass | pass | pass | pass |
| student | `/settings` | pass | pass | pass | pass | pass | pass |
| student | `/settings/devices` | pass | pass | pass | pass | pass | pass |
| student | `/settings/security` | pass | pass | pass | pass | pass | pass |
| student | `/help` | pass | pass | pass | pass | pass | pass |
| student | `/about` | pass | pass | pass | pass | pass | pass |
| student | `/privacy` | pass | pass | pass | pass | pass | pass |
| student | `/notifications` | pass | pass | pass | pass | pass | pass |
| student | `/timetable` | FAIL 2.04 s | FAIL 2.07 s | FAIL 2.09 s | FAIL 2.14 s | FAIL 2.08 s | FAIL 2.08 s |
| student | `/homework` | pass 1.45 s | pass 1.45 s | pass 1.46 s | FAIL 1.55 s | pass 1.43 s | pass 1.41 s |
| student | `/notices` | pass | pass | pass | pass | pass | pass |
| student | `/marks` | FAIL 2.59 s | FAIL 2.64 s | FAIL 2.74 s | FAIL 2.73 s | FAIL 2.67 s | FAIL 2.58 s |
| student | `/bus` | pass 1.44 s | FAIL 1.55 s | FAIL 1.50 s | FAIL 1.55 s | FAIL 1.53 s | FAIL 1.51 s |
| student | `/sba` | FAIL 1.50 s | pass 1.47 s | FAIL 1.52 s | FAIL 1.51 s | pass 1.44 s | pass 1.49 s |
| student | `/study` | FAIL 1.56 s | FAIL 1.52 s | pass 1.50 s | FAIL 1.52 s | FAIL 1.50 s | pass 1.47 s |
| student | `/merits` | pass | pass | pass | pass | pass | pass |
| student | `/broadcast/:id` | pass | pass | pass | pass | pass | pass |
| student | `/` | FAIL 1.58 s | FAIL 1.57 s | FAIL 1.57 s | FAIL 1.57 s | FAIL 1.50 s | FAIL 1.53 s |
| student | `/no-such-page` | pass 0.81 s | pass 0.82 s | pass 0.89 s | pass 0.88 s | pass 0.81 s | pass 0.80 s |
| parent | `/today` | pass | pass | pass | pass | pass | pass |
| parent | `/more` | pass | pass | pass | pass | pass | pass |
| parent | `/me` | pass | pass | pass | pass | pass | pass |
| parent | `/settings` | pass | pass | pass | pass | pass | pass |
| parent | `/settings/devices` | pass | pass | pass | pass | pass | pass |
| parent | `/settings/security` | pass | pass | pass | pass | pass | pass |
| parent | `/help` | pass | pass | pass | pass | pass | pass |
| parent | `/about` | pass | pass | pass | pass | pass | pass |
| parent | `/privacy` | pass | pass | pass | pass | pass | pass |
| parent | `/notifications` | pass | pass | pass | pass | pass | pass |
| parent | `/attendance` | pass | pass | pass | pass | pass | pass |
| parent | `/bus` | pass | pass | pass | pass | pass | pass |
| parent | `/messages` | pass | pass | pass | pass | pass | pass |
| parent | `/notices` | pass | pass | pass | pass | pass | pass |
| parent | `/marks` | pass | pass | pass | pass | pass | pass |
| parent | `/fees` | pass | pass | pass | pass | pass | pass |
| parent | `/welfare` | FAIL 2.06 s | FAIL 2.17 s | FAIL 2.16 s | FAIL 2.12 s | FAIL 2.12 s | FAIL 2.10 s |
| parent | `/progress` | FAIL 2.01 s | FAIL 2.09 s | FAIL 2.16 s | FAIL 2.08 s | FAIL 2.03 s | FAIL 2.04 s |
| parent | `/sba` | pass | pass | pass | pass | pass | pass |
| parent | `/study` | pass | pass | pass | pass | pass | pass |
| parent | `/merits` | pass | pass | pass | pass | pass | pass |
| parent | `/broadcast/:id` | pass | pass | pass | pass | pass | pass |
| parent | `/messages/new` | pass 1.46 s | FAIL 1.52 s | FAIL 1.58 s | FAIL 1.51 s | pass 1.47 s | FAIL 1.52 s |
| parent | `/switch-role` | pass 0.82 s | pass 0.86 s | pass 0.87 s | pass 0.86 s | pass 0.83 s | pass 0.86 s |
| parent | `/messages/:id` | pass 1.42 s | pass 1.50 s | FAIL 1.56 s | FAIL 1.56 s | pass 1.45 s | pass 1.47 s |
| teacher | `/today` | pass | pass | pass | pass | pass | pass |
| teacher | `/more` | pass | pass | pass | pass | pass | pass |
| teacher | `/me` | pass | pass | pass | pass | pass | pass |
| teacher | `/settings` | pass | pass | pass | pass | pass | pass |
| teacher | `/settings/devices` | pass | pass | pass | pass | pass | pass |
| teacher | `/settings/security` | pass | pass | pass | pass | pass | pass |
| teacher | `/help` | pass | pass | pass | pass | pass | pass |
| teacher | `/about` | pass | pass | pass | pass | pass | pass |
| teacher | `/privacy` | pass | pass | pass | pass | pass | pass |
| teacher | `/notifications` | pass | pass | pass | pass | pass | pass |
| teacher | `/register` | pass | pass | pass | pass | pass | pass |
| teacher | `/classes` | pass 1.42 s | pass 1.50 s | pass 1.50 s | pass 1.50 s | pass 1.46 s | pass 1.46 s |
| teacher | `/messages` | pass | pass | pass | pass | pass | pass |
| teacher | `/notices` | pass | pass | pass | pass | pass | pass |
| teacher | `/timetable` | pass | pass | pass | pass | pass | pass |
| teacher | `/welfare` | pass | pass | pass | pass | pass | pass |
| teacher | `/fees` | pass | pass | pass | pass | pass | pass |
| teacher | `/progress` | pass | pass | pass | pass | pass | pass |
| teacher | `/sba` | pass | pass | pass | pass | pass | pass |
| teacher | `/study` | pass | pass | pass | pass | pass | pass |
| teacher | `/merits` | pass | pass | pass | pass | pass | pass |
| teacher | `/early-warning` | pass | pass | pass | pass | pass | pass |
| teacher | `/broadcast/:id` | pass | pass | pass | pass | pass | pass |
| teacher | `/messages/new` | pass | pass | pass | pass | pass | pass |
| teacher | `/register/:id` | pass 1.48 s | FAIL 1.56 s | FAIL 1.56 s | pass 1.48 s | pass 1.47 s | pass 1.46 s |
| teacher | `/classes/:id` | pass 1.48 s | FAIL 1.55 s | FAIL 1.59 s | FAIL 1.50 s | pass 1.47 s | pass 1.46 s |
| teacher | `/messages/:id` | pass | pass | pass | pass | pass | pass |
| teacher | `/sba/:id` | FAIL 1.51 s | FAIL 1.61 s | FAIL 1.56 s | FAIL 1.50 s | FAIL 1.53 s | FAIL 1.53 s |
| teacher | `/classes/:id/:id` | FAIL 2.07 s | FAIL 2.18 s | FAIL 2.19 s | FAIL 2.13 s | FAIL 2.10 s | FAIL 2.09 s |
| driver | `/today` | pass | pass | pass | pass | pass | pass |
| driver | `/more` | pass | pass | pass | pass | pass | pass |
| driver | `/me` | pass | pass | pass | pass | pass | pass |
| driver | `/settings` | pass | pass | pass | pass | pass | pass |
| driver | `/settings/devices` | pass | pass | pass | pass | pass | pass |
| driver | `/settings/security` | pass | pass | pass | pass | pass | pass |
| driver | `/help` | pass | pass | pass | pass | pass | pass |
| driver | `/about` | pass | pass | pass | pass | pass | pass |
| driver | `/privacy` | pass | pass | pass | pass | pass | pass |
| driver | `/notifications` | pass | pass | pass | pass | pass | pass |
| driver | `/roster` | pass 1.46 s | FAIL 1.54 s | FAIL 1.52 s | FAIL 1.54 s | FAIL 1.51 s | FAIL 1.52 s |
| driver | `/broadcast/:id` | pass | pass | pass | pass | pass | pass |
| driver | `/roster/:id` | FAIL 2.08 s | FAIL 2.21 s | FAIL 2.16 s | FAIL 2.10 s | FAIL 2.15 s | FAIL 2.14 s |
| ministry_viewer | `/today` | pass | pass | pass | pass | pass | pass |
| ministry_viewer | `/more` | pass | pass | pass | pass | pass | pass |
| ministry_viewer | `/me` | pass | pass | pass | pass | pass | pass |
| ministry_viewer | `/settings` | pass | pass | pass | pass | pass | pass |
| ministry_viewer | `/settings/devices` | pass | pass | pass | pass | pass | pass |
| ministry_viewer | `/settings/security` | pass | pass | pass | pass | pass | pass |
| ministry_viewer | `/help` | pass | pass | pass | pass | pass | pass |
| ministry_viewer | `/about` | pass | pass | pass | pass | pass | pass |
| ministry_viewer | `/privacy` | pass | pass | pass | pass | pass | pass |
| ministry_viewer | `/notifications` | pass | pass | pass | pass | pass | pass |
| ministry_viewer | `/ministry/attendance` | pass 1.45 s | FAIL 1.59 s | pass 1.49 s | pass 1.45 s | pass 1.49 s | FAIL 1.51 s |
| ministry_viewer | `/ministry/schools` | pass 1.49 s | pass 1.49 s | pass 1.47 s | FAIL 1.56 s | pass 1.44 s | pass 1.44 s |
| primary parent | `/today` | pass | pass | pass | pass | pass | pass |
| primary parent | `/progress` | pass | pass | pass | pass | pass | pass |
| primary parent | `/attendance` | pass | pass | pass | pass | pass | pass |
| primary parent | `/messages` | pass | pass | pass | pass | pass | pass |
| primary parent | `/more` | pass | pass | pass | pass | pass | pass |
| primary teacher | `/today` | pass | pass | pass | pass | pass | pass |
| primary teacher | `/register` | pass | pass | pass | pass | pass | pass |
| primary teacher | `/progress` | pass | pass | pass | pass | pass | pass |
| primary teacher | `/messages` | pass | pass | pass | pass | pass | pass |
| primary teacher | `/more` | pass | pass | pass | pass | pass | pass |
| primary admin | `/today` | pass | pass | pass | pass | pass | pass |
| primary admin | `/overview` | pass | pass | pass | pass | pass | pass |
| primary admin | `/people` | pass | pass | pass | pass | pass | pass |
| primary admin | `/alerts` | pass | pass | pass | pass | pass | pass |
| primary admin | `/more` | pass | pass | pass | pass | pass | pass |

## Faults found this round

- **school_admin /today (phone night)**
  - slow: opens in 1.61 s
- **school_admin /today (computer night)**
  - slow: opens in 1.53 s
- **school_admin /settings/devices (phone day)**
  - slow: opens in 1.51 s
- **school_admin /settings/devices (phone night)**
  - slow: opens in 1.52 s
- **school_admin /settings/devices (computer night)**
  - slow: opens in 1.54 s
- **school_admin /privacy (phone day)**
  - slow: opens in 1.50 s
- **school_admin /privacy (phone night)**
  - slow: opens in 1.50 s
- **school_admin /privacy (computer night)**
  - slow: opens in 1.52 s
- **school_admin /attendance (phone day)**
  - slow: opens in 1.59 s
- **school_admin /attendance (phone night)**
  - slow: opens in 1.55 s
- **school_admin /attendance (computer night)**
  - slow: opens in 1.56 s
- **school_admin /people (small phone day)**
  - slow: opens in 1.50 s
- **school_admin /people (small phone night)**
  - slow: opens in 1.56 s
- **school_admin /people (phone day)**
  - slow: opens in 1.63 s
- **school_admin /people (phone night)**
  - slow: opens in 1.57 s
- **school_admin /people (computer day)**
  - slow: opens in 1.52 s
- **school_admin /people (computer night)**
  - slow: opens in 1.60 s
- **school_admin /alerts (small phone day)**
  - slow: opens in 1.51 s
- **school_admin /alerts (phone day)**
  - slow: opens in 1.56 s
- **school_admin /alerts (phone night)**
  - slow: opens in 1.52 s
- **school_admin /register (phone day)**
  - slow: opens in 1.50 s
- **school_admin /notices (phone day)**
  - slow: opens in 1.50 s
- **school_admin /messages (small phone night)**
  - slow: opens in 1.54 s
- **school_admin /messages (phone day)**
  - slow: opens in 1.54 s
- **school_admin /messages (phone night)**
  - slow: opens in 1.55 s
- **school_admin /fees (small phone day)**
  - slow: opens in 1.55 s
- **school_admin /fees (small phone night)**
  - slow: opens in 1.73 s
- **school_admin /fees (phone day)**
  - slow: opens in 1.59 s
- **school_admin /fees (phone night)**
  - slow: opens in 1.66 s
- **school_admin /fees (computer day)**
  - slow: opens in 1.53 s
- **school_admin /fees (computer night)**
  - slow: opens in 1.56 s
- **school_admin /school-settings (small phone day)**
  - slow: opens in 2.03 s
- **school_admin /school-settings (small phone night)**
  - slow: opens in 2.14 s
- **school_admin /school-settings (phone day)**
  - slow: opens in 2.06 s
- **school_admin /school-settings (phone night)**
  - slow: opens in 2.08 s
- **school_admin /school-settings (computer day)**
  - slow: opens in 2.00 s
- **school_admin /school-settings (computer night)**
  - slow: opens in 2.04 s
- **school_admin /overview (small phone day)**
  - slow: opens in 1.50 s
- **school_admin /overview (small phone night)**
  - slow: opens in 1.61 s
- **school_admin /overview (phone day)**
  - slow: opens in 1.56 s
- **school_admin /overview (phone night)**
  - slow: opens in 1.55 s
- **school_admin /overview (computer night)**
  - slow: opens in 1.52 s
- **school_admin /merits (small phone night)**
  - slow: opens in 1.56 s
- **school_admin /merits (phone night)**
  - slow: opens in 1.51 s
- **school_admin /merits (computer day)**
  - slow: opens in 1.50 s
- **school_admin /early-warning (small phone night)**
  - slow: opens in 1.54 s
- **school_admin /early-warning (phone night)**
  - slow: opens in 1.52 s
- **school_admin /alerts/broadcast/:id (small phone night)**
  - slow: opens in 1.54 s
- **school_admin /alerts/broadcast/:id (phone day)**
  - slow: opens in 1.53 s
- **school_admin /alerts/broadcast/:id (phone night)**
  - slow: opens in 1.56 s
- **school_admin /broadcast/:id (phone day)**
  - slow: opens in 1.55 s
- **school_admin /broadcast/:id (phone night)**
  - slow: opens in 1.52 s
- **school_admin /fees/:id (small phone night)**
  - slow: opens in 1.53 s
- **school_admin /fees/:id (phone day)**
  - slow: opens in 1.52 s
- **school_admin /fees/:id (phone night)**
  - slow: opens in 1.54 s
- **school_admin /fees/:id (computer day)**
  - slow: opens in 1.55 s
- **student /timetable (small phone day)**
  - slow: opens in 2.04 s
- **student /timetable (small phone night)**
  - slow: opens in 2.07 s
- **student /timetable (phone day)**
  - slow: opens in 2.09 s
- **student /timetable (phone night)**
  - slow: opens in 2.14 s
- **student /timetable (computer day)**
  - slow: opens in 2.08 s
- **student /timetable (computer night)**
  - slow: opens in 2.08 s
- **student /homework (phone night)**
  - slow: opens in 1.55 s
- **student /marks (small phone day)**
  - slow: opens in 2.59 s
- **student /marks (small phone night)**
  - slow: opens in 2.64 s
- **student /marks (phone day)**
  - slow: opens in 2.74 s
- **student /marks (phone night)**
  - slow: opens in 2.73 s
- **student /marks (computer day)**
  - slow: opens in 2.67 s
- **student /marks (computer night)**
  - slow: opens in 2.58 s
- **student /bus (small phone night)**
  - slow: opens in 1.55 s
- **student /bus (phone day)**
  - slow: opens in 1.50 s
- **student /bus (phone night)**
  - slow: opens in 1.55 s
- **student /bus (computer day)**
  - slow: opens in 1.53 s
- **student /bus (computer night)**
  - slow: opens in 1.51 s
- **student /sba (small phone day)**
  - slow: opens in 1.50 s
- **student /sba (phone day)**
  - slow: opens in 1.52 s
- **student /sba (phone night)**
  - slow: opens in 1.51 s
- **student /study (small phone day)**
  - slow: opens in 1.56 s
- **student /study (small phone night)**
  - slow: opens in 1.52 s
- **student /study (phone night)**
  - slow: opens in 1.52 s
- **student /study (computer day)**
  - slow: opens in 1.50 s
- **student / (small phone day)**
  - slow: opens in 1.58 s
- **student / (small phone night)**
  - slow: opens in 1.57 s
- **student / (phone day)**
  - slow: opens in 1.57 s
- **student / (phone night)**
  - slow: opens in 1.57 s
- **student / (computer day)**
  - slow: opens in 1.50 s
- **student / (computer night)**
  - slow: opens in 1.53 s
- **parent /welfare (small phone day)**
  - slow: opens in 2.06 s
- **parent /welfare (small phone night)**
  - slow: opens in 2.17 s
- **parent /welfare (phone day)**
  - slow: opens in 2.16 s
- **parent /welfare (phone night)**
  - slow: opens in 2.12 s
- **parent /welfare (computer day)**
  - slow: opens in 2.12 s
- **parent /welfare (computer night)**
  - slow: opens in 2.10 s
- **parent /progress (small phone day)**
  - slow: opens in 2.01 s
- **parent /progress (small phone night)**
  - slow: opens in 2.09 s
- **parent /progress (phone day)**
  - slow: opens in 2.16 s
- **parent /progress (phone night)**
  - slow: opens in 2.08 s
- **parent /progress (computer day)**
  - slow: opens in 2.03 s
- **parent /progress (computer night)**
  - slow: opens in 2.04 s
- **parent /messages/new (small phone night)**
  - slow: opens in 1.52 s
- **parent /messages/new (phone day)**
  - slow: opens in 1.58 s
- **parent /messages/new (phone night)**
  - slow: opens in 1.51 s
- **parent /messages/new (computer night)**
  - slow: opens in 1.52 s
- **parent /messages/:id (phone day)**
  - slow: opens in 1.56 s
- **parent /messages/:id (phone night)**
  - slow: opens in 1.56 s
- **teacher /register/:id (small phone night)**
  - slow: opens in 1.56 s
- **teacher /register/:id (phone day)**
  - slow: opens in 1.56 s
- **teacher /classes/:id (small phone night)**
  - slow: opens in 1.55 s
- **teacher /classes/:id (phone day)**
  - slow: opens in 1.59 s
- **teacher /classes/:id (phone night)**
  - slow: opens in 1.50 s
- **teacher /sba/:id (small phone day)**
  - slow: opens in 1.51 s
- **teacher /sba/:id (small phone night)**
  - slow: opens in 1.61 s
- **teacher /sba/:id (phone day)**
  - slow: opens in 1.56 s
- **teacher /sba/:id (phone night)**
  - slow: opens in 1.50 s
- **teacher /sba/:id (computer day)**
  - slow: opens in 1.53 s
- **teacher /sba/:id (computer night)**
  - slow: opens in 1.53 s
- **teacher /classes/:id/:id (small phone day)**
  - slow: opens in 2.07 s
- **teacher /classes/:id/:id (small phone night)**
  - slow: opens in 2.18 s
- **teacher /classes/:id/:id (phone day)**
  - slow: opens in 2.19 s
- **teacher /classes/:id/:id (phone night)**
  - slow: opens in 2.13 s
- **teacher /classes/:id/:id (computer day)**
  - slow: opens in 2.10 s
- **teacher /classes/:id/:id (computer night)**
  - slow: opens in 2.09 s
- **driver /roster (small phone night)**
  - slow: opens in 1.54 s
- **driver /roster (phone day)**
  - slow: opens in 1.52 s
- **driver /roster (phone night)**
  - slow: opens in 1.54 s
- **driver /roster (computer day)**
  - slow: opens in 1.51 s
- **driver /roster (computer night)**
  - slow: opens in 1.52 s
- **driver /roster/:id (small phone day)**
  - slow: opens in 2.08 s
- **driver /roster/:id (small phone night)**
  - slow: opens in 2.21 s
- **driver /roster/:id (phone day)**
  - slow: opens in 2.16 s
- **driver /roster/:id (phone night)**
  - slow: opens in 2.10 s
- **driver /roster/:id (computer day)**
  - slow: opens in 2.15 s
- **driver /roster/:id (computer night)**
  - slow: opens in 2.14 s
- **ministry_viewer /ministry/attendance (small phone night)**
  - slow: opens in 1.59 s
- **ministry_viewer /ministry/attendance (computer night)**
  - slow: opens in 1.51 s
- **ministry_viewer /ministry/schools (phone night)**
  - slow: opens in 1.56 s

## Not checked, and why

- Not checked: /design-check (development builds only; the checks run the real build).
- Map tiles: the test machine cannot reach tile.openstreetmap.org, so the check answers tile requests with a blank tile. Everything else is the real app and the local Supabase server.
- Screen readers: no automated tool can fully check VoiceOver or TalkBack; a person tries them in step 5. The check script only makes sure every button and link has a name.
- Tap targets: links inside a sentence are allowed to be smaller (the WCAG 2.5.8 "inline" exception); each screen counts them in its results file.

## Fixes made in step 1

| Screen | Fix |
|---|---|
| Messages, a conversation (/messages/:id) | The Report button on a message grew from 32 px to at least 44 px tall and wide. |
| Every signed-in screen (top bar) | The "ScholarHelm JA, go to Today" logo link was 38 px tall; now 44 px. |
| Timetable, Marks, Progress (Day/Week and child choosers) | The segmented buttons were 36 px tall; now 44 px. |
| Parent Today | The "Mark all read" button was 18 px tall; now 44 px. |
| Teacher Today | The "Timetable" link on the lessons card was 16 px tall; now 44 px. |
| New message, a class's subject page | The "Back to messages" and "All classes" links were 20 px tall; now 44 px. |
| Privacy | The data protection officer's email link was 20 px tall; now 44 px, and long addresses wrap. |
| More / Me (primary teacher) | A long email address made the page 10 px wider than a 390 px phone; it now wraps. |
| Fees (teacher without the fees role) | The screen had no page title, so it never counted as open and the screen reader had no heading; it now has one. |
| Every screen in Night | Grey secondary text was #71767b on #16181c groups (3.9 : 1); now #8b98a5 (6.0 : 1). |
| Every screen in Night (demo label) | The "Demo data - not real" label was black on dark gold (1.4 : 1); it now has its own text colour (9.4 : 1). |
| Broadcast (a family opening a school alert they cannot see; the admin's sent alert) | The waiting, error and "not available" states had no page title; now they have one. |
| Driver, every screen | After the server refused "remember this phone" (daily limit), the app asked again on every screen, logging an error each time; now it asks once per tab. |
| Settings, Security | The app asked the sign-in server for Face ID phones even when that feature is off on the server, which logged an error; it now asks the server's settings first and says the feature is not switched on. |
