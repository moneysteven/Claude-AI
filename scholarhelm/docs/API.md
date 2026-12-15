# ScholarHelm JA: server functions (API)

Written 15 December 2026 from `supabase/migrations/` (the last definition of each function wins). There are **116** functions in `public` plus the request guard, and **1** Edge Function. The original plan, with numbering, is `docs/stage-2/SERVER-FUNCTIONS.md`; this page lists what exists now.

## How every function works

- Called from the app as `supabase.rpc('<name>', {...})`, which is `POST /rest/v1/rpc/<name>` with the person's token.
- `security definer`, `search_path = ''`, fully qualified names. Execute is granted to `authenticated` only (signed-out visitors may call only `app_status` and `current_privacy_notice`; schema check 5). Private helpers cannot be called from the browser (schema check 4).
- **Checks inside each function:** `private.require_signed_in()` reads the caller from the token; then role and link checks (`rls.is_admin`, `rls.teaches_class`, `rls.teaches_subject`, `rls.teaches_student`, `rls.is_guardian_of`, `rls.is_student_self`, `rls.has_cap`); `private.require_mfa()` or `rls.role_verified()` for the code; `private.clean_text()` trims and limits text.
- **Before every change:** `api_guard.pre_request` (PostgREST pre-request hook) counts it: 120 changes a minute per person (or per IP when signed out), plus tighter limits per function in `private.rate_limit_rules` (`20261207002500_owner_answers.sql:309-329`). Reads are not counted.
- **After every change:** the `zz_audit` trigger writes old and new values to `audit_log` (append-only), except for high-volume tables.
- **Errors** are short codes with HTTP status: `not_signed_in` 401, `not_allowed` / `mfa_required` / `outside_school_hours` / `feature_off` 403, `not_found` 404, `conflict` 409, `rate_limited` 429, `invalid_input` 400 (`20261207001300_audit_and_guards.sql:10`). The app turns them into plain words (`app/src/lib/supabase.ts`, `friendlyError`).

Key for "Who": **S** student, **P** parent, **T** teacher, **A** school admin, **D** driver (hidden), **M** Ministry (hidden), **any** anyone signed in, **anon** signed out, **code** needs the authenticator code. Teachers and admins always need the code for school data, through the read rules. "Test" is the pgTAP file in `supabase/tests/database/` that calls it.

## 1. Status, accounts and sessions

| Function | Who | Inputs | Checks | Returns | Test |
|---|---|---|---|---|---|
| `app_status` | anon, any | none | none | live mode on or off, banner text | 01 |
| `current_privacy_notice` | anon, any | school (optional) | none | published notice | 01 |
| `my_context` | any | none | signed in, trusted phone | memberships, school, powers, code status, timeouts, settings | 08, 13 |
| `update_my_profile` | any | first name, last name, phone | text limits, +1876 phone format | nothing | 07 |
| `list_my_sessions` | any | none | signed in | own devices | 07 |
| `end_my_session` | any | session id | own session only; audited | nothing | 07 |
| `acknowledge_privacy_notice` | any | notice id | signed in | nothing | 08 |
| `complete_onboarding` | any | role | own membership | nothing | 08 |
| `mark_notifications_read` | any | ids (optional) | own rows | count | 08 |
| `remember_this_phone` | D | label | code just entered; 10 a day; audited | one-time secret (only its hash kept) | 13 |
| `use_remembered_phone` | D | secret | hash match, not expired, own; 10 an hour; audited | true or false | 13 |
| `forget_my_phones`, `my_remembered_phones` | any | none | own rows; audited | count or list | 13 |
| `save_push_subscription`, `remove_push_subscription` | any | endpoint, keys | own; 20 a day | id or true | 13 |
| `auth_attempt_check`, `auth_attempt_record` | server only (service role) | hashed name | not callable from the browser (schema check 6) | lockout state | 07 |

## 2. Privacy and consent

| Function | Who | Inputs | Checks | Returns | Test |
|---|---|---|---|---|---|
| `give_consent` | P | child, notice, purposes | guardian of child | consent id | 02 |
| `withdraw_consent` | P | consent, reason | own consent | nothing | 07 |
| `submit_data_request` | P | child, kind, details | guardian; 5 a day | request id | 07 |
| `update_data_request` | A (code) | request, status, outcome | admin of that school | nothing | 07 |
| `audit_search` | A (code) | school, table, row, dates | admin; the search itself is audited | audit rows | 03, 05 |
| `soft_delete`, `restore` | A (code) | table (fixed list of 10), id, reason | admin of the row's school | nothing | 06 |

## 3. School set-up

