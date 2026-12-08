# ScholarHelm JA design polish v2, Stage 3: every screen on the new design

Prepared 8 December 2026 for Steven Scale Solutions.

**Scope.** Every screen in the app now uses design v2, one role at a time: driver, teacher, parent, student, school admin, Ministry. The old design (v1) has been deleted. Every date reads DD Month YYYY in Jamaica time.

**Not changed:**
- security rules, permissions and database policies;
- the logic of any server function (one migration changes only the wording of three dates and times, see below);
- test logic;
- the offline saved-copy code.

**What to look at:** `scholarhelm/docs/design/ScholarHelm-app-review-stage-3.html`
- One self-contained file, 92 screens, invented demo data only. It opens in any browser with no sign-in and no internet.
- Pick a **Role** at the top (Sign-in, Student, Parent, Teacher, School admin, Bus driver, Ministry), then a **Screen**. "Wide screen" shows the computer layout.
- Each role opens on its home screen.
- Compare with `ScholarHelm-app-review-before.html` (Stage 1, the same screens before the change).

## Decisions followed (all six, as approved)

| Decision | Where it shows |
|---|---|
| Field borders #8C8675 | Every text box, select, date field and checkbox |
| No dark mode | Light only. High contrast still works (now on the v2 colours) |
| Crest placeholder | Top bar, sign-in, About, and the app icon: a plain shield with a gold rule. [Owner to fill in: crest artwork, or keep plain] |
| Quiet blue demo strip | "Demo. Invented data only." on every screen |
| 72 px driver buttons | Start route, End route, the boarding buttons and SOS |
| Slogan removed | Sign-in, the opening screen and the page title |

## Dates and times

**Both date fixes from Stage 1 are done:**
1. `formatDay` used to give "Tue 8 Dec". It now gives "8 December 2026".
2. `relativeTime` used to fall back to "Tue 8 Dec" for anything older than two days. It now gives "8 December 2026".

**Everywhere else:**
- Page subtitles give the full day: "Tuesday 8 December 2026".
- Date pickers write the chosen day out underneath, because the phone shows its own format inside the box (for example 12/08/2026, which is ambiguous):
  - Due date, fee dates, payment day, absence-note days and the Ministry date range use the new `DateField`.
  - "When it happened" on an incident uses the new `DateTimeField`. It repeats the typed clock time in words, for example "8 December 2026, 5:05 pm".
- Times are 12-hour without a leading zero: "9:05 am".
- All dates and times are worked out in Jamaica time (America/Jamaica), whatever time zone the phone is set to.

**Alert text written by the database.** Three server functions put a date or time into the text of an alert. A new migration, `supabase/migrations/20261208000100_date_wording.sql`, copies each function unchanged except for its format string:

| Function | Before | After |
|---|---|---|
| `submit_register` (the "marked absent" alert) | "Register for Tue 08 Dec." | "Register for 8 December 2026." |
| `record_rider_event` (on or off the bus) | "At 09:05 am." | "At 9:05 am." |
| `require_messaging_open` (out-of-hours message) | "from 07:00 am" | "from 7:00 am" |

No checks, permissions or grants change. "create or replace" keeps the existing grants. The database tests still pass: 539 of 539.

**Correction to Stage 1.** The Stage 1 audit said `toISOString()` in `attendance/data.ts`, `home/ministryShared.tsx` and `learning/Homework.tsx` could give the wrong day. **That was wrong.** Each one starts from the Jamaica date at noon UTC and only adds or subtracts whole days, so the result is always the right calendar day. They are left as they are. (I said this during the stage; this is the written record.)

## Screen by screen

"Before" is the Stage 1 review file. "After" is the Stage 3 review file.

### Shared frame (every role)

