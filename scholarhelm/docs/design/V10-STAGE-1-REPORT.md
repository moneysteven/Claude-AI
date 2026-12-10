# v10 Stage 1 report (critical fixes)

Thursday 10 December 2026. This stage is done; Stage 2 waits for the owner's "go".

**Which project:** one repository, `scholarhelm/`. It holds two things:
- the real app (Preact + Supabase, a web app installed from the browser; no Android or iOS folders);
- the single-file demo, `docs/design/ScholarHelm-JA-demo.html`, built by `scripts/build-polished-demo.py` from patches and `scripts/demo-parts/`. The original demo in `scholarhelm-handover/` was not touched.

## (a) Changes, file by file

### Demo
- **`scripts/demo-v10-patches.py` (new):**
  - A1: sibling ids.
  - A2–A4: every demo PIN removed. There is no PIN check, nothing secret in the browser, and the password wording is honest.
  - A7: Ministry contact details taken off the real Westmoreland schools. The invented Demo Westmoreland High and Bus 9 replace buses at real schools.
  - A6: Jaden Williams added.
  - Addendum: no other schools' pins on any map.
  - D3: attendance figure.
  - D4: fixed event dates and the holiday warning.
  - D6: marks drafts and release.
  - D2: the report card names the child's own school.
  - F1: tool rows.
- **`scripts/demo-parts/v10.js` (new):**
  - R1–R8 route rules on the "Ready to drive" checklist, cross-parish approval, and the Directory problems card.
  - D1/D2: clash-free timetable, subject teachers per class block, other schools' own teachers, and gradebook classes limited to the teacher's own.
  - D3: register-based attendance.
  - D4: term dates and holidays.
  - D6: release.
- **`scripts/demo-parts/fees.js` (new):** F1 Fees and balance for parents and the admin/bursar.
- **`scripts/demo-parts/bus.js`, `bus.css`:** Parish / School / Bus tiles show the parishes a route crosses. Words wrap only between words, and on narrow phones the Parish tile takes a full row.
- **`scripts/demo-parts/schoolpick.js`:** demo accounts only at invented schools; a real school shows a "no demo data" note.
- **`scripts/demo-parts/primary.js`:** no PINs in account rows; primary notices on fixed dates.
- **`scripts/demo-parts/grades.css`:** release bar and fee styles.
- **`scripts/build-polished-demo.py`:** demo account rows without PINs; runs the v10 patches and parts.
- **`docs/design/DEMO-FILE-NOTES.md`:** v10 section; the old "Jordan Campbell" note is marked removed.

### Real app and database
- **`supabase/migrations/20261210000100_v10_extensions_and_school_types.sql`:** PostGIS, btree_gist, and school types `prep`, `infant`, `high`.
- **`supabase/migrations/20261210000200_v10_parishes.sql`:** the 14 parish outlines.
- **`supabase/migrations/20261210000300_v10_stage1.sql`:**
  - School grade ranges, and student sign-in only for grades 7–13.
  - One account per phone number; single-use link codes (stored as a fingerprint, 5 tries per 15 minutes).
  - Unlinking a guardian needs a reason.
  - R1–R8, with a trip blocked from starting until its route is ready.
  - Timetable slots with no clashes.
  - `attendance_summary`, `public_holidays` and `calendar_warnings`.
  - Marks limited to 0–100 %.
  - Fee due dates, receipts numbered in order, and `fee_balances`.
  - `school_locations` / `my_school_pins()`.
  - Directory problems.
- **`supabase/seed/demo.sql`:**
  - Demo emails end in `.example`.
  - Invented pins for the demo schools; routes end at the school gate.
  - Fixed-date events.
  - "School fee 2026-2027 (DEMO)": the helper had named it "Auxiliary fee", and I renamed it as you asked earlier.
- **`supabase/tests/database/15_v10_stage1.test.sql` (new):** 115 tests.
- **`_fixture.sql`:** plates no longer look like PINs.
- **`03_teacher.test.sql`:** fixed dates replaced by "today minus 2 days".
- **`app/src/screens/fees/Fees.tsx`:** the receipt number is optional; blank means the next number in order.
- **Demo email change** in `app/src/auth/SignIn.tsx`, the e2e tests, `README.md` and two scripts.

## (b) Tests (real runs, 10 December 2026)

| Check | Result |
|---|---|
| Database (pgTAP) | 675 passed, 0 failed (was 560) |
| Unit tests | 63 of 63 passed |
| Type check, build | passed |
| Browser suite, fresh demo data | 1st run: 45 passed, 1 failed, 30 skipped. The failure was the primary class rename timing out after 30 seconds. That file then passed on its own, and a 2nd full run gave **46 passed, 0 failed, 30 skipped** (was 44 / 0 / 32). |
| Demo, all 14 accounts, every tab, phone and desktop | no page errors |
| Timetable clashes (Demo High, 38 classes × 5 days × 8 periods) | 0 |
| Marks release | Before release the parent still saw 81% for Shanique's Maths; after release, 12%. Logged. |
| Fees | J$15,250.50 − J$1,000.50 = J$14,250 (exact). A too-large amount and "12.345" are refused. The receipt follows in order (DHS-000016). Teachers see no fees. Demo Westmoreland High has its own receipt numbers (DWH-…). |
| Route rules | Bus 12: approved cross-parish, St. Catherine → Kingston → St. Andrew. Bus 7: all in St. Andrew. Every rule passes. |
| PIN search (1234, 2468, 1357, 1470, 9753) | Real app: no hits. Demo: hits only inside the PDF reader's font tables, the list of PINs too common to allow, and the advice "Avoid 1234". Every stored PIN is blank. |

## (c) Before and after
- **Every screen:**
  - before: `docs/design/v10-baseline/` (demo) and `docs/design/v10-baseline-app/` (real app);
  - after: `docs/design/v10-after/` (the same names).
- **Side by side:** `docs/design/v10-compare/` (bus, home, timetable, gradebook, admin, transport, grades, sign-in, driver).

## (d) Not done, and why
- **Real app screens not yet wired to the new database parts:** `my_school_pins`, route readiness, release history, and calendar warnings. Stage 1 put them in the database with tests; the screens come in a later stage.
- **Gate officer role:** it doesn't exist in the database yet, so its map rules are not covered.
- **Demo state is in memory:** a mark released or a payment recorded is gone after a reload. This is on purpose; the demo keeps nothing personal.
- **Parent "Needs you" line for fees:** I added fees to the parent's tools list (School life) only. A Needs-you line would change the home screen layout, so I'm asking first.
- **Primary marks:** they already go to parents only when the teacher sends progress, so I made no change there.
- **Map tiles:** they can't load in this workspace (the map server is blocked here), so the screenshots show the built-in drawn map.

## (e) New [Owner to fill in] items
1. 2026–27 term dates from the Ministry calendar. The GUESS used is 7 Sep – 18 Dec, 4 Jan – 31 Mar, 12 Apr – 2 Jul.
2. Public holiday dates for 2026–27, and what happens when one falls on a weekend (all marked GUESS).
3. Grade ranges for all-age, prep and infant schools, and the CSEC and CAPE years.
4. An official parish boundary source and its licence (the current outlines are simplified ones from the demo).
5. Should excused absences count as school days? They don't at the moment, which matches the existing screens.
6. Link code lifetime (7 days, GUESS) and tries (5 per 15 minutes, GUESS).
7. Check the 30 schools on the Directory problems list against the Ministry school directory.
8. Grading scale per school (the A+ to F− default is marked).
9. Payment provider (no card payments in the app until chosen).
