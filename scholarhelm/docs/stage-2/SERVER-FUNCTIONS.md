# ScholarHelm JA: every server function (Stage 2 plan)

These are written and tested in Stages 3 and 5.

- **RPC:** a Postgres function, `SECURITY DEFINER`, `search_path = ''`, called from the app through Supabase.
- **Edge:** a Supabase Edge Function (Deno). It is used only where the private service key or an outside service (email, web push) is needed. The key is stored as a Supabase secret and never reaches the browser.

**Every function:**
1. reads the caller from the verified token (`auth.uid()`), never from the input;
2. checks the caller's active membership, role and capability, and requires MFA (`aal2`) for admin, counsellor and principal actions;
3. checks ownership: the class, child, route or school belongs to the caller;
4. validates every input (type, length, range, date order, allowed values);
5. applies rate limits where marked;
6. writes, bumps the version and adds an `audit_log` row (old and new values, device, time);
7. returns only what the caller is allowed to see.

Errors are returned as short codes with plain messages (for example `not_allowed`, `conflict`, `outside_school_hours`, `rate_limited`, `invalid_input`). They never include stack traces or data from other rows.

Who may call each function: **S** student · **P** parent · **T** teacher · **A** admin (principal, vice principal) · **D** driver · **M** Ministry · **O** platform operator · **any** anyone signed in · **anon** signed out. A capability in brackets, such as **T(counsellor)**, means only staff with that capability.

## 1. Accounts, sign-in and sessions

| # | Function | Type | Who | What it does |
|---|---|---|---|---|
| 1 | `app_status()` | RPC | anon, any | Returns live mode on or off and the banner text ("Demo data - not real"). |
| 2 | `auth-sign-in` | Edge | anon | Password sign-in with per-account lockout. Records the attempt in `sign_in_attempts` (hashed name) and returns the Supabase session. **Rate-limited** per account and per IP. |
| 3 | `my_context()` | RPC | any | The caller's memberships, schools, capabilities, MFA status and the school settings the app needs (messaging hours, features, timeouts). |
| 4 | `list_my_sessions()` | RPC | any | The caller's signed-in devices (device type, approximate place from IP, last active). |
| 5 | `end_my_session(session_id)` | RPC | any | Signs out one device. "Log out everywhere" uses Supabase's global sign-out from the app. |
| 6 | `record_sign_in` | Auth hook | system | Writes `sign_in` to the audit log and refuses deactivated memberships. GUESS: built on Supabase's Custom Access Token hook; to be confirmed on the free plan in Stage 3. |
| 7 | `update_my_profile(phone, email)` | RPC | any | Changes the caller's own contact details. An email change is confirmed by Supabase Auth. |
| 8 | `admin-invite-staff` | Edge | A | Invites a teacher, admin or driver by email, creates the membership and sets capabilities. MFA required. **Rate-limited.** |
| 9 | `set_member_capabilities(membership_id, capabilities)` | RPC | A | Only a principal can grant or remove `principal`. |
| 10 | `deactivate_member(membership_id, reason)` | RPC | A | Access ends at once; history is kept. |
| 11 | `admin-import-students` | Edge | A | Bulk CSV import of students. It has a dry-run preview showing every row error first. It optionally creates student sign-ins with temporary passwords, shown once and printable. **Rate-limited.** |
| 12 | `admin-reset-student-password(student_id)` | Edge | A, T (form teacher) | Sets a new temporary password; the old sessions end. |
| 13 | `create_guardian_invite(student_id, relationship, email or phone)` | RPC | A | Makes a single-use code; only its hash is stored. Returns the code once, plus a ready `wa.me` link and an email option. |
| 14 | `revoke_guardian_invite(invite_id)` | RPC | A | Cancels an unused invite. |
| 15 | `accept-guardian-invite(code)` | Edge | anon, P | Creates or uses the parent account, checks the code hash, limits attempts (10) and links the child. **Rate-limited.** |
| 16 | `unlink_guardian(link_id, reason)` | RPC | A | Removes a parent's access to a child (for example, a custody change). |
| 17 | `ministry-invite` | Edge | O | Creates a Ministry viewer with a national, region or parish scope. |
| 18 | `create-school` | Edge | O | Creates a school, its settings and its first admin invite. |