| Screen | Before | After |
|---|---|---|
| Top bar | Green bar, round logo, school name in white | White bar with a hairline. Crest, "ScholarHelm JA" and the school name on the left. Bell with the unread count as plain text, and an account menu (name, role, Settings, Switch role, Sign out) on the right |
| Navigation | Bold labels, pill highlight | 24 px icons with labels. The active tab has a 2 px green rule |
| Page title | 30 px bold | 24/32, weight 600, 2 px gold rule under it |
| Panels | 12 px corners, drop shadows | 8 px corners, hairline border, no shadow |
| Content width | Full width | About 960 px on a computer |
| Demo banner | Yellow bar | Quiet blue strip |
| Offline strip | Grey | Warning tint, same words |
| Empty states | Large icon and a box inside the panel | One line of text, no box inside a box |
| App icon | Green square with a yellow dot | Ink square with the white shield and gold rule |

### Sign-in

| Screen | Before | After |
|---|---|---|
| Sign in | Green header with slogan, rounded card | Paper page, white top bar with the crest, a panel with the title and gold rule. No slogan. Footer: "ScholarHelm JA is provided by Steven Scale Solutions." |
| Student sign-in, forgot password | Same old look | Same new look. All targets at least 48 px |
| Authenticator code | "Enter the 6-digit code" | "Enter your six-digit code" |
| First sign-in guide | Big icons in green circles | "A short guide to the app", one quiet panel per step with a 20 px icon |
| Password strength bar | Old green and yellow | Green, warning amber or red, always with the word |

### Bus driver

| Screen | Before | After |
|---|---|---|
| Home (Your route) | Route in a card, 56 px buttons, "Tue 8 Dec" | Route as a section with the date written out. Start route is 72 px. SOS sits on its own after a hairline, with "Emergency only. You will be asked to confirm." |
| Roster (route running) | Cards per stop, chips for status | Subtitle "Tuesday 8 December 2026 · N on the bus now". Running late and End route are full width and stacked on a phone. Each stop is a section; children are a divided list with an icon-and-word status |

### Teacher

| Screen | Before | After |
|---|---|---|
| Today | Badges for counts | Form class with "Take the register", lessons as time · subject · room, and "Waiting for you" with plain numbers |
| Register (list) | Coloured chips | Rows with an icon-and-word status ("To do") |
| Register (one class) | Names squeezed beside the buttons on a phone | Name on its own line on a phone, then Present, Absent and Late full width. **Fixed:** the selected "Late" button had no fill colour |
| Classes, assessments | Cards with shadows | Plain rows, "Released" status with icon and word |
| Homework | Phone date box only | "Due" date field writes the day out |
| Timetable | Bold tabs | Quiet day switcher; times tabular |
| Notices, Messages | Shadowed cards | Rows; empty states as one line |
| Welfare | Phone date-time box only | "When it happened" repeats the time in words |

### Parent