| Function | Who | Inputs | Checks | Returns | Test |
|---|---|---|---|---|---|
| `add_class`, `rename_class`, `remove_class` | A (code) | school or class, name, grade | admin; names unique | id or nothing | 14, 15 |
| `set_grading_scale` | A (code) | school, bands | admin; at most 15 grades, each letter and start once, lowest starts at 0% | count | 12 |
| `set_incident_categories` | A (code) | school, names | admin; text limits | count | 12 |
| `absence_photos_enabled` | any | school | none (a yes or no) | boolean | 13 |
| `absence_photos_status`, `set_absence_photos` | A (code) | school, on | admin; attorney sign-off recorded first; audited | status | 13 |
| `set_school_pin` | A (code) | school, lat, lng, label | admin; inside Jamaica | nothing | 15 |
| `my_school_pins` | any | none | own schools only (read rules) | pins | 15 |
| `my_school_kind` | any | school | member | primary or secondary | 14 |
| `school_setup_problems` | A (code) | school | admin | list of set-up problems | **none** |
| `calendar_warnings` | A (code) | school | admin | warnings | 15 |
| `create_guardian_invite` | A (code) | child, relationship, phone or email | admin of child's school; rate limited | one-time code (hash stored), WhatsApp link | 15 |
| `accept_guardian_invite` | any | code | hash match, unused, not expired; rate limited | linked child | 15 |
| `unlink_guardian` | A (code) | link, reason | admin | nothing | 15 |

## 4. Home screens and lists (read only)

| Function | Who | Inputs | Checks | Returns | Test |
|---|---|---|---|---|---|
| `home_student`, `home_family`, `home_teacher`, `home_admin`, `home_driver` | S, P, T, A, D | school (staff) | run as the caller, so read rules apply | one screen's data | 08 |
| `my_pupils` | T | none | pupils taught | list | 11 |
| `people_directory` | A (code) | school, kind, search | admin | names and details | 11 |
| `admin_alerts` | A (code) | school | admin | things waiting | 11 |
| `school_overview` | A (code) | school | admin | classes, attendance, marks | 14 |

## 5. Attendance

| Function | Who | Inputs | Checks | Returns | Test |
|---|---|---|---|---|---|
| `submit_register` | T, A (code) | class, date, exceptions, session, version, client event id | teaches class or admin; version; replay ignored | register result | 03, 06 |
| `correct_attendance` | T (same day), A | mark, status, reason, version | as above; old value kept; 200 an hour | new version | 03 |
| `attendance_summary` | S, P, T, A | student, from, to | `rls.can_read_student` | percentages | 02, 03 |
| `submit_absence_note` | P | child, dates, reason, photo path | guardian; photo only if switched on; 10 a day | note id | 02, 12 |
| `review_absence_note` | T, A (code) | note, approve, comment | teaches the student or admin | nothing | 06 |

## 6. Marks, homework, notices

| Function | Who | Inputs | Checks | Returns | Test |
|---|---|---|---|---|---|
| `create_assessment` | T, A (code) | class subject, term, title, kind, max, weight | teaches subject or admin | id | 03 |
| `upsert_marks` | T (code) | assessment, marks | teaches subject; score within 0 and max | counts | 03 |
| `release_marks` | T, A (code) | assessment | teaches subject or admin; audited; 60 an hour | result | 12 |
| `admin_change_mark` | A (code) | mark, score, reason, version | admin; old value kept | new version | 05 |
| `post_homework` | T, A (code) | class subject, title, details, due | teaches subject or admin; rate limited | id | 09 |
| `mark_homework_done` | S | homework, done | own record | nothing | 09 |
| `post_notice` | T, A (code) | school, title, body, audience, class, expiry | teacher for own class, admin for all; rate limited | id | 09 |
| `mark_notice_read` | any | notice | can read it | nothing | 09 |
| `notice_read_count` | T, A (code) | notice | author or admin | count | 09 |
| `send_progress_reports` | T, A (code) | class, note, student | teaches class or admin; rate limited | count | 14 |

## 7. Academics (V11, V12)

| Function | Who | Inputs | Checks | Returns | Test |
|---|---|---|---|---|---|
| `create_sba` | T, A (code) | class subject, title, stages (1 to 8) | teaches subject or admin; rate limited | id | 16 |
| `set_sba_stage_done` | T, A (code) | stage, student, done | teaches subject or admin; parent told | nothing | 16 |
| `sba_family` | S, P | none | own or linked children | SBAs with stage | 16 |
| `sba_teacher`, `sba_grid` | T, A (code) | school or assessment | teaches subject or admin | lists, grid | 16 |
| `post_study_list` | T, A (code) | class subject, test date, 1 to 12 topics, note | teaches subject; one alert per parent; rate limited | id | 16 |
| `tick_study_topic` | S | topic, done | own record | nothing | 16 |
| `study_family`, `study_teacher` | S, P / T, A | none / school | as above | lists with progress | 16 |
| `give_merit` | T (code) | student, 1 to 3 points, reason | teaches the student; rate limited | id | 16 |
| `merits_family`, `merits_teacher`, `merit_totals_by_class` | S, P / T / A | none / school | as above | totals and lists | 16 |
| `early_warning` | T, A (code) | school | form class or classes taught; dean, guidance or admin for whole school; attendance under 90% or a drop of 5 points or more in 2 or more subjects | students with reasons | 16 |

## 8. Messages