## 2. School set-up

| # | Function | Who | What it does |
|---|---|---|---|
| 19 | `update_school_profile(...)` | A | Name, crest, data protection officer contact. |
| 20 | `update_school_settings(...)` | A | Messaging hours, attendance alert level, timeouts, feature switches. Paid features (SMS, online payments) cannot be switched on until a provider is configured. |
| 21 | `upsert_academic_year`, `upsert_term` | A | The school year and its three term dates. |
| 22 | `upsert_class`, `delete_class` | A | Classes, grade level 1 to 13, form teacher (must be a teacher at the same school). |
| 23 | `upsert_subject`, `assign_class_subject` | A | Subjects (with PEP, CSEC or CAPE track) and who teaches them to which class. |
| 24 | `upsert_grading_scale` | A | The school's own grade bands. [Owner to fill in: grading scales used by the pilot school] |
| 25 | `upsert_timetable_slot`, `delete_timetable_slot`, `import-timetable` (Edge, CSV) | A | Timetable. |
| 26 | `update_student(student_id, fields, expected_version)` | A | Name, class or status changes; the old values go to the audit log. |
| 27 | `soft_delete(table, id, reason)`, `restore(table, id)` | A | Hides a record, or brings it back within 30 days. |

## 3. Consent and privacy

| # | Function | Who | What it does |
|---|---|---|---|
| 28 | `current_privacy_notice()` | anon, any | The published plain-English notice. |
| 29 | `give_consent(student_id, notice_id, purposes)` | P | Records consent with the notice version and date. |
| 30 | `withdraw_consent(consent_id, reason)` | P | Records the withdrawal and tells the school admin. |
| 31 | `submit_data_request(student_id, kind, details)` | P | Asks to see, correct or delete a child's data. Sets the due date from the attorney-confirmed deadline [Owner to fill in]. **Rate-limited.** |
| 32 | `update_data_request(id, status, outcome)` | A | Works the request; overdue requests show on the admin home. |
| 33 | `export-child-data(student_id)` | Edge | A (for a request) | Builds the child's data file (JSON and PDF summary), **excluding counsellor notes**. Logged as `export`. |
| 34 | `set_retention_rule(data_kind, keep_days)` | A | How long each kind of data is kept. |
| 35 | `record_breach`, `update_breach` | A, O | Breach record: detect, contain, record, notify. |
| 36 | `run_retention_cleanup()` | pg_cron, nightly | Deletes data older than each school's rules. |
| 37 | `purge_soft_deleted()` | pg_cron, nightly | Deletes records soft-deleted over 30 days ago. |

## 4. Attendance

| # | Function | Who | What it does |
|---|---|---|---|
| 38 | `submit_register(class_id, date, session, exceptions[], expected_version, client_event_id)` | T (class), A | The teacher sends only absent and late students; everyone else is marked present. A replay with the same `client_event_id` is ignored; a version conflict is returned, never overwritten. It creates late and absent notifications for the parents. |
| 39 | `correct_attendance(mark_id, status, reason, expected_version)` | T (same day), A | Keeps the old value. |
| 40 | `attendance_summary(student_id or class_id, term_id)` | S (own), P (child), T (class), A | Percentages present, late and absent, and at-risk flags against the school's alert level. |
| 41 | `submit_absence_note(student_id, from, to, reason, photo_path)` | P | The photo is uploaded first to the private bucket under the school's folder. **Rate-limited.** |
| 42 | `review_absence_note(note_id, approve, comment)` | T (class), A | Approval marks those days "excused" (old values kept). |
| 43 | `whatsapp_link(student_id, template)` | T, A | Returns a `wa.me` link with the message filled in for the parent's number. Nothing is sent automatically. |

## 5. Grades and reports

