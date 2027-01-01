# Stage 1, Checkpoints 2, 3 and 4 (Friday 1 January 2027)

This note covers Checkpoints 2, 3 and 4 of Stage 1 of the owner's all-in-one prompt. Everything uses
invented demo data. The "Demo data – not real" pill stays. Staff downloads stay off.

The work started with a check of what was already there. Nothing that worked was removed, and nothing
was built twice.

## The check (audit)

"App" is the real app (`scholarhelm/app`), "DB" is the database (`scholarhelm/supabase`), "Preview" is the
one-file preview (`docs/design/ScholarHelm-JA-demo.html`, built from `scripts/`).

| Item | Before this work | What was done |
|---|---|---|
| **CP2.1** Remove dead Bus Driver code and fake bus routes | App: **Done** (driver role removed in migration `20261227000200_ck4_remove_driver_role.sql`; no driver screens in `app/src`). Preview: **Partial** (role cards hidden, but the driver sign-in, run screen, sheets, "Driver's phone" and 74 bus routes were still in the file) | Preview layer V49 removes the driver sign-in, its two sign-in branches, the run screen, delay, SOS and handover sheets, documents, "Driver's phone", the "Bus Driver" choices in "Try it as", Test Accounts and the admin's Add staff form. Bus routes cut from 74 to the 3 the screens draw. My Bus Zone, the map, the school pins and admin transport are kept |
| **CP2.2** Fast first load, lazy map and PDF, search schools by name | App: MapLibre and its worker in their own files (**Done**); pdf.js is not used in the app (n/a); search by name **Missing**. Preview: MapLibre and pdf.js already wait until needed (**Done**); the road data (6 MB) and street names were read at start (**Partial**) | App: search box on step 1 of the school picker (`app/src/auth/SchoolPicker.tsx`, set-up action `search`, migration `20270101000200`). Preview: the road data and street names are read the first time a map needs them. Sizes below |
| **CP2.3** Works offline | App: manifest, service worker, app-shell caching and saved copies (`app/vite.config.ts`, `app/src/lib/offlineCache.ts`) **Done** for most tabs; Timetable and Progress had no saved copy (**Partial**) | Timetable and Progress now keep a saved copy with "Saved copy from ..." (`Timetable.tsx`, `Progress.tsx`). Offline reload test added (`app/e2e/s1-cp2.spec.ts`) |
| **CP2.4** No code can be slipped in through text (XSS) | App: no `innerHTML` or `dangerouslySetInnerHTML` anywhere (**Done**). Preview: every `.innerHTML` in `scripts/demo-parts` checked; typed text goes through `esc()` (**Done**), no test | Tests added that type `<img src=x onerror=...>` into a note, a message and a name: app `app/e2e/s1-cp3.spec.ts`, preview `app/e2e/s1-cp3-preview.spec.ts`. It shows as text and never runs |
| **CP2.5** Empty, loading and error states | App: `useRpc`, `Loadable`, `Skeleton`, `Alert` give every tab loading, error, offline and empty states (**Done**) | New screens use the same pieces |
| **CP3.1** Absence and late notes | App and DB: absence notes **Done**, late notes **Missing**; Preview: absence notes **Done** | DB `submit_family_note` with a kind (absence or late). App: "Away from school / Arrived late" choice, link on parent Home. Preview: the same choice and Home link; teacher sees "Late: ..." |
| **CP3.2** Permission slips with a digital signature | **Done** (`app/src/screens/life/Slips.tsx`, migrations `20261216000500`, `20261216001100`; preview V15) | Nothing needed |
| **CP3.3** Medical & Safety card | **Missing** everywhere | DB tables `student_safety`, `safety_update_requests` with rules; App `SafetyCard.tsx` (My Children for parents, People for admins); Preview tool "Medical & Safety" |
| **CP3.4** Shared-phone quick lock | **Partial** (opening with Face ID or fingerprint existed, no PIN) | App: 4-digit PIN kept only on the phone as a salted hash (`app/src/lib/appLock.ts`, `app/src/auth/QuickLock.tsx`), asks on open and after 1 minute away, waits after 5 wrong tries. Preview: the same in Settings |
| **CP3.5** Homework tracker | **Partial** (hand-in existed; no Graded / Due soon status, no feedback, no countdown) | DB `homework_feedback`, `grade_homework`. App: status pills, feedback, exam and SBA countdowns (`Homework.tsx`, `tracker.ts`). Preview: the same on the student's Homework tab |
| **CP3.6** Spotlight, merits and concerns in two taps | **Partial** (merit points existed) | DB `student_notes` (Spotlight for the family, concern for staff only). App: star button on register and marks rows (`QuickNote.tsx`), Spotlight card on parent Home. Preview: star on register rows, Spotlight on parent Home |
| **CP3.7** Term dates and holidays | **Partial** (calendar and one shared term state existed; no single list, admin could not set terms) | DB `term_calendar`, `save_term`. App `TermList.tsx` in Calendar. Preview tool "Term dates and holidays" (admin edits, everyone reads) |
| **CP3.8** Fees by kind and receipts | **Partial** (fees and receipt numbers existed; no kinds, no receipt view) | DB `fee_items.category`. App: charges grouped by kind, receipt view. Preview: kind labels, "Booklist and uniform" demo fee, receipt sheet |
| **CP3.9** PATH attendance watchlist | App and DB **Missing**; Preview **Partial** (list with no filters) | DB `path_watchlist`. App `PathWatchlist.tsx` on Attendance for admins. Preview: filters All / Below 85% / Approaching and by class |
| **CP4.1** `DEMO_MODE` switch | **Partial** (DB `live_mode` and a demo banner existed; no single app switch) | `app/src/lib/demoMode.ts`: `DEMO_MODE` is on unless `VITE_DEMO_MODE=false`. Live needs both the build and the database to say live |
| **CP4.2** Robot check (Turnstile) | **Done** (`RobotCheck.tsx`, `sign-in` Edge Function; secret only in server settings) | A live build now refuses to build without the public site key (`app/src/lib/liveBuild.ts`, `vite.config.ts`). In demo mode the check is skipped. No key is in the repo |
| **CP4.3** @Helm off switch | **Partial** (@Helm scaffold and under-13 block in `20261229000100_helm.sql`) | `HELM_PROVIDER = "xai" or "claude"`; @Helm answers only demo text unless `REAL_DATA_ATTORNEY_APPROVED` is exactly `true`. No real calls, no keys (`supabase/functions/helm/provider.ts`) |
| **CP4.4** Request deletion, draft legal pages | **Done** (Delete my account flow; policy with `[Owner to fill in: ...]`) | Wording: "Request account / data deletion" in Settings (app and preview), "Draft – awaiting attorney review" on the Privacy Policy (app and preview) |

