# School ID code, family ID card, lost cards and School setup (Friday 1 January 2027)

This note covers four owner decisions of Friday 1 January 2027:
1. Keep card corners at 24.
2. The ID card does not show the parent-linking QR. Each student gets a separate, school-only ID code and QR for attendance, library, canteen and gate check-in. It can never link a parent, and the admin can reissue it if a card is lost. The permanent parent-linking QR stays only on the private printable linking slip.
3. Uniform, booklist and PEP/CSEC/CAPE topics keep the "[Owner to fill in]" placeholders, and the school admin can add and edit all of them in the app (Admin > School setup). The school fills in uniform and booklist; exam topics will come from the official MoEYI and CXC syllabuses.
4. Parents can view their child's ID card (photo, name, grade, school) with no QR or code on it, and can report it lost, which alerts the office.

All four are done in the real app (`scholarhelm/app`), in the database and in the preview. The preview is layer V52: `scripts/demo-v52-patches.py` with `scripts/demo-parts/v52.js` and `v52.css`, registered after V51 in `scripts/build-polished-demo.py`.

## Decisions (411 to 430 in OWNER-DECISIONS.md; 410 is the 24 px card corner)

- ID cards keep 24 px corners, in the app and in the preview.
- The student's ID card shows a school ID code and its QR, never the parent-linking code.
- A school ID code looks like `ID-4KMR-7Q2X-9DHS`: the letters `ID-` and 12 random Crockford base-32 characters. A parent code looks like `SH-XXXX-XXXX-XX`, so the two can never be confused.
- A school ID code can never link a parent. The linking functions refuse it with exactly the same answer as a wrong code, so nothing is given away.
- The parent-linking code stays on the student's Me screen and on the printed linking slip only.
- Only the student and the admins of the student's school can read the school ID code. Parents never can. Teachers do not get a list of codes.
- Staff (teachers and admins) can look up a code for their own school only: Check, Attendance, Library, Canteen or Gate. Every lookup is rate-limited (300 in 10 minutes) and written to the audit log, without the code itself.
- A code from another school answers "Not found", exactly like a wrong code.
- The admin can reissue a code, with a reason. The old code stops working at once; a lookup of it says it was replaced (own school only). The student gets an alert.
- Parents see each child's ID card: initials, name, grade, class and school, with no QR and no code.
- The app has no student photos, so every ID card shows initials. A photo will only appear if a photo feature is built and the school allows photos.
- A parent or the student can report a card lost, with an optional note. There is a confirm step and then a receipt. The school admins get an alert that opens School setup, Lost cards. Reporting is rate-limited (10 a day per person); reporting the same card again says it is already reported.
- The admin can mark a lost card as found, which closes the report without a new code.
- Admin > School setup has four sections: Uniform, Booklist, Exam topics and Lost cards.
- The admin can add, edit and remove uniform items, booklist items and exam topics.
- Exam topics are kept per school in the database, by exam (PEP, CSEC, CAPE) and subject. The revision checklist reads them from there.
- The demo school is seeded with the same sample topics as before, marked as samples, with the note "[Owner to fill in: the official PEP, CSEC and CAPE syllabus topics for each subject]". A real school starts with no topics.
- Editing a topic keeps its key, so families keep the ticks they already made.
- While a list is empty, or still holds samples, School setup shows the "[Owner to fill in: ...]" placeholder.
- Teachers and admins get a "Check an ID code" screen. It takes a typed code or a barcode scanner that types. A camera scanner was not built.

## What changed

### Database (migration `20270101001500_id_code_school_setup.sql`)
- `student_id_codes`: one code per student, with a version, the time it was issued and who issued it. A code is made for every new student by a trigger, and the migration gave every existing student one. Read rules: the student themself, or the admins of the school. No browser can write to it. Its audit trigger never logs the code.
- `private.retired_id_codes`: a SHA-256 hash of each replaced code, so a lookup can say "replaced" without keeping old codes.
- `private.normalise_link_code` now returns nothing for anything that starts with `ID`, so the parent-linking functions refuse a school ID code like any wrong code. Everything else about linking is unchanged.
- `my_student_id_code()` (student), `lookup_student_id_code(code, purpose)` (staff of the school), `reissue_student_id_code(student, reason)` (admin).
- `id_card_reports`: lost-card reports (open, reissued or closed). Read by the family and the admins of the school. `report_id_card_lost(student, note)` (family or student), `admin_id_card_reports(school)` and `close_id_card_report(report)` (admin).
- `family_id_cards()`: the family's own children, with name, initials, grade, class and school. No codes and no student number.
- `revision_topics`: per school, exam, subject, topic, key, order and a sample flag. `add_revision_topic`, `edit_revision_topic`, `remove_revision_topic` (admin). `private.seed_sample_revision_topics` works only for demo schools. `set_revision_check` is unchanged; the keys are the same as the old app keys.
- `edit_supply_item(item, kind, name, detail)` (admin), next to the existing add and remove.
- Every new write goes through a signed-in, rate-limited, audit-logged function (`security definer`, `search_path = ''`), with no direct write grants. Demo seed: Kemar's school ID code is fixed at `ID-4KMR-7Q2X-9DHS`; sample topics are seeded for both demo schools. Remove-demo also removes retired codes.