| # | Function | Who | What it does |
|---|---|---|---|
| 44 | `create_assessment`, `update_assessment`, `delete_assessment` | T (subject), A | Tests, coursework and SBA tasks per term. |
| 45 | `upsert_marks(assessment_id, marks[], expected_versions[])` | T (subject) | Each score must be between 0 and the maximum. Conflicts are returned per student. |
| 46 | `set_sba_status(assessment_id, student_id, status)` | T (subject) | SBA progress: not started, in progress, submitted, marked. |
| 47 | `admin_change_mark(mark_id, score, reason, expected_version)` | A | Correction with a required reason. |
| 48 | `save_report_comment(report_id, comment, expected_version)` | T (form teacher), A (principal comment) | |
| 49 | `publish_report_cards(class_id, term_id)` | A | Makes them visible to students and parents. The PDF is made in the app from published data. |
| 50 | `report_card_data(student_id, term_id)` | S, P, T, A | Everything needed to print one report card. |

## 6. Homework, timetable, notices and calendar

| # | Function | Who | What it does |
|---|---|---|---|
| 51 | `post_homework`, `update_homework`, `delete_homework` | T (subject) | Optional attachment in the private bucket. |
| 52 | `mark_homework_done(homework_id, done)` | S | Ticks or unticks. |
| 53 | `post_notice`, `update_notice`, `delete_notice` | A (any audience), T (own class only) | |
| 54 | `mark_notice_read(notice_id)` | any | Read receipt. |
| 55 | `notice_read_receipts(notice_id)` | A, T (own notices) | Who has and has not read it. |
| 56 | `create_event`, `update_event`, `delete_event` | A, T (own class) | Calendar. |
| 57 | `calendar_ics(token)` | Edge | any (personal link) | A calendar feed for the phone's calendar app; the link can be revoked. |

## 7. Messaging

