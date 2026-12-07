# ScholarHelm JA: roles and permission matrix (Stage 2)

This is the rule book that Stage 3 turns into database policies and server functions, and that the Stage 3 tests must prove.

## 1. Roles

| Role | Who | Home screen shows "Today" first | Sign-in |
|---|---|---|---|
| Student | A pupil, account made by the school | Timetable, homework due, notices | Student number + password |
| Parent or guardian | Linked only to their own verified children | Children, alerts, bus, attendance | Email code, or email + password |
| Teacher | Any teaching staff | My classes, today's register, homework to post | Password + authenticator MFA |
| School admin | Principal, vice principal, office administrator | Attendance today, alerts, approvals, emergency button | Password + **required** MFA |
| Bus driver | Assigned to routes | Today's route, big buttons | Password + authenticator MFA |
| Ministry viewer | Ministry of Education and Youth or regional office | Aggregate trends for their scope | Password + MFA (recommended required) |

**Capabilities** are extra powers on a teacher or admin membership, not separate log-ins:

| Capability | Allowed on | Adds |
|---|---|---|
| `principal` | school admin | Final say on settings; reads counsellor notes **only** if the school's policy setting allows it (off by default). |
| `vice_principal` | school admin | Same as admin; cannot grant or remove `principal`. |
| `counsellor` | teacher or admin | Confidential notes (write, read; every open logged). MFA required. |
| `behaviour_lead` | teacher or admin | Reviews incidents for the whole school (the "Dean of Discipline" in the current demo). |
| `fees_clerk` | teacher or admin | Records and voids payments, charges fees. |

**My recommendations on the optional roles:**
- **Guidance counsellor:** keep it as a capability, not a sixth role. A counsellor is usually also a teacher. A separate log-in would mean a second password for the same person. The capability gives them the Counselling tab and nothing else extra.
- **School nurse:** leave it out of the pilot. Health records are the most sensitive data a school holds, and the attorney should advise first. The schema deliberately stores **no** health data. It can be added later as a capability with its own encrypted table.
- **Gate security** (in the current demo, not in the brief): leave it out of the pilot. If you want it back, it becomes a `gate` capability on a staff membership with a visitor log. This is your decision (see `STAGE-2-NOTES.md`).

## 2. How to read the matrix

- **R** = can read. The scope follows in brackets:
  - **own**: their own record;
  - **child**: children linked to them;
  - **class**: classes they form-teach or teach a subject in;
  - **subject**: only the subjects they teach;
  - **route**: routes they are assigned to;
  - **school**: their whole school.
- **C U D** = create, update, delete. **No role can ever write directly to a table.** Every C, U or D below happens only through the named server function (listed in `SERVER-FUNCTIONS.md`). That function re-checks the rule and records the change in the audit log.
- **D** is always a *soft* delete: hidden at once, recoverable for 30 days, then purged.
- **fn** = read only through a function that returns limited columns; no direct table read.
- **—** = no access at all.
- The **Admin** column covers school admin, principal and vice principal. Admin writes require MFA (`aal2`).
- The **Ministry** column is "—" on every school table. Ministry users only call the aggregate functions (row "Aggregates" at the end).
- **Signed-out visitors** can read nothing except the app status (demo banner) and the published privacy notice.

## 3. The matrix (all 61 tables)

### Platform and accounts