| Screen | Before | After |
|---|---|---|
| Today | One large card per child with tiles | **One compact status row per child:** name and class, then Today (status), This term (percentage, red with a link when below the school's target) and Bus. Consent notice stays inside the child's row |
| Alerts from the school | "Mark all read" wrapped onto two lines | Stays on one line |
| Attendance | Four tiles | A ruled table: Present (last 60 days), Days absent, Days late, Days excused. Absence-note days use date fields; the reason box is the standard field |
| Bus | Subtitle "Today"; the stop shown twice before the route starts | Subtitle with the date. "Not on route yet" before the route starts. Map tiles that cannot load (offline) are hidden instead of showing a broken-image icon |
| Marks | Cards | Plain rows, score and grade right-aligned |

### Student

| Screen | Before | After |
|---|---|---|
| Today | Two columns: lessons beside homework | Today's lessons first and full width, then homework due soon, then notices |
| Timetable, Homework, Marks, Notices, Me | Old look | New look; dates written out ("Due 10 December 2026") |

### School admin

| Screen | Before | After |
|---|---|---|
| Today | Four tiles and yellow chips for classes without a register | **Plain tabular figures:** "Attendance today" table (here today, present, late, absent, excused, registers taken), classes without a register as plain names, "Waiting for you" with plain numbers. An open SOS count is red. Emergency broadcast button unchanged |
| Alerts, Emergency broadcast | Shadowed cards, three tiles after sending | New look; "who has seen it" is a table |
| People, Fees | Tiles for fee totals. The Find button sat out of line with the search box. Fee balances were red warning badges | Fee totals are plain figures. Find lines up with the box. Balances are plain figures with "to pay". Fee dates use date fields |
| School settings | Old look | New look |

### Ministry

| Screen | Before | After |
|---|---|---|
| Overview | Tiles; no statement about personal data | **"Aggregate data only, no personal information"** at the top. Schools and students counted as a table; attendance by school as a table |
| Attendance | Phone date boxes, custom select | Same notice. Date fields write the day out; "Group by" uses the standard select |
| Schools | Old look | Same notice; enrolment tables |

## Old design removed

- Deleted: `design/BrandMark.tsx`, `design/controls.tsx`, `design/states.tsx`, `design/surfaces.tsx`.
- Deleted: the old colour, type, corner and shadow tokens in `styles.css`, and the old high-contrast block. High contrast now uses `design/tokens.css`. In high contrast, panels and fields keep the 2 px border.
- `design/index.ts` now only points to `design/v2`.
- `design/states.ts` is kept as a one-line pointer, so the offline test's import of `savedCopyText` still works without changing the test.

## Checks run (8 December 2026, local Supabase, fresh demo data)

| Check | Result |
|---|---|
| Type check (`tsc`) | Passed |
| Production build | Passed |
| Unit tests (`npm test`) | 95 of 95 passed |
| End-to-end, full suite | 43 passed, 22 skipped (the same skips as before this stage) |
| Accessibility (axe checks in the end-to-end run, every role) | 7 of 7 passed |
| Database tests (pgTAP) | 539 of 539 passed |
| API security tests | 34 of 34 passed |
| Dependency check (`npm audit`) | **0** in the code that ships to phones. **4 moderate** in build-time tools only (`glob` and `minimatch`, used by the PWA plugin when building). The only offered fix downgrades the PWA plugin, so it was not applied |

**Note on one end-to-end test.** In one partial run, the authenticator-code test ("a driver types the code once") failed once and then passed when run again. It depends on the 30-second code window. Nothing in this stage touches sign-in logic. Treat it as timing, and watch for it in CI.

**Test files touched (expected text only, no logic):** three expected strings changed because you asked for the new date format:
- `lib/__tests__/lib.test.ts`: "7 December 2026" and "1 December 2026".
- `screens/__tests__/learning.test.ts`: "Due 10 December 2026".

## Commits

| Commit | What |
|---|---|
| `40e57c0` | (1 of 6) Shared frame, sign-in, account screens and the driver |
| `12d84e5` | (2 of 6) Teacher |
| `c24e0d5` | (3 of 6) Parent, plus the date-wording migration |
| `99aaf09` | (4 of 6) Student |
| `d65f3c9` | (5 of 6) School admin |
| `d1392ec` | (6 of 6) Ministry |
| this commit | Old design removed, app icon, review file, these notes |

## Still open

1. **Crest artwork.** [Owner to fill in: official crest or logo, or keep the plain shield.]
2. **The live map is unchanged in style.** It uses OpenStreetMap tiles (free). The pin and bus marker keep a small shadow so they show on any map background.
3. **Screens inside a dialog** (confirmations) were restyled in Stage 2's Dialog component and not reviewed one by one. The review file shows pages, not open dialogs.
4. **Owner-to-fill-in items** from earlier stages are unchanged (grading scale per pilot school, SMS provider and budget, and the rest).
5. **Attorney review.** Still needed before any real data. Nothing in this stage changes that.

## What you need to decide

1. Look through `ScholarHelm-app-review-stage-3.html` and say if any screen should change.
2. Keep the plain shield as the app icon until there is a crest? (Recommended: yes.)
3. Then say "go" for Stage 4.
