# Checkpoint 6: known bug fixes and the parent link slip (Monday 28 December 2026)

The owner said "next" with their confirmations of 28 December (recorded in `SPEC.md`). This is Checkpoint 6 of the final locked design prompt, "FIX THESE KNOWN BUGS", plus the parent link slip the owner approved. Decisions 259 to 264 in `OWNER-DECISIONS.md`. Pictures in `design/ck6/` (390 by 844): `before-` and `after-` for each bug, and the slip.

## 1. The two missing Westmoreland school pins

- **What was wrong:** Cairn Curran Primary and Chantilly Primary had no position, so the school list said "Location not confirmed" and their maps had no pin.
- **Fix:** both now sit at the community coordinates the owner sent (`design/reference/README.md`):
  - Cairn Curran Primary (Cairn Curran): 18.22804, -78.01220
  - Chantilly Primary (Lennox Bigwoods): 18.21392, -77.97214
- Both are marked **approximate**, so the map says "Approximate location" until a school admin sets the exact gate pin.
- **Tightening other pins:** I looked for any approximate school that also has an exact position in the app's own lists (the OpenStreetMap directory and the Ministry list). There are none, so no other pin was moved and nothing was guessed. These schools stay approximate (138 including the two above):

  - **Clarendon** (9): Bernadette's Prep, Bethel McKain Prep, Calvary Baptist College, Elgin Primary, Emmanuel Prep, May Pen Academy, Palm Summit Prep, Prospect Primary, Staines Prep
  - **Hanover** (2): ABC Learning Centre, Alpha-Step Pre School & Prep
  - **Kingston** (1): Ark of Christ Prep
  - **Manchester** (9): Beaumont High, Bethel Christian Prep, Campbell Castle SDA Prep, Harry Watch Primary, Manchester Academy, Mitchell's Prep, Ramble Primary, St. Paul of the Cross High, Waterloo Primary
  - **Portland** (8): Belle Castle Primary, Bellevue Primary, Bybrook Primary, Claverty Cottage Primary, Coopers Hill Primary, Rock Hall All-Age, Shirley Castle Primary, The Hill Prep
  - **St. Andrew** (27): Balmoral Prep, Craighton Primary, Fairway Prep, Faith for Today Prep, Fay Simpson Prep, Future Pioneers Prep, Gale Academy, Grace Christian Academy, James Delta Prep, Kids of Vision Prep, Little School House, Mission Prep, Model Private Prep, New Life Prep, New Vision Prep, Peter's Rock Prep, Redeemed Prep, School of Destiny, Solomonic All Saints Prep, Splendor Prep, Stony Hill Prep, Superior Prep, Total Care Montessori, Waltham Education Centre, Wilmots Prep, Yadar Prep, Zenith Learning Centre
  - **St. Ann** (13): Brookham Prep, Brown's Town Prep, Chester Primary, Clever Kids Academy, Jewels for Jesus, Landmark Academy, Logan's Prep, Muirhouse Primary & Junior High, PDL Academy, Shar-mar Prep, Step Academy, TCA Academy, Vista Prep
  - **St. Catherine** (18): Bourne Gordon Prep, Brown's Little People Prep, Damal's Learning Centre, Eagle's Prep, El Shaddai Learning Centre, Gemevas Prep, Good Shepherd Prep, House of Praise Prep, Linstead Prep, Mickelton Prep, Miracle Prep, PGA Academy, Rainbow Children's Academy, Relet Prep, Right Start Learning Centre, Shornville K&P, Spring Gardens All-Age, St. Bennett's Prep
  - **St. Elizabeth** (9): Bull Savannah Prep, Goshen Academy, Junction Kinder-Prep, Kayan Prep, Lalor Primary, Mount Osborn Primary, New Market Prep, Newton Primary, Wilanel Prep
  - **St. James** (15): 3 Steps Ahead Prep, Central Academy, Cornwall K&P, Eagle's Prep, Edward's Prep & High, Embassy Academy, Greenwood K&P, Haughton's Academy, Hurlock Education, Jarrett's Commercial & Prep, Montpelier College, Priscilla's Prep & High, St. Ayres High, St. Evans, St. James College
  - **St. Mary** (5): Free Hill Primary, Phoenix K&P, Rock River Primary, Tapps Prep, Wallingford Primary
  - **St. Thomas** (8): Alexander Prep, Bethesda Primary, Cedar Valley Primary & Junior High, Miramar Kinder Prep, Sankofa Prep, St. Thomas Kinder Prep, Wilmington Primary, Winchester Primary
  - **Trelawny** (6): Cauldean Prep, Falmouth SDA Prep, Hampden Primary, Immanuel Success Prep, Rio Bueno Primary, Salt Marsh Primary
  - **Westmoreland** (8): Barham Christian Education, Cairn Curran Primary, Chantilly Primary, Elite Prep, Excelsior Care Prep, Negril Academy, Porter's Mountain Primary, Touch of Love K&P