| Function | Who | Inputs | Checks | Returns | Test |
|---|---|---|---|---|---|
| `messaging_open_now` | P, T, A | school | member | boolean | 10 |
| `message_contacts` | P, T, A | student | guardian, teacher of student, or admin | who can be messaged | 10 |
| `my_conversations` | P, T, A | none | own conversations | list | 10 |
| `start_conversation` | P, T, A | student, subject, body, staff or parent | school hours; link to the student; rate limited | id | 06 |
| `send_message` | P, T | conversation, body | member of the conversation; hours; 20 an hour | id | 06 |
| `report_message` | P, T | message, reason | can see it; rate limited | id | 06 |
| `moderate_message` | A (code) | message, hide, reason | admin; original kept for admins; 100 an hour | nothing | 06 |

## 9. Fees

| Function | Who | Inputs | Checks | Returns | Test |
|---|---|---|---|---|---|
| `fee_statement` | P, fees clerk, A | student | guardian or fees rights | charges, payments, balance | 11 |
| `fee_overview` | fees clerk, A (code) | school, search | fees rights | who owes what | 11 |
| `create_fee_item` | A (code) | school, name, amount J$, grade, due | admin; text limits; rate limited | result | 11 |
| `record_payment` | fees clerk, A (code) | student, amount J$, method, receipt number, date | fees rights; 200 an hour | id | 11, 15 |
| `void_payment` | A (code) | payment, reason | admin; principal told; audited; 20 a day | nothing | 12 |

There is no online payment function, webhook or provider. Payments are recorded at the office only.

## 10. Welfare and emergency

| Function | Who | Inputs | Checks | Returns | Test |
|---|---|---|---|---|---|
| `report_incident` | T, A (code) | student, time, category, description, action | teaches student or admin; 30 an hour | id | 12 |
| `review_incident` | A, behaviour lead (code) | incident, status, share, summary | admin or dean power | nothing | 07 |
| `parent_incident_summaries` | P | student | guardian; shared summaries only | list | 05 |
| `add_counsellor_note` | counsellor (code) | student, text | counsellor power; encrypted; 60 an hour | id | 05 |
| `read_counsellor_notes` | counsellor, principal if allowed (code) | student | power check; each opening audited | notes | 05 |
| `send_emergency_broadcast` | A (code) | school, kind, title, body, audiences | admin; 5 an hour per school | counts | 06 |
| `broadcast_status` | A (code) | broadcast | admin | seen counts | 06 |
| `mark_broadcast_seen` | any | broadcast | a receiver | nothing | 06 |

## 11. Bus (hidden until GPS trackers)

| Function | Who | Inputs | Checks | Returns | Test |
|---|---|---|---|---|---|
| `driver_on_route` | D | none | own trips | boolean | 13 |
| `start_trip`, `end_trip` | D, A | route or trip | assigned driver (or admin to end) | trip id | 04, 07, 12 |
| `driver_roster` | D | trip | assigned and active trip | first name, stop, one emergency phone | 04 |
| `push_bus_position` | D | trip, lat, lng, accuracy, heading | active own trip; 1 per 10 s | nothing | 06 |
| `mark_stop_reached`, `record_rider_event` | D | trip, stop or student, time, client event id | active own trip; replay ignored | boolean | 07 |
| `report_delay` | D | trip, minutes, reason | active own trip | nothing | 07 |
| `raise_sos` | D | trip, place, note, client event id | own trip; 5 per 10 min | id | 07 |
| `resolve_sos` | A (code) | SOS, acknowledge only, note | admin | nothing | 07 |
| `family_bus_location` | P | student | guardian; active trip only | position or null | 12 |
| `route_readiness`, `school_route_readiness`, `set_route_cross_parish` | A (code) | route or school | admin | checks | 15 |

## 12. Ministry (hidden)

| Function | Who | Inputs | Checks | Returns | Test |
|---|---|---|---|---|---|
| `ministry_attendance` | M (code) | from, to, grouping | `private.require_ministry`; scope; groups under 10 hidden | aggregates | 05 |
| `ministry_enrolment` | M (code) | grouping | as above, with secondary suppression | aggregates | 05 |
| `ministry_schools` | M (code) | none | scope | school list | 05 |

## Edge Functions

| Function | Who | Inputs | Checks | Output | Status |
|---|---|---|---|---|---|
| `send-push` (`supabase/functions/send-push/index.ts`) | A Supabase database webhook on new `notifications` rows | `{type, table, record.user_id, record.link}` | POST only; `x-webhook-secret` header compared in constant time; only INSERT on `notifications`; link must start with `/` | Generic "You have a new alert" to up to 10 saved devices; removes dead devices | Built, switched off, not tested end to end. Uses the service key from Supabase's own secrets. |

The Stage 2 plan's other Edge Functions (sign-in with lockout, CSV import, staff invites, student password reset, child data export, Ministry invite, create school) are **not built**.

## Test coverage of this list

115 of 116 functions are called by name in a pgTAP, API or schema test. The exception is `school_setup_problems`. Line-by-line coverage of SQL is not measured (no tool installed for it), so the "90% of core server code" target cannot be proven yet.