## What was built, in plain words

- **Late notes.** A parent can say their child arrived late, not only that they were away. The teacher
  and the office see "Late". There is a "Send an absence or late note" link on the parent's Home.
- **Medical & Safety card.** Allergies, medical notes and two emergency contacts with green phone
  buttons that ring the number. Parents can read it and tap "Request Update". Only the school admin can
  change it. Teachers do not see it yet (see questions).
- **Quick lock.** For families who share one phone: a 4-digit PIN to open the app. It is kept only on
  that phone, scrambled so it cannot be read back. After 5 wrong tries the app waits 30 seconds, then
  longer each time. "Forgot the PIN? Sign out" is always there.
- **Homework tracker.** Every piece of homework shows Assigned, Due soon, Submitted, Graded or Overdue.
  Graded work shows the teacher's feedback. A countdown shows the days to each exam.
- **Two-tap notes.** A star next to each child on the register: tap it, pick Spotlight, Merit points or
  Concern, type a line, save. Spotlights appear on the parent's Home. Concerns are for staff only.
- **Term dates and holidays.** One list: the three terms, breaks, Jamaican public holidays and exams.
  The admin sets the term dates; every Home follows them.
- **Fees by kind and receipts.** Fees are labelled Auxiliary, Exam (CSEC, CAPE, PEP), Uniform and
  booklist, or Other. Each payment has a receipt that opens on screen. No online payment is taken.