- **The real app:** it has no national school list. A school's pin is set by its own admin (and marked exact when they do), so there was nothing to change there.
- **For the owner to know:** in the preview, the Map tab for a **primary** school family still shows only "No school bus for ..." and no map (it was like that before this checkpoint; the real map was built for high school families). I did not change the Map tab. The two pins are in the school data and the school list now; a primary family will see the pin on the map once that screen shows the real map. Say if you want the primary families' Map tab to show the real map with their school pin.

## 2. Bus stop names

- **What was wrong:** the preview made stop names from map data. A second stop near the same district became "Little London square" (a made-up square), a third "Little London (3)", and OpenStreetMap house addresses came through whole ("No.51b, 2C, St. Pauls, Little London").
- **Fix (preview):** names are now the road and the district ("St. Pauls, Little London"), else the road, else the district, and "Stop 3" (and so on) where no clean name is left, as the Stage 5 rules asked. Each name is tidied:
  - parts that are only a house number or unit code ("No.51b", "2C", "#4", "Lot 12") are dropped;
  - "(3)" counters are dropped;
  - a part said twice is said once;
  - each word gets a capital ("Little London square" becomes "Little London Square"), while words already written with capitals ("St.", "McKenzie", "UWI") stay as typed.
- Routes saved on a phone with the old names are made again (a new cache key), so nobody keeps the messy names.
- **Before and after** for Little London High's routes:
  - before: "Little London square", "No.51b, 2C, St. Pauls, Little London", "No.01, 1C, St. Pauls, Little London", "No.12, 1C, Trinity, Grange Hill", "Grange Hill square"
  - after: "Stop 3", "St. Pauls, Little London", "St. Pauls", "Trinity, Grange Hill", "Little London – Grande Hill Road"
- **The real app:** stop names are typed by the school admin (the demo stops are "Demo Stop A1" and so on, already clean). The route editor now tidies each typed name with the same rules before saving, and asks for a real name if a stop is only a house number. The preview's route editor does the same.

## 3. Student IDs used the wrong school

- **What was wrong:** the preview's invented students got their numbers when the preview started, from the St. Andrew slot school, before a school was picked. Picking Little London High changed the school, but not the numbers, so they stayed `STA-001-26-0001-1`. Tia's number was in an older form (`DWH-2026-0090`).
- **Fix (preview):** a student's ID always starts with their own school's code (parish and school number) as it is now, for example `WML-001-26-0001-x` at Little London High. The year and sequence are kept and the check digit is worked out again. Tia's number now has the same form.
- **The real app:** student numbers are typed or imported by each school and are unique within that school; the app never makes them from another school's code, so nothing needed changing.

## 4. Tia's status

- **What was wrong:** the preview had two answers to "is this child on the app?". The older Home said "Not on the app yet" for any child outside the main school, while Attendance and the bus treated Tia (at the second high school) as a normal pupil.
- **Fix (preview):** one answer for every screen (`kidOnApp`): a child is on the app when their school keeps their record here. Tia's school does, so she shows her attendance everywhere. A child whose school is not on the app would now show "Not on the app yet" on Home **and** on Attendance, with no attendance figures.
- **The real app:** a child's status comes from one place, the student record and the parent's link on the server; every screen reads the same row rules, so there was no mismatch to fix.