| # | Function | Who | What it does |
|---|---|---|---|
| 58 | `start_conversation(student_id, staff_membership_id, subject)` | P (own child, child's teachers), T and A (class parents) | Only within school hours. |
| 59 | `send_message(conversation_id, body)` | P, T, A (participants) | Only within school hours set by the school. Outside hours it returns `outside_school_hours` with the opening time. **Rate-limited** (GUESS: 20 an hour per person). |
| 60 | `report_message(message_id, reason)` | P, T | The report button on every message. |
| 61 | `moderate_message(message_id, hide, reason)` | A | Hides or unhides; the record stays. |
| 62 | `review_message_report(report_id, decision)` | A | |
| 63 | `close_conversation(conversation_id)` | P, T, A | |

## 8. Bus and driver app

| # | Function | Who | What it does |
|---|---|---|---|
| 64 | `upsert_bus`, `upsert_route`, `set_route_stops`, `assign_driver`, `assign_rider` | A | Set-up. |
| 65 | `driver_today()` | D | The driver's routes and trips for today. |
| 66 | `driver_roster(trip_id)` | D | **Minimal data only:** first name, stop, one emergency parent phone. No grades, health data or address. |
| 67 | `start_trip(route_id, client_event_id)` | D | Starts the trip and allows location sharing for it. |
| 68 | `push_bus_position(trip_id, lat, lng, accuracy, heading)` | D (own active trip only) | Rejected when the trip is not active. Keeps only the latest point. **Rate-limited** (at most 1 every 10 seconds). |
| 69 | `mark_stop_reached(trip_id, stop_id, at, client_event_id)` | D | Works from the offline outbox. |
| 70 | `record_rider_event(trip_id, student_id, event, at, client_event_id)` | D | On, off, absent or not at stop. Notifies that child's parents ("boarded", "dropped off"). |
| 71 | `report_delay(trip_id, minutes, reason)` | D | Notifies the parents of riders on that trip. |
| 72 | `end_trip(trip_id)` | D, A | Stops location sharing and deletes the bus position. |
| 73 | `raise_sos(trip_id, lat, lng, note, client_event_id)` | D | Alerts the school admins at once (in-app and push) and the parent contacts of the children on that bus. Never rate-limited, never blocked. |
| 74 | `acknowledge_sos`, `resolve_sos` | A | |
| 75 | `parent_bus_status(student_id)` | P | The child's route, next stop, estimated arrival, boarded and dropped-off events, delay, and an SOS notice. |

## 9. Fees and canteen

| # | Function | Who | What it does |
|---|---|---|---|
| 76 | `upsert_fee_item`, `charge_fee(fee_item_id, class_id or student_id)` | A, T(fees_clerk) | |
| 77 | `record_payment(student_id, amount, method, received_on)` | A, T(fees_clerk) | Makes the next receipt number for the school. `online` is refused until a payment provider is set up. |
| 78 | `void_payment(payment_id, reason)` | A, T(fees_clerk) | Never edits; voids with a reason. |
| 79 | `fee_statement(student_id)` | P (child), A, T(fees_clerk) | What is owed, what was paid, receipts. |
| 80 | `canteen_record(student_id, kind, amount)` | A, T(fees_clerk) | Refused unless the school's `feature_canteen` is on (off by default). |

## 10. Welfare

| # | Function | Who | What it does |
|---|---|---|---|
| 81 | `report_incident(student_id, occurred_at, category, description, action_taken)` | T, A | |
| 82 | `review_incident(incident_id, status, share_with_parent, parent_summary)` | A, T(behaviour_lead) | The parent sees only the summary, and only if shared. |
| 83 | `parent_incident_summaries(student_id)` | P (child) | Shared summaries only. |
| 84 | `add_counsellor_note(student_id, text)` | T(counsellor), A(counsellor) | Encrypts the text with a key from Supabase Vault before storing it. MFA required. |
| 85 | `read_counsellor_notes(student_id)` | counsellor; principal only if the school allows | Decrypts and returns the notes; **every call is logged** as `read_confidential`. MFA and a recent sign-in required. |

## 11. Emergency broadcast and notifications

| # | Function | Who | What it does |
|---|---|---|---|
| 86 | `send_emergency_broadcast(kind, title, body, to_parents, to_staff, to_drivers)` | A | One tap from a prepared template (hurricane closure, early dismissal, lockdown). Creates notifications and receipts for every recipient and triggers web push. MFA required. **Rate-limited** (GUESS: 5 an hour per school, to stop accidental repeats). |
| 87 | `mark_broadcast_seen(broadcast_id)` | any recipient | |
| 88 | `broadcast_status(broadcast_id)` | A | How many have seen it, and who has not. |
| 89 | `send-push` | Edge (internal) | Sends web push to the saved subscriptions; removes dead ones. Called only by the database, never by the browser. |
| 90 | `save_push_subscription`, `delete_push_subscription` | any | |
| 91 | `mark_notifications_read(ids[])` | any | |

## 12. Ministry (aggregates only)

| # | Function | Who | What it does |
|---|---|---|---|
| 92 | `refresh_ministry_aggregates()` | pg_cron, nightly | Builds weekly and term totals by school, parish and region. Any group under 10 students is stored as "hidden" (no number). |
| 93 | `ministry_attendance(scope, from, to, group_by)` | M | Attendance and lateness rates within the user's scope. |
| 94 | `ministry_enrolment(scope, group_by)` | M | Enrolment counts by grade level (hidden under 10). |
| 95 | `ministry_register_completion(scope, from, to)` | M | How many classes take the register on time (school-level data, not pupil-level). |

## 13. Audit and internal helpers (never callable from the browser)

| # | Function | What it does |
|---|---|---|
| 96 | `private.write_audit()` | Trigger on every data table: writes old and new values to `audit_log`. |
| 97 | `audit_search(filters)` (RPC, A) | Searches the school's audit log. It is read-only, and the search itself is logged. |
| 98 | `private.hit_rate_limit(bucket, subject, max, window)` | Counts and refuses over-limit calls. |
| 99 | `private.require_member(school_id, roles[], capability)`, `private.require_aal2()` | Shared permission checks. |
| 100 | `private.is_guardian_of(student_id)`, `private.teaches_class(class_id)`, `private.teaches_subject(class_subject_id)`, `private.drives_trip(trip_id)` | Used by the RLS read policies. |
| 101 | `private.set_updated_at()`, `private.bump_version()`, `private.guard_live_mode()`, `private.block_demo_when_live()`, `private.audit_log_is_append_only()` | **Already written in Stage 2** (schema triggers). |