### App
- `life/IdCard.tsx`: the student's card shows the school ID QR and code, "Card N" and Report lost. The family's card (new for parents, in School life) shows no code, and has Report lost with a confirm dialog and a receipt.
- `account/SchoolSetup.tsx` (`/school-setup`, admin): Uniform, Booklist, Exam topics and Lost cards, with Reissue ID code and Card found.
- `people/CheckId.tsx` (`/check-id`, teachers and admins): look up a school ID code for a purpose.
- `life/Supplies.tsx`: the admin list is now a shared editor with Edit as well as Add and Remove.
- `life/Revision.tsx` and `lib/revision.ts`: the topics come from the database.
- `lib/idCode.ts` (new) and `lib/linkCode.ts`: the app never reads a scanned school ID code as a parent code.
- Strings in `lib/strings.idcode.ts`; styles in `styles.css` (tokens only). Nav and More rows for the new screens.

### Preview (layer V52)
- The student's card shows a school ID QR and code (made on the phone from the student and the card number), never the parent code.
- Parents open "Student ID card" from the family sheet: no code, and Report lost with a confirm step and a receipt.
- The admin's More has School setup: Uniform, Booklist and Exam topics (add, edit, remove, with the placeholders) and Lost cards with Reissue ID code and Card found. The family revision checklist reads the topics the admin keeps.

## Tests changed, and why

Both check the design the owner replaced:
- `app/e2e/s2-cp3.spec.ts`, test 4: it expected the parent code and parent QR on the student's ID card. It now expects the school ID code and QR, and no parent QR.
- `app/e2e/s2-cp2-3-preview.spec.ts`, CP3.4: the same change in the preview.
- `app/src/lib/revision.test.ts`: it checked the fixed topic list in the app, which moved to the database. It now checks how the topics from the database are grouped by subject.

No test was skipped, weakened or deleted.

## New tests

- pgTAP `supabase/tests/database/53_id_code_school_setup.test.sql` (144 checks): privileges, the code format, refused direct writes (42501), who can read codes (student own only, admins of the school, never parents or teachers), lookups (own school only; another school identical to a wrong code; signed out and aal1 refused), audit rows without the code, linking with a school ID code fails exactly like a wrong code, family cards carry no codes, lost reports and alerts, the rate limit, reissue (the old code stops working and reads as replaced), closing a report, topics (add, edit, remove, other school refused, keys kept, seeding refused for a real school), and `edit_supply_item`.
- Vitest `app/src/lib/idCode.test.ts`, and the new grouping check in `revision.test.ts`.
- Playwright `app/e2e/id-code-school-setup.spec.ts` (real app, 6 tests), `app/e2e/id-code-school-setup-preview.spec.ts` (preview, 2 tests) and `app/e2e/id-code-school-setup-shots.spec.ts` (pictures; runs only with `IDC_SHOTS=1`).

## Pictures

In `docs/design/id-code-school-setup/`, at 390 x 844 with two pixels per point:
- Real app: `app-student-id-card-day.png`, `app-student-id-card-night.png`, `app-parent-id-card.png`, `app-report-lost-confirm.png`, `app-report-lost-receipt.png`, `app-school-setup-uniform.png`, `app-school-setup-booklist.png`, `app-school-setup-topics.png`, `app-school-setup-lost.png`, `app-lost-cards-reissue-confirm.png`, `app-lost-cards-reissued.png`, `app-check-id-found.png`.
- Preview: the same names starting with `preview-` (no Check an ID code in the preview).

## Test results (1 January 2027)

- `npm run build`: passes (strict TypeScript).
- Vitest: 60 files, 423 tests passed.
- Strings check: 0 pieces of text outside `t()`. Tokens check: 0 colours outside the tokens. Syntax check: 0 faults.
- `./scripts/test-db.sh`: schema checks 26 passed, 0 failed; pgTAP 2787 passed, 0 failed (53_id_code_school_setup: 144 passed). Test 20 (writes through functions) stays green.
- `./scripts/test-api.sh` (demo loaded): every script passed except 2 checks in `api-s3-helm-test.mjs` (Helm AI saved answers). They need `HELM_CACHE_KEY` in the local Edge Functions runtime, which this machine's runtime does not have; nothing in this change touches Helm AI.
- Playwright (phone): `id-code-school-setup` 6, `id-code-school-setup-preview` 2, `s2-cp3` 5, `s2-cp2-3-preview` 5, `qr-linking` 6, `ck6-link-slip` 2 (1 skipped: pictures only), `alignment` 4, `back-swipe` 7, `alignment-preview` 4, `back-swipe-preview` 6: all passed.
- `audit-all` (phone day and phone night): 19 of 20 passed. The one miss was the open time of `/bus` in Day (1.62 s against 1.5 s) while other tests ran on the same machine; the same check passed in Night.

## Open questions for the owner

- Photos: the app has no student photo feature, so the ID cards show initials. Should there be one, with each school's on/off switch?
- Should class teachers see a list of their students' school ID codes (for example to print cards), or only look codes up one at a time as now?
- Scanning: Check an ID code takes a typed code or a barcode scanner that types. Should the app also scan with the phone's camera?
- Should a lookup at the gate or the canteen record attendance or a purchase, or only confirm who the student is, as now?
- Should reissuing a code also tell the parents, or only the student, as now?
- Should lost-card reports close by themselves after a time if the office does nothing?
