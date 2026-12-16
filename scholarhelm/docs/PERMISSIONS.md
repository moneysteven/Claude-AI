# ScholarHelm JA: who can see and do what

Written 15 December 2026. This is the short, current view. The full table-by-table matrix (all original tables, with Stage 3 changes) is in `docs/stage-2/ROLES-AND-PERMISSIONS.md`; it still holds. This page adds the Academics tables (V11, V12), the four-role product decision, and where each rule lives in code.

## The rules that apply to everything

1. **School first.** Every read rule starts with "the row's `school_id` is a school where the caller has an active membership". Helpers in `supabase/migrations/20261207001100_access_helpers.sql` (`rls.has_role`, `rls.is_admin`, `rls.is_staff`).
2. **Links decide the rest.** Within a school: a parent reaches only linked children (`rls.is_guardian_of`), a student only themselves (`rls.is_student_self`), a teacher only classes and subjects they teach (`rls.teaches_class`, `rls.teaches_subject`, `rls.teaches_student`), the admin the whole school.
3. **No direct writes.** The browser roles have no INSERT, UPDATE or DELETE on any table (schema check 2). Every change is a server function (`docs/API.md`).
4. **Code required for staff.** Admins, teachers, the Ministry and every staff power (principal, counsellor, behaviour lead, fees clerk) need a session confirmed with the authenticator app (`aal2`). Without it a teacher reads no pupil records (`supabase/tests/database/13_owner_answers.test.sql`).
5. **Deactivated means gone at once.** Every check reads `memberships.active` and `deleted_at`.
6. **The browser's role choice means nothing to the server.** Roles come from `memberships`.
7. **Every change is in the audit log**, which cannot be edited or deleted (schema checks 18, 19).

## Roles shown in the app (owner, 14 December 2026)

Parent, Student, Teacher, School admin. Driver and Ministry viewer exist in the database and keep their rules below, but are hidden from the sign-in picker. Since step 4 (16 December 2026) they are also **switched off on the server** (`private.role_switches`): while off, every driver and Ministry function is refused and their read rules match nothing, whatever the app shows. Platform operators (Steven Scale Solutions) can create schools and Ministry accounts and have **no** route to pupil data through the app.

Staff powers are extra rights on a teacher or admin membership, not separate logins: `principal`, `vice_principal`, `counsellor` (guidance), `behaviour_lead` (dean), `fees_clerk`.

## What each role can see and do, by data type

Key: **R** read, **W** change (always through a server function), **own** themselves, **child** linked children, **class** classes or subjects they teach, **school** whole school, **no** nothing.

| Data | Student | Parent | Teacher | School admin |
|---|---|---|---|---|
| School name, settings needed by the app | R own school | R child's school | R school | R, W settings, grading scale, incident types, class names |
| Profiles (names, phones) | R, W own | R, W own; R names of child's teachers | R, W own; R parents of pupils taught | R school; W contact fields |
| Students | R own | R child | R class | R school |
| Guardian links and invites | no | R own links; accept invite | R class | R, create invite, unlink |
| Attendance marks | R own | R child; W absence note | R class; W register, same-day correction | R school; W correction with reason |
| Absence notes (and photos, off) | no | R, W own notes | R class; W approve or reject | R school; W review |
| Assessments and marks | R own, released only | R child, released only | R class; W marks for own subject; W release | R school; W change with reason |
| Homework | R class; W tick done | R child's class | R class; W post for own subject | R school |
| Timetable | R class | R child's class | R school | R school |
| Notices | R audience | R audience | R audience; W own class notices | R, W school |
| Messages | **no** (students cannot message) | R, W own conversations, school hours | R, W own conversations, school hours | R school; W hide with reason |
| SBA stages (V11) | R class | R child's class | R class; W create, tick for own subject | R school |
| SBA stage ticks | R own | R child | R class; W own subject | R school |
| What to study lists | R class; W own ticks | R child's class and ticks | R class; W post for own subject | R school |
| Merit points | R own | R child | R class; W give (pupils taught) | R school (totals by class) |
| Early warning | no | no | R form class or classes taught; dean and guidance R school | R school |
| Fees and payments | no | R child | fees clerk only: R school, W record payment | R, W fee items, record and void payment |
| Incidents | no | R only the summary the school shared | R own reports; W report (pupils taught); dean R school, W review | R, W review, share or not |
| Counsellor notes | no | no | counsellor only: W, R (each opening logged, encrypted) | principal R only if the school allows it, logged |
| Emergency broadcasts | R if sent to them | R if sent to parents | R if sent to staff | R, W send (5 an hour) |
| Bus map (school pins) | R own school | R child's schools | no | R, W school pin |
| Privacy: consent, data requests | no | R, W own | no | R school; W work the request |
| Audit log | no | no | no | R school through `audit_search` (each search logged) |
| Notifications | R, W own | R, W own | R, W own | R, W own |
| Accounts and set-up codes (step 4) | W own password with own code | W own password with own code | W own password with own code | W create parents, students and staff (invite or import, fresh sign-in), W new code; R the code once, on screen or printed slip; share it by WhatsApp (the admin sends it); email it (step 4c, when switched on) only to the address the account signs in with, never to a student, after a fresh sign-in |
| School calendar (step 4b) | R own school (own audience) | R child's school | R school | R, W events (term dates, holidays, exams, events) |
| Permission slips (step 4b, signed since 4c) | no | R child's slips and own signed answers; W Yes or No for own child, signed (name, parent or guardian line, drawing or typed name) | R, W send to classes taught; R who answered with each signature; W one reminder | R school, with signatures; W send to any class |
| Parent and teacher meetings (step 4b) | no | R open times at their child's school; W book with their child's teachers only (one per slot, one per teacher per child), cancel own | R, W own slots; R own bookings; W cancel | no (a school admin who also teaches uses the teacher side) |
| Weekly summary (step 4b) | no | R child (one card each) | W "send progress to parent" for pupils taught | no |
| Term report card (step 4b; PDF download step 4c) | R own, released only (print, no download) | R child, released only; download as PDF after a fresh sign-in, each download logged | R pupils taught; form teacher W comment and release; download released reports of pupils taught | R, W school; download released reports |
| Homework hand-in (step 4b) | W mark done, add own photo or PDF; R own | R child's | R class (who handed in, files) | R school |
| Staff search (step 4b) | no | no | R students and classes they teach | R school |
| Undo (step 4) | no | no | W take back own merit points, delete own study list, untick an SBA stage, add an SBA stage (own subject); each written to the audit log | R the audit log |

