# ScholarHelm JA: server functions (API)

Written 15 December 2026 from `supabase/migrations/` (the last definition of each function wins). There are **116** functions in `public` plus the request guard, and **5** Edge Functions (`send-push`; step 3 added `pin` and `upload`, sign-in v2 `unlock`, security v3 `sign-in`; step 3's `reset` was retired by security v3, see the sections at the end). The original plan, with numbering, is `docs/stage-2/SERVER-FUNCTIONS.md`; this page lists what exists now.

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
| `set_school_pin` | A (code) | school, lat, lng, label | admin; inside Jamaica; the pin is exact (`is_approx` false). Used by the School gate pin screen (30 Dec 2026) | nothing | 15, 19, 26, 40 |
| `my_school_pins` | any | none | own schools only (read rules) | pins | 15 |
| `my_school_places` | any signed-in | none | own schools only (student, staff, driver, or parent of a child there); Stage 4, 26 Dec 2026 | each school with its pin, or no position when it has none (`lat`, `lng` null), and `is_approx` | 26 |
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
| `family_attendance_summaries` | P | up to 20 students, from, to | runs as the caller; calls `attendance_summary` for each (same checks and log) | one summary per child | 38 |
| `family_attendance_records` | P | up to 20 students | runs as the caller; calls `open_student_record(student, ['attendance'])` for each (same checks; each opening logged) | one attendance record per child | 38 |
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
| `family_fee_statements` | P | up to 20 students | runs as the caller; calls `fee_statement` for each (same checks and log) | one statement per child | 38 |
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
| `family_incident_summaries` | P | up to 20 students | runs as the caller; calls `parent_incident_summaries` for each (same checks and log) | list, with the child's id | 38 |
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
| `admin_school_bus_list`, `save_bus`, `retire_bus` | A (code) | school, bus | admin of that school | buses with tracker status, no secret | 33 |
| `register_bus_tracker`, `replace_bus_tracker_secret`, `revoke_bus_tracker`, `unlock_bus_tracker` | A (code) | bus or tracker | admin of that school; audited | tracker ID and secret once (register, replace) | 29, 33 |
| `admin_route`, `save_route`, `retire_route`, `set_route_path` | A (code) | route, stops, path, times | admin; stops a family uses cannot be removed | route with stops | 33 |
| `set_school_bus_settings` | A (code) | school, tracking on, Live minutes | admin | nothing | 33 |
| `tracker_report_ingest` | service key (bus-tracker function) | tracker ID, secret, position, speed, accuracy, bus_id | secret hash, lock, rate, Jamaica, school switch; bus_id never authority | stored, bus_id_ignored | 33 |
| `staff_exports_status` | signed in | none | none | `{on:false}` (decision 247) | 33 |

## 12. Ministry (hidden)

| Function | Who | Inputs | Checks | Returns | Test |
|---|---|---|---|---|---|
| `ministry_attendance` | M (code) | from, to, grouping | `private.require_ministry`; scope; groups under 10 hidden | aggregates | 05 |
| `ministry_enrolment` | M (code) | grouping | as above, with secondary suppression | aggregates | 05 |
| `ministry_schools` | M (code) | none | scope | school list | 05 |

## Edge Functions

| Function | Who | Inputs | Checks | Output | Status |
|---|---|---|---|---|---|
| `send-push` (`supabase/functions/send-push/index.ts`, logic in `handler.ts`) | A Supabase database webhook on new `notifications` rows | `{type, table, record.user_id, record.link}` | POST only; `x-webhook-secret` header compared in constant time; only INSERT on `notifications`; user id must be a UUID; link must start with `/`; https push services only | Generic "You have a new alert" to up to 10 saved devices; removes dead devices (404/410) | Built, switched off. Tested with a fake push service (`supabase/functions/tests/push.test.ts`, step 3). Uses the service key from Supabase's own secrets. |
| `pin` | phone app | see "Phone PIN" below | | | Step 3. Built and tested (Deno and API). |
| `upload` | app, signed in | see "Uploads" below | | | Step 3. Built and tested (Deno and API). |
| `unlock` | app, signed in | see "Sign-in v2" below | | | 15 December 2026. Built and tested (Deno and API). |
| `sign-in` | sign-in page and the password check (no token) | see "Password sign-in with lockout" below | | | Security v3, feature 4. Built and tested (Deno, API, Playwright). |

The Stage 2 plan's other Edge Functions (CSV import, staff invites, student password reset, child data export, Ministry invite, create school) are **not built**.

## Test coverage of this list

115 of 116 functions are called by name in a pgTAP, API or schema test. The exception is `school_setup_problems`. Line-by-line coverage of SQL is not measured (no tool installed for it), so the "90% of core server code" target cannot be proven yet.


## Step 3: locks and keys (added 15 December 2026)

From `supabase/migrations/20261215000100` to `20261215000600` and `supabase/functions/`. Tests: `supabase/tests/database/19_step3_locks_and_keys.test.sql` (pgTAP), `scripts/api-step3-test.mjs` (API), `supabase/functions/tests/*.test.ts` (Deno, run with `scripts/test-functions.sh`).

### New error codes

| Code | HTTP | Meaning | What the app does |
|---|---|---|---|
| `reauth_required` | 403 | The sign-in is older than 5 minutes (staff: the authenticator code is older than 5 minutes). Read from the token's `amr` timestamps. | Ask for the password (staff: the code) again, then retry. |
| `wait` | 429 | Growing wait after wrong codes: 1, 2, 4, 8 s and so on, at most 15 minutes. `wait_seconds` says how long. | Show a countdown. Never a hard lock. |

### Fresh sign-in (5 minutes) is checked by

`set_grading_scale`, `set_incident_categories`, `set_absence_photos`, `set_school_pin`, `remember_this_phone`, `set_school_brand`, `upload_check('crest')`, `pin_begin` (setting a PIN). A people import (not built yet) must call `private.require_fresh_sign_in()` first. A password change goes through Supabase Auth, which needs a sign-in within 24 hours (`secure_password_change`); MFA factor changes are Supabase Auth's own (they need the code).

### Records watch and read limits

| Function | Who | Inputs | Checks | Returns |
|---|---|---|---|---|
| `open_student_record` | S (own), P (own child), T (teaches), A | `p_student`, `p_parts` (any of `profile`, `marks`, `attendance`, `incidents`) | **POST only** (a GET is a read-only transaction and fails, so no unlogged read); 600 reads a minute per person; same rights as the read rules; each open written to `audit_log` (`record_open`); more than 60 different students in 10 minutes alerts the school admins and the platform owner (once per 10 minutes) | `{student_id, profile?, marks?[≤500], attendance?[≤400], incidents?[≤100]}`. `marks` rows keep the old nested shape (`assessments.title`, `class_subjects.subjects.name`) |
| `register_marks` | T, A | `p_register` | POST; read limit; rights of the register's class | marks of one register (≤200) |
| `assessment_marks` | T, A | `p_assessment` | POST; read limit; teaches the subject | marks of one assessment (≤300) |
| `my_reported_incidents` | T, A | `p_limit` (default 30, at most 100) | POST; read limit | incidents the person reported |

`marks`, `attendance_marks`, `incidents`, the `attendance_summary` view and `students.date_of_birth` can no longer be read directly by browser roles (`SELECT` revoked).

**Lists and summaries (loopholes round, 15 December 2026).** Names come only through functions now: browser roles read only their own `students` row (a student) or their children's (a parent), and only their own `profiles` row.

| Function | Who | Inputs | Checks | Returns |
|---|---|---|---|---|
| `pupil_list` | everyone signed in (only pupils they may see) | one of `p_school`, `p_class`, `p_ids` (at most 500), or none (all they may see); optional `p_assessment` | POST only; read limit; logged | `id, first_name, last_name, preferred_name, student_number, class_id, class_name`, at most 2,000 rows |

Every list and summary function (`pupil_list`, `my_pupils`, `people_directory`, `message_contacts`, `my_conversations`, `home_admin`, `home_teacher`, `home_family`, `home_student`, `home_driver`, `school_overview`, `early_warning`, `admin_alerts`, `attendance_summary()`, `fee_overview`, `fee_statement`, `merit_totals_by_class`, `merits_family`, `merits_teacher`, `sba_family`, `sba_teacher`, `sba_grid`, `study_family`, `study_teacher`, `driver_roster`, `broadcast_status`, `parent_incident_summaries`, `ministry_*`) is **POST only** (a GET returns 405), counts against the 600-a-minute read limit and writes one `audit_log` row (`list_open`, `new_data = {fn, rows}`). More than 3,000 rows in 10 minutes alerts the school admins and the platform owner ("Many names and lists opened", once per 10 minutes); more than 20,000 rows in an hour is refused (`rate_limited`). Both numbers are guesses, in `private.list_watch_settings`.

### Request size

`api_guard.pre_request` refuses any API request over 1 MB, a request with a nonsense `Content-Length`, and a chunked request with no length (`invalid_input`, 400). The Edge Functions read at most 16 KB of JSON (`upload` 2 KB) and refuse more.

### Phone PIN (Edge Function `pin`)

`POST /functions/v1/pin` with JSON. CORS: the app's origins. The PIN is never stored on the phone; the phone keeps only a **non-extractable ECDSA P-256 device key** (WebCrypto, in IndexedDB) and the saved sign-in **sealed** with AES-GCM under a **256-bit wrapping key** that only the server holds. Signatures are WebCrypto's format (P1363, r‖s, 64 bytes), base64. Public keys are SPKI, base64.

| Action | Token | Request | Success | Errors |
|---|---|---|---|---|
| `set` | the person's (fresh: under 5 minutes; staff need the code) | `{action:'set', pin:'493817', public_key, signature, label?}`, where `signature` signs the text `scholarhelm-pin-set\n<public_key>` | 200 `{device_id, wrapping_key}` (wrapping key: 32 bytes, base64; seal the saved sign-in with it, then forget it) | 401 `not_signed_in`; 403 `reauth_required`, `mfa_required`; 429 `rate_limited` (10 a day); 400 `easy_pin` (repeats, runs, common PINs, fewer than 3 different digits), `invalid_input` (not 6 digits), `bad_device` (signature does not match) |
| `challenge` | none | `{action:'challenge', device_id}` | 200 `{nonce}` (64 hex, valid 2 minutes, one use) | 429 `{error:'wait', wait_seconds}`; 404 `pin_not_set` (removed, wiped or never set: sign in with the password) |
| `unlock` | none | `{action:'unlock', device_id, nonce, pin, signature}`, where `signature` signs `scholarhelm-pin-unlock\n<device_id>\n<nonce>` | 200 `{wrapping_key}` | 401 `{error:'pin_wrong', tries_left, wait_seconds}`; 401 `{error:'pin_reset', tries_left:0}` (fifth wrong PIN: key and PIN deleted, that sign-in ended on the server; the sealed copy can never be opened, sign in with the password); 401 `bad_device` (wrong device key: does not count as a PIN try); 409 `challenge_expired`; 404 `pin_not_set` |
| `remove` | the person's | `{action:'remove', all?:true}` | 200 `{removed}` | 401 |

Server side: scrypt N=2^14, r=8, p=1, 32-byte output, 16-byte salt, stored as `scrypt$N$r$p$salt$hash` in `private.trusted_phones` (not reachable from the browser). N was 2^16 until the loopholes round; lowered to stay under a 200 ms CPU limit (41–64 ms measured in the local Edge Runtime; the trade-off is in `docs/THREAT-MODEL.md`). Hashes stored with N=2^16 still check, because N is read from the stored value. The slow hash runs only after the device signature checks out. The PIN row is tied to the sign-in (session): when that sign-in ends (sign out, sign out everywhere, the fifth wrong PIN, Supabase revoking it), the wrapping key is deleted by a trigger on `auth.sessions`. At most 5 PIN phones per person; a PIN lasts 30 days from last use. Other functions: `pin_begin` (called by the Edge Function with the person's token), `pin_remove(p_all)`, `my_pin_phones()` (browser); `pin_save`, `pin_challenge`, `pin_lookup`, `pin_finish` (service key only).

### Password reset by emailed link (security v3; replaced the emailed code)

The typed 6-digit reset code and the `reset` Edge Function were retired on 15 December 2026 (security v3, feature 2). Now:

1. "Forgot your password?" on the sign-in page opens `/forgot-password`. The app sends `POST /auth/v1/recover` `{email, gotrue_meta_security?: {captcha_token}}` itself (`requestPasswordReset` in `app/src/lib/supabase.ts`), without the sign-in library's PKCE step, so the link works on any device. Whatever the answer (sent, unknown email, too many requests, a server error), the screen says "If that email is registered, we've sent a reset link." after the same minimum wait (1.5 s).
2. Supabase Auth emails the link `{{ .SiteURL }}/reset-password?token_hash={{ .TokenHash }}&type=recovery` (template `supabase/templates/recovery.html`, subject "Reset your ScholarHelm JA password"), valid 15 minutes, once.
3. `/reset-password` takes the link out of the address bar and calls `verifyOtp({ token_hash, type: 'recovery' })`. If the person has an authenticator app, its code comes next (Supabase Auth refuses a password change from a sign-in without it: `insufficient_aal`). Then "Set a new password" (the app's rules: 15 characters or more, not common, not their name or school) and `PUT /auth/v1/user {password}`.
4. Then `sign_out_other_devices()`.

| Function | Who | Returns | Errors |
|---|---|---|---|
| `sign_out_other_devices()` | signed in (any level) | the number of other sign-ins ended | `invalid_input` (a token with no sign-in id); `rate_limited` (over 20 an hour) |

It ends every other sign-in of the caller on the server (Supabase Auth already ends them when the password changes; this also ends any made since), forgets the trusted devices and unlock keys of those sign-ins and every remembered device except this one, and writes `sign_out` to the audit log.

`code_try_check` and `code_try_record` (service key only) now take only `pin` and `setup`; `reset_code_cancel` is gone. Set-up codes (`accept_guardian_invite`) use the same growing waits and return `{linked:false, wait_seconds, message}`.

**Hidden email code.** Every Supabase Auth email (reset link, sign-in link) also makes a code that `/auth/v1/verify` accepts. It is now 10 digits (`auth.email.otp_length = 10`), not 6, so it cannot be guessed in its 15 minutes. The sign-in link email (`/auth/v1/otp`, which Supabase Auth cannot switch off on its own) uses `supabase/templates/magic_link.html`, which shows neither a link nor the code. API test: `reset › six-digit hidden code no longer accepted`.

### Sign out everywhere

`sign_out_everywhere()` (any signed-in person, POST): ends every Supabase sign-in of the account (`auth.sessions`), forgets remembered phones and PIN phones, audited. Returns the number of sign-ins ended. The app also calls `supabase.auth.signOut({ scope: 'global' })`.

### Uploads (Edge Function `upload`)

Direct uploads to `crests`, `absence-notes`, `homework` and `reports` are refused. Every file goes through the private `inbox` bucket (PNG, JPEG or PDF by stated type, 5 MB; nobody can read it back):

1. Upload to `inbox/<school>/<own user id>/<random uuid>.bin` (Storage API, the person's token).
2. `POST /functions/v1/upload` with the person's token: `{purpose, school_id, ref_id, inbox_path}`. `purpose`: `crest` (admin, fresh sign-in, no `ref_id`), `absence_note` (`ref_id` = the child; guardian; photos switched on), `homework` (`ref_id` = the homework; its teacher or an admin).
3. The function runs `upload_check` as the person, reads and **always deletes** the inbox copy, and decides the kind from the first bytes:
   * SVG or any markup: 415 `svg_refused`. Anything else not allowed for the purpose: 415 `wrong_type`.
   * PNG/JPEG: header size checked first (at most 2 megapixels, 2 MB), then decoded and re-encoded with pinned WASM codecs (jSquash 1.6.0 / 3.1.1 / 2.1.1). Crests stay PNG (or JPEG), at most 512 px; other pictures become baseline JPEG (quality 85), kept at their size (at most 2 megapixels). 413 `too_large`, 422 `unreadable`.
   * PDF (homework): parsed with pdf-lib 1.17.1, including compressed object streams; refused with 422 `{error:'pdf_active_content', found:[...]}` for `/JavaScript /JS /Launch /OpenAction /AA /EmbeddedFile(s) /RichMedia /XFA`; 422 `pdf_unreadable` for damaged, empty or encrypted PDFs.
4. Stores the clean copy, records it (`upload_record`), then for a crest calls `set_school_brand` and for homework `attach_homework_file`, as the person.
5. Returns 200 `{bucket, path, kind, bytes, width?, height?}`. An absence photo's `path` is then passed to `submit_absence_note`, which accepts only a path the upload check made for that parent and child.

| Function | Who | Inputs | Checks | Returns |
|---|---|---|---|---|
| `upload_check` | P, T, A | purpose, school, ref | as above; 30 an hour | `{bucket, folder, kinds, max_side}` |
| `set_school_brand` | A (fresh) | school, crest path or null | path made by the upload check for this admin within 1 hour; PNG or JPEG name; 20 an hour; audited | `{crest_path}` |
| `attach_homework_file` | T, A | homework, path | teaches it; path made by the upload check | nothing |

Homework files can be opened only by the class (its students, their parents, its teachers) and the school admin.

### CAPTCHA (Cloudflare Turnstile)

Supabase Auth checks a Turnstile answer on sign-in with a password, password reset emails and OTP requests when `auth.captcha.enabled` is true. The app passes it as `options.captchaToken`. Locally the config holds Cloudflare's published **test** secret (`1x0000000000000000000000000000000AA`, always passes; site key `1x00000000000000000000AA`); it is switched off by default because Supabase Auth must reach `challenges.cloudflare.com`. `scripts/test-captcha.sh` switches it on to test that a sign-in without an answer is refused. On the hosted project it stays off until the owner gives a real key (Dashboard > Authentication > Bot and Abuse Protection); real keys never go in the repository.

## Sign-in v2: stay signed in, unlock, devices (added 15 December 2026)

Design and owner steps: `docs/OWNER-SETUP-SIGNIN.md`. Tests: `supabase/tests/database/21_signin_v2.test.sql`, `scripts/api-signin-test.mjs`, `supabase/functions/tests/unlock.test.ts`, `app/e2e/signin.spec.ts`.

### Trusted devices (authenticator code on a new device only)

- `rls.aal2()` is now `rls.code_aal2() or rls.on_trusted_phone()`. `rls.on_trusted_phone()` is true only when the signed token's session id is linked to a remembered device of the same person that is not revoked or expired, and the person still has a verified authenticator.
- `remember_this_phone` (existing name): after a fresh code (`aal2` from the code itself, not from a trusted device) returns `{token, expires_at}`, a one-time 256-bit secret; the server keeps its SHA-256 only. Lasts 365 days from last use; keeps the 10 newest per person. Audited.
- `use_remembered_phone(p_token text)`: links the current sign-in to that trusted device and renews it. Returns true when the device is still trusted.
- `my_context()` no longer returns time-out fields; `mfa_rule` is `once_per_device` for staff and `optional` for families.

### Unlock (Edge Function `unlock`, gateway JWT check off, it checks the person itself)

POST JSON `{action, ...}` with the person's own bearer token.

| Action | Inputs | Output |
|---|---|---|
| `register` (bearer token needed) | `credential_id`, `public_key` (SPKI, base64), `alg` (-7 or -257), optional `label` | `{device_id, wrapping_key}`: the 256-bit key for this sign-in |
| `challenge` | `device_id` | `{nonce, credential_id}`, one use, 2 minutes; 429 `wait` after too many tries |
| `unlock` | `device_id`, `nonce`, `credential_id`, `authenticator_data`, `client_data_json`, `signature` | `{wrapping_key}` only after the signature, challenge, origin (`APP_ORIGINS`), rpId hash and user-present plus user-verified flags all check out; otherwise 401 `not_verified`. 10 bad signatures revoke the record. |
| `remove` (bearer token needed) | optional `all: true` | `{removed}` |

SQL behind it: `unlock_begin` (signed-in person), `unlock_save`, `unlock_challenge`, `unlock_lookup`, `unlock_finish` (service role only), `unlock_remove`. The key is deleted when its sign-in ends.

### Devices signed in

- `my_devices()`: `[{id, user_agent, signed_in_at, last_used_at, this_device, unlock}]` from the person's own Supabase sign-ins. No internet address.
- `sign_out_device(p_session uuid)`: ends one of the person's own sign-ins (its refresh tokens stop working at once) and forgets its trusted-device link and unlock key. Audited.
- `sign_out_everywhere()`: as before, now also revokes every trusted device and unlock key. Audited "Signed out of all devices".
- `admin_sign_out_staff(p_membership uuid)`: a school admin of that membership's school only; the membership must be a staff role (`school_admin`, `teacher`, `driver`). Ends every sign-in of that person and forgets their trusted devices and unlock keys. Refuses other schools, family memberships and non-admins (`PT403 not_allowed`). Rate limited and audited with the school id.
- `list_my_sessions` now returns `ip` as null.


## Security v3 (added 15 December 2026)

The owner's "five security features" (items 1 to 4; item 5 was replaced by sign-in v2). Owner steps: `docs/OWNER-SETUP-SECURITY.md`. Tests: `supabase/tests/database/22_security_v3.test.sql`, `scripts/api-security-v3-test.mjs`, `app/e2e/security-v3.spec.ts`.

### Authenticator app and backup codes (feature 1)

Setting up and confirming the authenticator is Supabase Auth's own (`/auth/v1/factors`, TOTP, free on every plan). Its QR code is an SVG picture; the app shows it with `<img>` only after checking it is a plain SVG (`safeQr` in `app/src/auth/MfaScreens.tsx`). Backup codes and removal are ours:

| Function | Who | Inputs | Checks | Returns |
|---|---|---|---|---|
| `make_backup_codes` | anyone with a working authenticator | none | the code typed on this sign-in (`aal2` in the token itself, not a trusted device or a backup code) in the last 5 minutes (`reauth_required`); 10 a day; audited | `{codes: [10 × 'xxxx-xxxx-xxxx'], made_at}`. Shown once: the server keeps only `sha256(user_id ':' code)`. Old codes are deleted |
| `backup_codes_status` | signed in | none | | `{left, made_at, authenticator, required, factors}` (never a code) |
| `use_backup_code` | a sign-in that still needs the code | `p_code` (any case; spaces and dashes ignored) | growing waits per account (1, 2, 4 … s, at most 15 minutes; while one runs no code is checked); 30 an hour; the fifth wrong code in a row ends this sign-in on the server | `{ok:true, codes_left}`: this sign-in (its session id) is linked to the code, and `rls.aal2()` is true for it. `{ok:false, error}` with `code_wrong` (+ `wait_seconds`), `wait`, `signed_out`, `no_authenticator` |
| `remove_authenticator` | signed in | `p_factor`, `p_password` | a code typed on this sign-in in the last 5 minutes (`mfa_required`, `reauth_required`); the factor is the caller's (`not_found`); staff, teachers, drivers, admins and the Ministry cannot remove their last one (`not_allowed`); the password is checked against Supabase Auth's stored bcrypt hash, with growing waits; 10 an hour; audited | `{ok:true}` (backup codes and trusted devices go too when none is left), or `{ok:false, error:'password_wrong'|'wait', wait_seconds}` |

- `rls.aal2()` is now `rls.code_aal2() or rls.on_trusted_phone() or rls.backup_code_session()`.
- A trigger on `auth.mfa_factors` refuses Supabase Auth's own `DELETE /auth/v1/factors/{id}` for a verified factor (it needs only a code). Unfinished set-ups and deleting a whole account still work. On a project where the trigger cannot be made, the migration says so (see `docs/OWNER-SETUP-SECURITY.md`).
- Tables `private.mfa_backup_codes` and `private.backup_code_sessions`: RLS on, no browser grants.

### Password sign-in with lockout (Edge Function `sign-in`, feature 4)

`POST /functions/v1/sign-in` `{email, password, captcha_token?}` with the public key in `apikey` (gateway JWT check off). The app calls it for every password sign-in (`passwordSignIn` in `app/src/lib/supabase.ts`) and keeps the sign-in it returns with `setSession`.

| Result | Meaning |
|---|---|
| 200, Supabase Auth's sign-in (`access_token`, `refresh_token`, `user`, ...) | Right password; the count for this address is cleared. |
| 400 `{error:'invalid_credentials'}` | Wrong password, or no account with this address (the same answer). |
| 429 `{error:'locked', until}` | The fifth wrong password in 15 minutes, or a try while locked: locked until `until` (15 minutes from the fifth). The same for an address with no account. |
| 400 `{error:'captcha_failed'}` | The Turnstile answer was missing or refused (CAPTCHA on). Not counted. |
| 429 `{error:'too_many'}` | Supabase Auth's own per-address limit. Not counted. |
| 400 `invalid_input`, 502/503 `unavailable` | Bad input; Supabase Auth or the database did not answer. |

Every answer but a sign-in takes at least 400 ms. The function passes the person's internet address (`cf-connecting-ip`, else the first `x-forwarded-for`) on to Supabase Auth as `X-Forwarded-For`.

| Function | Who | Returns | Errors |
|---|---|---|---|
| `sign_in_check(p_email)` | service key only | `{locked, until}` | `invalid_input` |
| `sign_in_record(p_email, p_ok)` | service key only | `{locked, failures, until?}`; a right password clears the count; the fifth wrong one in 15 minutes locks the address (and its account) for 15 minutes and writes `security_alert` to the audit log | `invalid_input` |
| `locked_accounts(p_school)` | school admin of that school, with the code | `[{user_id, name, role, locked_at, locked_until}]` for accounts of that school (staff, families, students) locked now | `not_allowed` |
| `unlock_account(p_school, p_user)` | school admin of that school, with the code | `true`; clears the lock and the count, writes `update` on `private.account_locks` to the audit log | `not_allowed` (not an admin there), `not_found` (not of that school, or not locked), `rate_limited` (over 30 an hour) |

Counts and locks are kept per SHA-256 of the email address in `private.sign_in_failures` and `private.account_locks` (row security on, no browser grants). The free **custom access token hook** `private.hook_custom_access_token` refuses a password sign-in (429) while the account is locked, also one sent straight to `/auth/v1/token`; all other tokens pass with their claims unchanged. Wrong passwords sent straight to `/auth/v1/token` are not counted (only Supabase's paid password hook could see them).

## Step 4 and 4b (added Wednesday 16 December 2026)

Every function below is `security definer`, starts by checking the sign-in, and is refused to signed-out callers. Errors are the usual `not_allowed` (403), `invalid_input` (400), `not_found` (404), `conflict` (409) and `rate_limited` (429). Functions marked **logged** are lists of personal data: they are POST only (volatile), counted in the 600-reads-a-minute limit and written to the audit log as one `list` row with the number of rows returned, like `register_marks`.

### Accounts with one-time set-up codes

`POST /functions/v1/create_accounts` `{school_id, source: 'invite' | 'import', people: [...]}` with the admin's own token (gateway JWT check off; the function checks the token itself). Each person is `{kind: 'parent' | 'student' | 'staff', first_name, last_name, email?, phone?, student_number?, class?, children?: [student_number], role?}`.

1. `people_import_prepare` runs **as the admin**: school admin of that school, a sign-in within the last 5 minutes (`reauth_required`), at most 20 calls an hour per admin and 1,000 people a day per school. It checks every row (formats, duplicates, existing email or phone, cells starting with `= + - @`, tab or carriage return) and either refuses the whole file with `{ok: false, errors: [{row, field, error}]}` (returned as 422 `rows_refused`) or keeps one set-up row per person and returns the codes.
2. The function creates each account with the service key, with no password, and links it with `accounts_finish` (service key only). If that fails the account and its code are removed (`accounts_cancel`) and the row reads `account_not_made`.

200 `{accounts: [{row, name, kind, ok, login, code, expires_at, class?, student_number?}]}`. A code is 10 letters and digits (no 0, O, 1, I or L), lasts 7 days and is stored only as a SHA-256 hash. Students sign in with `<number>@<school code>.students.scholarhelm.invalid`, which the app builds from the school code and student number.

`POST /functions/v1/set-up` (signed out, public key only):

| Body | Result |
|---|---|
| `{action: 'parishes'}` | 200 `{counts: {parish: n}}` for the picker |
| `{action: 'schools', parish}` | 200 `{schools: [{id, name, short_code, school_type}]}`, the schools of that parish only (no list of every school) |
| `{action: 'claim', email \| school_code + student_number, code, password}` | 200 `{ok, login}`; 400 `weak_password` (under 15 characters or refused by Supabase Auth), 400 or 429 `wrong_code` with `wait_seconds` (the growing waits of step 3), 400 `new_code_needed` after 5 wrong codes, 400 `invalid_input` |

Step 4c: a parent's `children` may name a student number from a student row in the same call. `people_import_prepare` returns the students first, then everyone else; `accounts_finish` links the parent to those children by number (it refuses with `not_found` if the child was not made). If any account in the call cannot be made, `create_accounts` calls `accounts_undo(p_setup)` (service key only: removes the links, the membership and a student record that set-up made, and voids the code) for every account it made, deletes those sign-in accounts, voids the codes not reached, and answers 502 `{error: 'import_undone', row}`.

A used code never works again. `people_new_setup_code(p_school, p_user)` (school admin, fresh sign-in) makes a new code for an existing account (a membership or student id) and cancels the old one.

### Undo and SBA stages

| Function | Who | Effect |
|---|---|---|
| `remove_merit(p_merit_id, p_reason?)` | the teacher who gave it (or a school admin) | Deletes the merit point; the audit log keeps the row and the reason |
| `delete_study_list(p_list_id)` | the teacher who posted it | Deletes the list and its ticks |
| `set_sba_stage_done(p_stage_id, p_student_id, p_done)` | a teacher of that class and subject | `p_done = false` unticks a stage; audit-logged |
| `add_sba_stage(p_assessment_id, p_title, p_due_on)` | a teacher of that class and subject | Adds a stage, at most 8 per SBA |

### Calendar, slips, meetings

| Function | Who | Returns or does |
|---|---|---|
| `school_calendar(p_school, p_from, p_to)` | anyone of that school (in the event's audience) | `[{id, from, to, kind, title, details}]`, with term starts and ends and the school's holidays added; `kind` is `term`, `holiday`, `exam` or `event` |
| `add_calendar_event(...)`, `remove_calendar_event(p_event)` | school admin | 60 changes an hour |
| `send_permission_slip(p_class, p_title, p_details, p_event_on, p_reply_by)` | a teacher of that class, or school admin | Notifies each family; 20 a day |
| `answer_permission_slip(p_slip, p_student, p_yes, p_signed_name, p_signature, p_declared, p_note?)` | a guardian of that child | Yes or No, **signed** (step 4c): typed full name (letters, spaces, hyphens, apostrophes; 2 to 80), `p_declared` must be true ("I am the parent or guardian of ..."), `p_signature` is the drawing as strokes `[[x, y, x, y, ...], ...]` (whole numbers, x 0 to 320, y 0 to 120, at most 40 strokes, 600 points a stroke, 1,200 points, 16 KB) or null for the typed name alone. Returns `{answer, signed_name, answered_at, signature_kind}`. A first answer is accepted until the day itself; a change only up to the answer-by date, and only with a new signature. 60 an hour |
| `remind_permission_slip(p_slip)` | the sender | Once per slip, only to families who have not answered |
| `staff_permission_slips(p_school)` **logged** | teacher (own classes) or admin | Slips with answer counts |
| `permission_slip_status(p_slip)` **logged** | the class's teachers or admin | Each child: yes, no or waiting; for a signed answer the typed name, the signature strokes (or `typed`), the parent or guardian line, the time and the signer's account name |
| `family_permission_slips()` **logged** | parent | Slips for their own children, with their signed answer and `can_answer` (false after the day itself, or after the answer-by date once answered) |
| `open_meeting_slots(p_school, p_day, p_start, p_count, p_minutes, p_place?)` | teacher | Opens a run of slots; 30 an hour |
| `book_meeting(p_slot, p_student, p_note?)` | a guardian of a child the teacher teaches | One booking per slot (unique index in the database: a second booking is `conflict`), one per teacher per child |
| `cancel_meeting_booking(p_booking)`, `cancel_meeting_slot(p_slot)` | the parent who booked or the teacher | |
| `family_meetings()` **logged**, `teacher_meetings()` **logged** | parent, teacher | Their own slots and bookings only |

### Weekly summary, report card, hand-in, search

| Function | Who | Returns or does |
|---|---|---|
| `weekly_summary(p_day?)` **logged** | parent (own children) | One card per child for the school week (Monday to Friday): attendance, homework done and due, new released marks, merits, needs attention |
| `save_report_card(p_student, p_term, p_comment, p_release?)` | form teacher of that class or school admin | Saves the comment; releasing notifies the family |
| `term_report(p_student, p_term?)` **logged** | staff who teach the child and the school admin; the family and the student only once released | `{ready: true, ...}` with subjects, marks, grades, comments and attendance; before release a family gets only `{ready: false, term, term_id}` |
| `report_class_list(p_class, p_term)` **logged** | form teacher or admin | The class with report status |
| `term_report_download(p_student, p_term)` (step 4c) | a guardian of the child, staff who teach the child, or the school admin; not the student | Fresh sign-in (`reauth_required` otherwise), released reports only (`not_found` for a draft, even for staff), 30 an hour; the report as `term_report` gives it plus `demo`, `downloaded_by` and `downloaded_at`; written to the audit log as `export` on `report_cards`. The app turns it into a PDF |
| `upload_check('handin', p_school, p_homework)` | the student the homework is for | Inbox path for a photo or PDF; the `upload` Edge Function checks and shrinks it as in step 3, then calls `attach_handin_file` |
| `homework_handins(p_homework)` **logged** | a teacher of that class and subject | Each student: handed in or not, when, and the file if any |
| `staff_search(p_school, p_q)` **logged** | teacher (only students and classes they teach) or admin (whole school) | At most 30 students, and the matching classes with their pupil counts; `%` and `_` are taken literally; 120 searches an hour |

Families and students get `not_allowed` from `staff_search`, `homework_handins`, `report_class_list` and the staff lists.

### Sending set-up codes (step 4c)

WhatsApp needs no server: the app builds a `https://wa.me/<number>?text=...` link (or `https://wa.me/?text=...` with no number) holding the first name, the code, the set-up address and the last day.

Edge Function `send-setup-code` (gateway JWT check off; it checks the person itself), POST JSON:

| Body | Who | Answer |
|---|---|---|
| `{action: 'status'}` | any signed-in person (checked with Supabase Auth) | `{email: boolean}`: true only when `RESEND_API_KEY`, `SETUP_EMAIL_FROM` and an https address in `APP_ORIGINS` are set. 401 `not_signed_in` without a valid token |
| `{action: 'email', setup_id, code}` | the school admin, with their own token | 400 `invalid_input` for a badly shaped id or code; 503 `email_off` while off; otherwise asks `setup_code_for_email` as the admin, then sends one plain-text email through `https://api.resend.com/emails`: 200 `{sent: true}` or 502 `email_not_sent` |

`setup_code_for_email(p_setup, p_code)` (authenticated): school admin of that set-up's school, fresh sign-in, 60 an hour; refuses students and hidden student addresses (`invalid_input`), and a used, voided, expired or wrong code (`not_allowed`); writes "Set-up code sent by email" to the audit log (never the code) and returns `{email, first_name, school, expires_at}`, the address the account signs in with. So the email can go to nobody else.

Phone numbers (step 4c): `people_import_prepare` accepts Jamaican mobiles with area code 876 or 658 (`private.jamaica_phone` tidies spaces, dashes, dots, brackets and a missing +1; stored as `+1876...` or `+1658...`); `private.account_setups.phone` has the same check.

`create_accounts` now also returns `setup_id` for each account made (`people_new_setup_code` already did).

### Hidden roles off on the server

`private.role_switches` holds `driver` and `ministry_viewer`, both off. While off, `rls.role_enabled` is false, every driver and Ministry function answers `not_allowed`, and their read rules match nothing. The test runners switch them on for the older tests that check how they work, and off again at the end.

## Delete my account (added Monday 28 December 2026, Checkpoint 7)

`POST /functions/v1/delete-account` `{confirm: "DELETE"}` with the person's own token (gateway JWT check off; the database checks the person). The app calls it from Settings, Delete my account (`app/src/screens/account/DeleteAccount.tsx`), after the person has confirmed it's them (password, authenticator code, or a fresh Google or Apple sign-in) and typed DELETE.

| Result | Meaning |
|---|---|
| 200 `{deleted: true}` | Done at once: the details below are removed and the Supabase Auth user is deleted with the service key, which ends every sign-in on every device. |
| 200 `{deleted: false, demo: true}` | A demo account (`profiles.is_demo`): nothing was deleted; the attempt is written to the audit log. |
| 400 `invalid_input` | Not "DELETE", or no body. |
| 401 `not_signed_in` | No token, an expired token, or an account already deleted. |
| 403 `reauth_required` | The last proof of who they are is more than 5 minutes old. |
| 409 `last_admin {detail}` | The only school admin of a school: "You are the only school admin at [school]. Add another school admin first, then delete your account." |
| 429 `rate_limited` | More than 5 tries in an hour. |
| 502 `auth_delete_pending` | The details are gone but the sign-in could not be deleted after 3 tries; asking again tries again (the database part answers "again" and does nothing twice). The account cannot be used in the meantime. |

| Function | Who | Returns | Errors |
|---|---|---|---|
| `delete_my_account(p_confirm)` | the signed-in person, for their own account | `{deleted, user_id, again}` or `{deleted: false, demo: true}` | `not_signed_in`, `invalid_input`, `reauth_required`, `rate_limited`, `last_admin` |
| `delete_my_account_check()` | the signed-in person | `{demo, last_admin_of}` so the sheet can say so before the steps | `not_signed_in` |

What `delete_my_account` removes: push subscriptions, the person's own notifications and notice reads, My Bus Zone, bus preferences and notify-me requests, trusted devices and remembered phones, platform operator rows. Guardian links are ended with `removed_how = 'account_deleted'`; a student record keeps the record but loses its sign-in (`students.user_id` emptied); memberships are ended; the profile is kept as "Deleted account" with no phone or email, so school records that name the person still add up. School records (attendance, marks, reports, messages) are not touched. Who is told (in-app notices): a student's linked parents and the school admins; for a parent, the school admins; for staff, the other school admins. Each school gets one audit row (table `accounts`) with ids only; the audit rows written while deleting keep only ids and dates.

`profiles.id` no longer cascades from `auth.users` (many school-record tables point at profiles); the trigger `scholarhelm_account_deleted` on `auth.users` removes the profile when nothing points at it and otherwise keeps the "Deleted account" tombstone. `private.account_deletions` lists deleted accounts so an old token is refused by `require_signed_in`.

## Helm AI, the school assistant (added Tuesday 29 December 2026 as "@Helm"; renamed "Helm AI" in Stage 3, 1 January 2027)

`POST /functions/v1/helm` `{question, school_id, role, student_id?, tutor?}` with the person's own token (gateway JWT check off; the database checks the person). Every read inside the function uses that token with the public key, so the row rules decide what it sees; it never reads the service key. Setup of a real AI service: `HELM-SETUP.md`.

| Result | Meaning |
|---|---|
| 200 `{answer, key?, sources[], draft?, quiz?, steps?, refused?, remaining, limit, mode}` | `key` `{text, percent?, kind?, band?}` is the number to show first (the app colours it with the shared grading function). `sources` `[{label, route}]` say where it came from. `draft` `{kind: message \| note \| report_comment, text, target}` is for the person to check; nothing is saved or sent. `refused` names why a question was not answered (`other_student`, `other_class`, `other_school`, `unsafe`, `off_topic`, `wellbeing`). `mode` is `demo` or `provider`. |
| 400 `invalid_input` | No question, over 500 characters, or a bad school or role. |
| 401 `not_signed_in` | No token, or the database did not accept it. |
| 403 `not_allowed` | Not that role at that school (or a staff sign-in without the authenticator code). |
| 403 `helm_off {reason}` | `school_off`, `role_off`, `under_13`, `coming_soon` (a real school before the attorney gate), `role_not_supported`. |
| 429 `rate_limited {detail}` | Today's questions are used up ("You have asked 30 questions today, the most for one day. Try again tomorrow."). |

Function settings (Supabase secrets): `HELM_PROVIDER` = `demo` (default) \| `anthropic` \| `xai`; `HELM_MODEL` (no default); `ANTHROPIC_API_KEY` or `XAI_API_KEY`. Missing any of these means demo answers.

| Function | Who | Returns | Errors |
|---|---|---|---|
| `helm_status(p_school, p_role)` | the signed-in person | `{available, reason, limit, used, remaining}` (the app shows the button only when `available`) | `not_signed_in` |
| `helm_begin(p_school, p_role, p_question)` | the signed-in person (called by the function) | `{question_id, limit, remaining, demo}`; checks every rule again, takes one of today's questions and logs it | `not_signed_in`, `invalid_input`, `not_allowed`, `feature_off` (detail: the reason), `rate_limited` |
| `helm_finish(p_question, p_answered, p_refused)` | the person who asked, once | nothing | `not_signed_in`, `invalid_input`, `not_found` |
| `helm_admin_settings(p_school)` | that school's admin | `{enabled, parent_on, student_on, teacher_on, admin_on, daily_limit, real_data_approved, demo, asked_today}` | `not_signed_in`, `not_allowed` |
| `helm_save_settings(p_school, p_enabled, p_parent, p_student, p_teacher, p_admin, p_daily_limit)` | that school's admin | the settings, as above | `not_signed_in`, `not_allowed`, `invalid_input` (limit not 1 to 200) |
| `helm_question_log(p_school, p_before, p_limit)` | that school's admin | rows `{id, asked_at, role, asker, question, answered, refused}`, newest first, a page at a time (names logged as a list read) | `not_signed_in`, `not_allowed` |
| `helm_class_facts(p_school)` | a teacher | `{term, students[{name, class, absent_days, subjects[{subject, average}]}]}`, their own classes this term only (logged as a list read) | `not_signed_in`, `not_allowed` |
| `helm_school_trend(p_school)` | that school's admin | `[{week_of, percent, marks}]`, attendance by week this term | `not_signed_in`, `not_allowed` |

Tables: `helm_settings` (one row per school; no row means on for every role and 30 a day; admins of the school read it), `helm_questions` (the log; the person reads their own rows, the school's admins read the school's; nobody writes directly). `private.helm_launch` holds the real-data lock, set only by the owner by hand.