## 5. Parent link slip (owner-approved, 28 December 2026)

For young pupils with no login, so their parents can still scan and link at once.

- **Where:** People, Students, the **Parents** button on a student, **Print parent link slip**. In the preview: People, Parents and guardians, find the student.
- **What the slip shows:**
  - the school's name;
  - the student's first name and surname;
  - the class;
  - the QR (drawn on the phone, the same way as the student's own My Parent Code);
  - the code written out;
  - "Open ScholarHelm JA, go to My Children, tap + Add child, scan this code and confirm your child's date of birth. Keep this slip private."
- **Never** the date of birth.
- It opens the browser's print dialog. **Nothing is downloaded or saved**, and there is no export.
- **One student at a time.** There is no whole-class version, because class list exports stay off until the attorney's review.
- **Who can print:** only an admin of that student's own school, with the authenticator sign-in. The server checks this (`admin_student_link_slip`). Teachers, parents, students and other schools' admins get nothing. Students still see only their own code.
- **Audit log:** every print request is logged (who, which student, when), without the code itself.
- **Limit:** 60 slips an hour for each admin, so nobody can print a whole school by looping.
- It works for students with no email or login.

## 6. Two pages opened just over the 1.5 second limit

The six-sizes check (every screen on a slow phone signal) found School settings (admin) and Notes (parent) opening in 1.51 to 1.53 seconds, against the 1.5 second limit, before this checkpoint and again on its first run. The limit was not raised; the pages were made faster.

- **School settings** asked the server for the colour cut-offs twice at the same moment, and for the crest too. A browser opens only six connections to one server, so one of the page's own requests waited for a second trip. The two cut-off asks now share one request, and the crest loads once the rest of the page is on screen. Locally, on the same slow signal: 1.51 s before, about 1.05 s now.
- **Notes** waited for the list of children before asking for the selected child's notes. It now starts loading the child chosen last time (or the first child this parent had last time, only an id kept on the phone, as Progress already does) at the same time, and asks again only if the list says otherwise. Locally: 1.50 s before, about 0.9 s now.
- A unit test checks that two asks for the cut-offs at the same moment make one request, and that a later ask goes to the server again.

## Tests

- **Preview** (`e2e/ck6-preview.spec.ts`). Each failed on the old build and passes now:
  - the two pins (coordinates, approximate, no "Location not confirmed");
  - stop names in the admin route editor (the three example names cleaned; no "(3)", "square" or house numbers);
  - student IDs start with WML and have a valid check digit;
  - Tia is on the app, with her attendance;
  - the slip (Day and Night): what it shows, no date of birth, the print dialog, two prints give two audit rows, no download;
  - another school's student gets no slip button; parents and teachers have none.
- **Unit tests:** `stopName.test.ts` (the three owner examples and more); `linkslip.test.tsx` (one student, print dialog, print again asks the server again, no date of birth, no download, refusal, school admin only); route form test for a stop with only a house number.
- **Database** (`34_ck6_link_slip.test.sql`, 27 checks):
  - signed out, another school's admin, an admin without the authenticator, a teacher, a parent and a student are all refused;
  - the admin of the school gets the code;
  - the answer has no date of birth;
  - each print is logged, and the code is never in the log;
  - the hourly limit works;
  - it works for a pupil with no login.
- **App browser tests** (`e2e/ck6-link-slip.spec.ts`):
  - the admin prints a no-login pupil's slip: the right code, no date of birth, the print dialog, an audit row for each print, only the slip printed, no download;
  - a teacher, a parent and the other demo school's admin get 403 from the server and no code.
- No existing test was changed, skipped or weakened.

## Pictures (`design/ck6/`)

- `before-` and `after-`: `pins-school-list`, `stop-names`, `student-id`, `tia-attendance`, `tia-family-sheet`.
- Preview slip:
  - `after-slip-button-day` and `-night`;
  - `after-slip-screen-day` and `-night`;
  - `after-slip-print-preview-day` and `-night`.
- App slip: `app-slip-button-`, `app-slip-screen-` and `app-slip-print-preview-`, each `day` and `night`.