| Table | Student | Parent | Teacher | Admin | Driver | Ministry |
|---|---|---|---|---|---|---|
| app_settings | fn (banner only) | fn (banner only) | fn (banner only) | fn (banner only) | fn (banner only) | fn (banner only) |
| go_live_checks | — | — | — | — | — | — |
| schools | R (own school) | R (child's school) | R (school) | R (school); U profile fields | R (school) | R (names in scope) |
| school_settings | fn (hours, features) | fn (hours, features) | fn (hours, features) | R, U | fn (features) | — |
| profiles | R own; U own | R own; U own; R names of child's teachers | R own; U own; R names and phones of parents in class | R (school members); U contact fields | R own; U own; emergency phones via roster fn | R own |
| memberships | R own | R own | R own | R (school); C U D | R own | R own |
| ministry_scopes | — | — | — | — | — | R own |
| platform_operators | — | — | — | — | — | — |

`go_live_checks`, `app_settings.live_mode` and `platform_operators` are changed only by the owner in the Supabase dashboard (SQL). No app screen or API can change them.

### School structure and people

| Table | Student | Parent | Teacher | Admin | Driver | Ministry |
|---|---|---|---|---|---|---|
| academic_years | R (school) | R (school) | R (school) | R; C U | — | — |
| terms | R (school) | R (school) | R (school) | R; C U | — | — |
| classes | R own class | R child's class | R (school) | R; C U D | — | — |
| subjects | R (school) | R (school) | R (school) | R; C U D | — | — |
| class_subjects | R own class | R child's class | R (school) | R; C U D | — | — |
| grading_scales | R (school) | R (school) | R (school) | R; C U | — | — |
| students | R own | R child | R class | R; C (CSV import) U D | fn (first name + stop only) | — |
| guardian_links | — | R own links | R class | R; C U D | fn (emergency contact only) | — |
| guardian_invites | — | accept via fn | — | R; C, revoke | — | — |
| privacy_notices | R published | R published | R published | R; C draft (publishing needs the attorney-reviewed flag) | R published | R published |
| consents | — | R own; C; U (withdraw) | — | R | — | — |

### Attendance and grades

| Table | Student | Parent | Teacher | Admin | Driver | Ministry |
|---|---|---|---|---|---|---|
| attendance_registers | — | — | R class; C U (submit register) | R; U (correct, with reason) | — | — |
| attendance_marks | R own | R child | R class; C U (register, corrections same day) | R; U (correct, with reason; old value kept) | — | — |
| absence_notes | — | R own; C; D (withdraw while pending) | R class; U (approve or reject) | R; U | — | — |
| assessments | R own class | R child's class | R class; C U D (subject) | R | — | — |
| marks | R own | R child | R class; C U (subject; score must be ≤ max) | R; U (with reason; old value kept) | — | — |
| report_cards | R own (published) | R child (published) | R class; U (form-teacher comment) | R; U; publish | — | — |

A **student can never create or change** marks, attendance, assessments or report cards; Stage 3 tests this.

### Learning and notices

| Table | Student | Parent | Teacher | Admin | Driver | Ministry |
|---|---|---|---|---|---|---|
| timetable_slots | R own class | R child's class | R (school) | R; C U D | — | — |
| homework | R own class | R child's class | R class; C U D (subject) | R | — | — |
| homework_completions | R own; C D (tick and untick) | R child | R class | R | — | — |
| notices | R (audience: students, everyone, own class) | R (parents, everyone, child's class) | R (staff, everyone, own classes); C U D (own class notices) | R; C U D | R (drivers, everyone) | — |
| notice_reads | R own; C | R own; C | R own; C; R reads of own notices | R (school); C | R own; C | — |
| calendar_events | R (audience) | R (audience) | R (audience); C U D (own class events) | R; C U D | R (audience) | — |

### Messaging (parents and staff only)

| Table | Student | Parent | Teacher | Admin | Driver | Ministry |
|---|---|---|---|---|---|---|
| conversations | — | R own; C (school hours); U (close) | R own; C (school hours); U (close) | R (school) | — | — |
| messages | — | R own conversations; C (school hours, rate-limited) | R own conversations; C (school hours, rate-limited) | R (school); U (hide or unhide, with reason) | — | — |
| message_reports | — | R own; C | R own; C | R; U (review) | — | — |

Students have **no** access to messaging, so no private direct messages between students and adults are possible. Students read notices and tick homework; they send nothing free-form.

### School bus

| Table | Student | Parent | Teacher | Admin | Driver | Ministry |
|---|---|---|---|---|---|---|
| buses | — | R (child's bus) | — | R; C U D | R (assigned) | — |
| bus_routes | — | R (child's route) | — | R; C U D | R (route) | — |
| route_stops | — | R (child's route) | — | R; C U D | R (route) | — |
| route_drivers | — | — | — | R; C U D | R own | — |
| route_riders | — | R (child) | — | R; C U D | fn (roster: first name, stop, emergency phone) | — |
| bus_trips | — | R (child's route, today) | — | R | R own; C (start); U (delay, end) | — |
| trip_stop_visits | — | R (child's trip) | — | R | R own trips; C (stop reached) | — |
| trip_rider_events | — | R (child only) | — | R | R own trips; C (on, off, absent) | — |
| bus_positions | — | R (child's active trip, live) | — | R | C U (own active trip only) | — |
| sos_alerts | — | fn (simple alert for child's trip) | — | R; U (acknowledge, resolve) | R own; C | — |

Drivers never see grades, attendance, health data, home addresses, other routes or full names.

### Fees, welfare and emergency

| Table | Student | Parent | Teacher | Admin | Driver | Ministry |
|---|---|---|---|---|---|---|
| fee_items | — | R (child's) | fees_clerk only: R; C U | R; C U | — | — |
| fee_charges | — | R (child) | fees_clerk only: R; C; void | R; C; void | — | — |
| payments | — | R (child; receipts) | fees_clerk only: R; C; void | R; C; void (with reason; never edited) | — | — |
| canteen_ledger (off by default) | R own balance | R child | fees_clerk only: R; C | R; C | — | — |
| incidents | — | fn (only the shared parent summary) | R own reports; C. behaviour_lead: R (school); U (review) | R; U (review, share or not) | — | — |
| counsellor_notes | — | — | counsellor only: C; read via fn (logged) | principal: read via fn **only if** the school allows it (logged); never anyone else | — | — |
| broadcast_templates | — | — | R | R; C U D | — | — |
| broadcasts | — | R (sent to parents) | R (sent to staff) | R; C (one-tap send, MFA) | R (sent to drivers) | — |
| broadcast_receipts | — | R own; U (seen) | R own; U (seen) | R (who has seen it) | R own; U (seen) | — |
| notifications | R own; U (read) | R own; U (read) | R own; U (read) | R own; U (read) | R own; U (read) | R own |
| push_subscriptions | R own; C D | R own; C D | R own; C D | R own; C D | R own; C D | R own; C D |

Counsellor notes are **never** included in any export, report or data-access response, and are never shown to parents or students.

### Privacy, audit and security

| Table | Student | Parent | Teacher | Admin | Driver | Ministry |
|---|---|---|---|---|---|---|
| data_requests | — | R own; C; U (withdraw) | — | R; U (work the request, record outcome) | — | — |
| retention_rules | — | — | — | R; U | — | — |
| breach_records | — | — | — | R (school); C U | — | — |
| audit_log | — | — | — | R (school) through a search function; nobody can change it | — | — |
| sign_in_attempts | — | — | — | — | — | — |
| rate_limit_counters | — | — | — | — | — | — |

### Aggregates (Ministry only)

| Data | Ministry |
|---|---|
| Attendance rate, enrolment, lateness, register completion, by school, parish and region, by week and term | R through `ministry_*` functions, within their scope. Any group under 10 students is shown as "hidden". No names, phones, addresses or individual records, ever. |

## 4. Rules that apply everywhere

1. **School first.** Every rule checks that the row's `school_id` is a school where the caller has an active membership, before anything else.
2. **Deactivated memberships lose access immediately**, because every check reads `memberships.active` and `deleted_at`.
3. **Grades, attendance and fees keep history.** Every change stores the old and new values in `audit_log`, with who, when and from which device. Payments are never edited; they are voided with a reason.
4. **Offline edits never overwrite silently.** Updates carry the version the person last saw.
5. **Exports** (CSV, child data access, report PDFs) are recorded in `audit_log` as `export`. Counsellor notes are never exported.
6. **Opening confidential data** (counsellor notes) is recorded as `read_confidential`. The principal can see the log; the counsellor can see who opened their notes.

## 5. Tests Stage 3 must pass (from the brief, plus mine)

1. A parent cannot read another parent's child.
2. A teacher cannot read a class that is not theirs.
3. A student cannot edit grades or attendance.
4. A driver cannot see grades or addresses.
5. A Ministry user cannot read any individual record.
6. One school cannot read another school's data.
7. A signed-out user can read nothing.
8. A tampered request is rejected by the server, for example a teacher sending another class's id, or a parent sending another child's id.
9. Mine:
   - an admin without MFA cannot use admin functions;
   - a counsellor note cannot be read by a teacher or a parent;
   - every note open writes an audit row;
   - a deactivated teacher loses access;
   - an aggregate group of 9 students is hidden.

## 6. Changes made in Stage 3 (these override the tables above)

1. **Every staff capability needs MFA.** Counsellor, behaviour lead, fees clerk and principal powers only work in a session confirmed with the authenticator app (`aal2`), the same as admin powers.
2. **Counsellors, behaviour leads and fees clerks can read the students of their whole school** (names, classes), because their work is school-wide. They still cannot read other teachers' marks or registers unless they also teach that class.
3. **Ministry users see their own membership row** and nothing else in any school table. All their figures come from the three Ministry functions.
4. **Ministry enrolment uses secondary suppression.** When only one grade in a group is under 10, the next smallest grade is hidden too, so the small one cannot be worked out by subtraction.
5. **"The counsellor can see who opened their notes"** (section 4, point 6) is not built yet. The opens are logged and the principal or admin can find them with the audit search. A counsellor's own view of this log is planned for Stage 5.
6. **Hidden message originals** (`hidden_message_bodies`, a new table) can be read only by the school's admins.