- **PATH watchlist.** PATH students under 85% this term, or close to it, filtered by group and class.
- **School search.** The school picker can be searched by name from its first step.
- **Offline.** Timetable and Progress now keep a saved copy to read offline.
- **Demo switch.** One `DEMO_MODE` setting. A live build needs the robot-check site key or it will not build.
- **@Helm.** Can be set to either provider later, but stays on demo answers until the attorney approves
  real data, and is always off for under-13s.

## Sizes

**Real app, first screen (sign-in):** 171.9 KB gzipped (JavaScript 146.6 KB + styles 25.1 KB + the
service worker loader). Target 350 KB: **met**. Measured by opening the built app in a browser and
adding up, gzipped, every JavaScript and CSS file the first screen loaded. The map (about 276 KB
gzipped) loads only when a map opens. The app does not use pdf.js.

**Preview file (one HTML file, shared as one link):**

| | Before | After |
|---|---|---|
| File size | 13,092,837 bytes | 12,555,678 bytes (537,159 smaller) |
| Gzipped | 3,566,417 bytes | 3,449,285 bytes |
| Bus routes in the file | 74 (596,095 bytes) | 3 (29,504 bytes) |
| Road data and street names | read when the page opens | read the first time a map needs them |

The preview is still large because it carries the real map of Jamaica, the school list and the map
engine inside the one file so it works without a server. It stays one self-contained file, as the
owner asked.