Rules for the academics tables are in `supabase/migrations/20261214000100_v11_academics.sql:183-198`: class material uses `rls.can_read_class`, a child's own records use `rls.can_read_student`.

## Hidden roles

| Data | Driver | Ministry viewer |
|---|---|---|
| Pupil records | Only first name, stop and one emergency phone, for pupils on their active trip (`driver_roster`). No marks, attendance, addresses, full names. | **None.** Own membership row only. |
| Bus | R own routes and trips; W start, stop reached, on and off, delay, SOS, position | no |
| Figures | no | Attendance, enrolment and schools in their scope through `ministry_*` functions. Groups under 10 pupils hidden, with secondary suppression. |

## Signed out

A signed-out visitor can read only the published privacy notice and call `app_status` and `current_privacy_notice` (schema checks 3 and 5, `supabase/tests/database/01_signed_out.test.sql`).

## School separation (RLS on school_id)

- **Every table has RLS on.** 74 of 74 (schema check 1, `supabase/tests/results/schema-checks.txt`).
- **Cross-school links are impossible.** Foreign keys use `(school_id, id)` pairs, so a student cannot be placed in another school's class, a form teacher cannot come from another school, and so on (schema checks 8 to 12).
- **Sweep test.** A whole-database count of visible rows in every table with `school_id`, for a signed-out visitor, a signed-in account with no school, a parent, teacher and admin of another school, and a national Ministry user: all see zero rows outside their own school (`01_signed_out`, `02_parent`, `03_teacher`, `05_ministry_admin_counsellor`). Later files repeat the check for new tables (`15_v10_stage1`, `16_v11_academics`).
- **Tampered ids** (another child, class, route or school) are refused with HTTP 403 (`02`, `03`, `04`, `06`, `07`).
- **A parent with children at two schools** sees each child at its own school only (`rls.guardian_at_school`, tested in `15_v10_stage1`).
- **Files** follow the same rule: every storage path starts with the school id and the policy checks it (`20261207001800_ministry_storage_jobs.sql:125-180`).

## Known wider-than-needed rights (to tighten)

1. **Homework files:** any student, parent or staff member at the school can open any homework file of that school, not just their class (`20261207001800_ministry_storage_jobs.sql:159`). The rows are class-scoped; the files are not.
2. **Teachers read parents' names and phones** for every pupil they teach in any subject, not only their form class. Matches the Stage 2 matrix, but worth a decision. Since the loopholes round they no longer read the `profiles` table directly (only their own row); names come through the logged list functions.
3. **Ministry grouping:** a parish total minus the shown schools can reveal a hidden school (`docs/stage-3/SECURITY-REVIEW.md`, limitation 1). Not relevant while the Ministry role is hidden.
4. ~~**Reads are not logged**~~ Closed: records open through `open_student_record` (step 3), and every list and summary is logged with its row count (loopholes round). See `docs/THREAT-MODEL.md` rows 12 and 13.

## Step 4 and 4b (added Wednesday 16 December 2026)

- **New tables, row security on, no browser write rules:** `permission_slips`, `permission_slip_replies`, `meeting_slots`, `meeting_bookings` (public, read through the rules below), `private.account_setups` and `private.role_switches` (no browser grants at all). Every change goes through a server function.
- **Read rules:** a slip is read by the staff of its class and the admin, and by guardians of a child in that class; a reply by its guardian, the class's teachers and the admin. A meeting slot (a teacher's time and place, no pupil data) is read by its teacher and the admin, and by any guardian at that school (booking is only allowed for a child that teacher teaches, checked in `book_meeting`); a booking by the parent who made it, the teacher and the admin. Another school, another family or another class reads nothing (pgTAP `24_step4b`).
- **Lists of personal data** (slip answers, meetings, weekly summary, term report, report class list, hand-ins, staff search) come only from the logged POST functions in `docs/API.md`, "Step 4 and 4b".
- **Students** never see staff-only data: the hand-in list, slip answers, report class list and search all refuse them. The one new thing a student may do is put their own homework file in the upload inbox (`handin`), checked in `upload_check`.
- **Teachers** only their own classes: slips, hand-ins, meetings and search are checked with `rls.teaches_class`, `rls.teaches_subject` and `rls.teaches_student`.
- **Accounts:** only a school admin of that school, signed in within the last 5 minutes, can make accounts or new codes; the service key stays in the `create_accounts` Edge Function. The signed-out `set-up` function can only use a valid code for the one account it belongs to.