**Bus Driver code in the preview:** the word "driver" appeared 435 times before and 386 after. What
is left is the bus records (each bus has a driver's name that parents and admins see), the admin's
transport screens, and a few role names the hidden role card still needs. None of it is reachable
as a Bus Driver sign-in.

## Offline reload result

`app/e2e/s1-cp2.spec.ts` opens Timetable, Marks and Today with the network on, turns the network off,
reloads, and checks each page shows "Saved copy from ...". **Passed.** It also checks the first screen
loads no map or PDF files. **Passed.**

## Tests

- TypeScript check: clean. Unit tests (vitest): 56 files, 402 tests, all pass. Strings and tokens checks: 0 problems. Build: OK.
- Database (pgTAP): every test file passes, 2,350 checks, including the new files
  `42_s1_cp3_pilot.test.sql` (81 checks: a parent cannot see another family's Medical & Safety card,
  requests, notes, feedback or PATH list; a concern is never shown to a parent or student) and
  `43_s1_cp2_school_search.test.sql` (8 checks). Test 35 (the scale audit) found the new tables'
  missing indexes and slow row rules; migration `20270101000300_s1_cp3_fast_rules.sql` fixes both,
  with the same people allowed to read the same rows.
- The older schema safety check file (`supabase/checks/stage2_schema_checks.sql`) stops at a school
  insert without `grade_from`. That is not caused by this work (no school columns were changed); it
  needs its own small fix.
- Edge Function tests (Deno): 73 of 73 pass. One existing @Helm provider test now sets
  `REAL_DATA_ATTORNEY_APPROVED=true`, because the owner's new rule turns @Helm off without it; two new
  tests prove it is off without approval and makes no outside calls.
- Browser tests: `s1-cp3.spec.ts` (app, 10 tests) pass; `s1-cp2.spec.ts` (app, 2 tests) pass;
  `s1-cp3-preview.spec.ts` (preview, 12 tests) pass; `s1-cp3-pictures.spec.ts` (app pictures) passes.
  All 13 older preview test files were run again: 102 passed, 11 skipped (skips written into those
  tests), 0 failed. Older app tests around the changed screens (attendance, Home, delete account,
  learning, office, offline, register save, Checkpoint 1 fixes) pass, except three that fail because
  of leftover rows in the shared local database from earlier runs of those same tests, not because of
  this work: Kemar is already "Excused" today from an earlier attendance test run; the office test
  finds its incident twice; the learning test finds its "Fractions quiz (DEMO)" twice. One real clash
  was found and fixed: the new star button was named "Note for Kemar Demofamily", which the learning
  test's "find the mark box by the pupil's name" also matched; it is now "Note for Kemar".
- One word rule: the quick lock button says "Open", not "Unlock".
- One app text changed that an older test reads: the policy page title is now "Draft – awaiting
  attorney review" (was "Draft"). The banner text the older tests check was left as it was.

## Pictures

In `docs/design/stage1-cp2-4/`:

- `preview-late-note-iphone.png`, `preview-safety-parent-iphone.png`, `preview-safety-admin-edit-iphone.png`,
  `preview-safety-admin-desktop.png`, `preview-quick-lock-iphone.png`, `preview-homework-tracker-iphone.png`,
  `preview-spotlight-register-iphone.png`, `preview-parent-home-spotlight-desktop.png`,
  `preview-term-list-admin-iphone.png`, `preview-term-list-desktop.png`, `preview-fee-receipt-iphone.png`,
  `preview-path-watchlist-iphone.png`
- App, each on an iPhone and a computer (`-iphone` and `-desktop`): `app-late-note-*`, `app-safety-parent-*`,
  `app-fees-receipt-*`, `app-quick-lock-settings-*`, `app-homework-tracker-*`, `app-spotlight-register-*`,
  `app-path-watchlist-*`, `app-term-list-*`

## Supabase migrations, in order

No zip file is committed. These are all the database changes, in the order they run:

1. `20261207000100_foundations.sql`: shared types, the private helper schema and the small trigger functions every table uses.
2. `20261207000200_tenancy_and_accounts.sql`: schools, accounts, memberships and the production switch.
3. `20261207000300_school_structure_and_people.sql`: school year, terms, classes, subjects, students, guardians, invitations, privacy notices, consent.
4. `20261207000400_attendance_and_grades.sql`: attendance registers, absence notes, assessments, marks (with SBA progress) and term report cards.
5. `20261207000500_learning_and_notices.sql`: timetable, homework, notices with read receipts, and the school calendar.
6. `20261207000600_messaging.sql`: parent-teacher messaging.
7. `20261207000700_bus.sql`: buses, routes, stops, riders, trips, check-on and check-off events, live bus position and SOS alerts.
8. `20261207000800_fees_welfare_emergency.sql`: fees and payments, optional canteen balance, incidents and behaviour, counsellor confidential notes, emergency broadcasts, in-app notifications and web push.
9. `20261207000900_privacy_audit_security.sql`: data subject requests, retention rules, breach records, the append-only audit log, sign-in attempt tracking (lockout) and rate-limit counters.
10. `20261207001000_lockdown.sql`: lock everything down.
11. `20261207001100_access_helpers.sql`: access helpers used by the read rules (RLS policies) and by the server functions, plus a few small schema additions needed by Stage 3.
12. `20261207001200_read_policies.sql`: read rules (Row Level Security policies) for every table, following docs/stage-2/ROLES-AND-PERMISSIONS.md.
13. `20261207001300_audit_and_guards.sql`: the automatic audit trail, error codes, rate limits and other shared guards used by every server function.
14. `20261207001400_functions_accounts_privacy.sql`: server functions for the app status, the signed-in user's context and devices, profile changes, consent, data requests, and the sign-in lockout used by the auth-sign-in Edge Function.
15. `20261207001500_functions_attendance_grades.sql`: server functions for the class register, attendance corrections and summaries, absence notes, assessments and marks.
16. `20261207001600_functions_messaging_bus.sql`: server functions for parent and staff messaging (school hours, rate limit, report, moderation) and for the bus and driver app (minimal roster, trips, live position, check-on and check-off, delays, SOS).
17. `20261207001700_functions_welfare_emergency_admin.sql`: incidents, counsellor confidential notes (encrypted, every open logged), emergency broadcasts, soft delete and restore, and the admin audit search.
18. `20261207001800_ministry_storage_jobs.sql`: Ministry aggregate functions (no individual records, groups under 10 hidden), private file storage with type and size limits, and the nightly clean-up jobs.
19. `20261207001900_final_function_privileges.sql`: final check of who may run which function.
20. `20261207002000_home_screens_and_sign_in.sql`: what the app shell and the home screens need.
21. `20261207002100_homework_and_notices.sql`: homework and notices.
22. `20261207002200_messaging_lists.sql`: what the Messages screens need to show names.
23. `20261207002300_fees_alerts_people.sql`: fees recorded at the school office, the admin's Alerts list, and the People directory.
24. `20261207002400_owner_decisions.sql`: the owner's decisions of 7 Dec 2026.
25. `20261207002500_owner_answers.sql`: the owner's answers of 7 December 2026 (second round).
26. `20261207002600_primary_schools.sql`: primary schools (owner, 10 December 2026).
27. `20261210000100_v10_extensions_and_school_types.sql`: extensions and school types.
28. `20261210000200_v10_parishes.sql`: parish boundaries for R2.
29. `20261210000300_v10_stage1.sql`: Stage 1 critical fixes, database side.
30. `20261214000100_v11_academics.sql`: Academics: subjects, assessments and marks for the owner's V11 brief.
31. `20261214000200_v12_marks_down_five_points.sql`: "marks down" means a real drop.
32. `20261215000100_step3_reauth_and_code_tries.sql`: Step 3 (locks and keys), part 1 of 4.
33. `20261215000200_step3_phone_pin.sql`: Step 3 (locks and keys), part 2 of 4: the phone PIN.
34. `20261215000300_step3_records_watch.sql`: Step 3 (locks and keys), part 3 of 4: records watch, read limits and size limits.
35. `20261215000400_step3_uploads_and_crest.sql`: Step 3 (locks and keys), part 4 of 4: uploads, homework files for the class only, and the school crest.
36. `20261215000500_step3_pin_lookup_and_inbox.sql`: the phone PIN check reads one phone's stored key and PIN hash.
37. `20261215000600_step3_attack_fixes.sql`: step 3: fixes from the attacker pass (2026-12-15).
38. `20261215000700_round_list_watch.sql`: loopholes round (15 December 2026), part 1: every list and summary is counted, capped and logged.
39. `20261215000800_round_import_guard.sql`: loopholes round (15 December 2026), part 2: ready for the people import.
40. `20261215000900_round_fast_row_rules.sql`: loopholes round (15 December 2026), part 3: faster row rules and missing indexes.
41. `20261215001000_round_fast_functions.sql`: the slowest functions rewritten to work on whole sets.
42. `20261215002000_signin_trusted_devices.sql`: sign-in v2, step A: stay signed in, and the authenticator code only on the first sign-in on a new device.
43. `20261215002100_signin_unlock.sql`: sign-in v2, step B: open the app with Face ID, Touch ID, fingerprint or the phone's own screen lock (WebAuthn).
44. `20261215002200_signin_devices.sql`: sign-in v2, step C: Devices signed in, and the lost-phone sign-out.
45. `20261215003000_round_attacker_pass.sql`: loopholes and bottlenecks round, the attacker pass.
46. `20261215004000_mfa_backup_codes.sql`: security v3, feature 1: the authenticator app.
47. `20261215004100_reset_by_link.sql`: security v3, feature 2: password reset by emailed link.
48. `20261215004200_account_lockout.sql`: security v3, feature 4: account lockout we build ourselves.
49. `20261216000100_step4_hidden_roles.sql`: step 4 (16 December 2026): the hidden roles are switched off on the server, not only hidden in the screens.
50. `20261216000200_step4_undo_and_sba_stage.sql`: step 4 (16 December 2026): undo a mistake, and add a stage to an SBA that already exists.
51. `20261216000300_step4_accounts.sql`: step 4 (16 December 2026): creating accounts with one-time set-up codes, and the people import.
52. `20261216000400_step4b_calendar.sql`: Step 4b: the school calendar (docs/PHASES.md, "Step 4b").
53. `20261216000500_step4b_permission_slips.sql`: Step 4b: permission slips.
54. `20261216000600_step4b_meetings.sql`: Step 4b: parent and teacher meetings.
55. `20261216000700_step4b_summary_report.sql`: Step 4b: the weekly summary for parents, and the term report card.
56. `20261216000800_step4b_handin.sql`: Step 4b: homework hand-in.
57. `20261216000900_step4b_search.sql`: Step 4b: search for staff.
58. `20261216001000_step4b_report_not_ready.sql`: a term report that is not released yet says so, with nothing of the report in it.
59. `20261216001100_step4c_slip_signatures.sql`: a digital signature on permission slips.
60. `20261216001200_step4c_one_file_import.sql`: parents and their children in one import file.
61. `20261216001300_step4c_report_download.sql`: download a term report as a PDF.
62. `20261216001400_step4c_setup_code_email.sql`: send a set-up code by email, through Resend, from the send-setup-code Edge Function.
63. `20261216001500_step4c_phone_658.sql`: Jamaica's 658 area code is accepted alongside 876.
64. `20261226000100_stage4_school_map.sql`: parishes, schools and the real Jamaica map.
65. `20261226000200_ck2_colour_cutoffs.sql`: the solid colour grading rule (Good, Watch, Support cut-offs, no gradients).
66. `20261227000100_ck3_family_day.sql`: Parent Home: the living school day and live registration.
67. `20261227000200_ck4_remove_driver_role.sql`: there is no Bus Driver app and no Bus Driver role.
68. `20261227000300_ck4_live_bus_map.sql`: the live bus map for families (no separate driver app).
69. `20261227000400_ck5_progress.sql`: the Progress screen: grades live, so there are no surprises on report day.
70. `20261227000500_signin_email_for_all.sql`: everyone can sign in with email (or Gmail).
71. `20261228000100_qr_parent_linking.sql`: 28 December 2026 (owner): "Student Unique QR Code & Instant Parent Linking".
72. `20261228000200_bus_admin.sql`: Bus settings, and the school admin's screens for buses, GPS trackers and routes (owner's answers 3, 2 and 4, Monday 28 December 2026).
73. `20261228000300_ck6_parent_link_slip.sql`: School Admins can print a pupil's permanent QR / link code slip for parents of young pupils without a login.
74. `20261228090000_scale_audit.sql`: scale and reliability audit (owner, Monday 28 December 2026).
75. `20261228100000_ck7_delete_account.sql`: the Delete my account flow in Settings.
76. `20261229000100_helm.sql`: @Helm, the school assistant (owner, Tuesday 29 December 2026).
77. `20261229000200_helm_status_read_only.sql`: @Helm: asking whether the button shows is a read (29 December 2026).
78. `20261229000300_n_plus_one.sql`: N+1 pass (29 December 2026).
79. `20261229000400_my_devices_limit.sql`: "Devices signed in" lists at most the 50 most recent devices (29 December 2026).
80. `20261231000100_s1_school_day.sql`: Stage 1, Checkpoint 1 (owner's all-in-one prompt, Thursday 31 December 2026), item 2: one shared School Calendar / Term State for every Home screen.
81. `20270101000100_s1_cp3_pilot_features.sql`: Stage 1, Checkpoint 3 of the owner's all-in-one prompt (Friday 1 January 2027): the must-have pilot features, demo data only.
82. `20270101000200_s1_cp2_school_search.sql`: Stage 1, Checkpoint 2, item 2 (Friday 1 January 2027): the school picker can be searched by school name from its first step, before a parish or Primary/High is chosen.
83. `20270101000300_s1_cp3_fast_rules.sql`: Stage 1 CP3: indexes and faster row rules for the four new tables (same people, same rows).
84. `20270101000350_s1_safety_cards_batch.sql`: Stage 1 CP3 fix: every child's Medical & Safety card in one call for My Children (same people may read them).

## Decisions 381 to 389

381. Stage 1 CP2: the preview's Bus Driver screens are removed (the role stays hidden for launch, as the owner chose); only the 3 bus routes the screens draw are kept.
382. Stage 1 CP2: the preview reads the road data and street names only when a map first needs them.
383. Stage 1 CP3: a late note is a kind of absence note (same approval by the teacher), for one day.
384. Stage 1 CP3: the Medical & Safety card is read by the child's parents and the school admin; only the admin changes it; parents ask for changes with "Request Update".
385. Stage 1 CP3: the quick lock PIN is kept only on the phone, as a salted PBKDF2 hash (150,000 rounds); 5 free tries, then 30 seconds, doubling up to 15 minutes; "Forgot the PIN? Sign out".
386. Stage 1 CP3: a Spotlight is seen by the family; a concern is seen only by the student's teachers and the admin.
387. Stage 1 CP3: the PATH watchlist uses attendance only (below 85%, or 85% to 89%), because the app does not store who receives PATH from the Ministry beyond the school's own PATH tag.
388. Stage 1 CP4: live mode needs both the build (`VITE_DEMO_MODE=false` with a robot-check site key) and the database switch (`live_mode`).
389. Stage 1 CP4: @Helm stays on demo answers unless `REAL_DATA_ATTORNEY_APPROVED` is exactly `true`.

## Fixes after merging (Friday 1 January 2027)

The automatic checks found six problems once the three pieces of work were joined. Each was fixed in
the app, not by changing the checks.

1. **Tab on the Map went to something you could not see.** With the Map sheet pulled down, its
   contents are faded out and slid out of sight, but the keyboard could still land on them. Now the
   hidden part of the sheet is switched off for Tab and screen readers until the sheet is pulled up.
2. **Homework opened slowly for students (2.6 seconds, limit 1.5).** The new tracker asked the server
   for four things one after the other. Now the homework comes with its ticks and the teacher's
   feedback in one request, and the exam and SBA countdowns are asked for as the screen opens,
   alongside the homework. It now opens in about 1 second. Nothing was removed.
3. **"Teacher approves; the day becomes excused" failed.** The demo school had a late note waiting
   for the teacher, so it sat first in the teacher's list, ahead of the note a family sends. The demo
   late note is now already approved by the teacher (the parent still sees it in the history).
4. **Bus settings check timed out on the Map.** The warm Map redesign moved the "Bus tracking"
   button into the sheet and dropped its test label. The label is back on the new button.
5. **Blur outside the allowed places.** The Board Pack cards, the Map's "i" button, its credits, the
   school's name capsule and the scale pill each had their own blur. They now use the one Liquid
   Glass style (the same look), so there is still only one place the blur is set.
6. **My Children asked the server once per child.** Each child's Medical & Safety card made its own
   call, so five children meant five calls. A new server function gives every card in one call, with
   exactly the same rule on who may read them (the child's parents and the school admin), and each
   read is still logged. My Children asks for the cards at the same time as the list of children, so
   the screen opens in under 1 second. New migration: `20270101000350_s1_safety_cards_batch.sql`, with new database
   tests in test 42.

## Questions for the owner

1. Should class teachers see the Medical & Safety card (for example on a trip)? At present only
   parents and the admin can.
2. Are concern notes for staff only, as built, or should the family be told in some cases?
3. PATH: is "below 85%" and "85% to 89%" right for your schools? [Owner to fill in: the PATH
   attendance rule the Ministry uses]
4. Fee kinds: are Auxiliary, Exam, Uniform and booklist, and Other the right groups?
