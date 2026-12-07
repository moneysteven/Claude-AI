# Your decisions of 7 December 2026: what was built

Demo data only: the fake "Demo High School" and invented people. Nothing here has been tried with real data.

## 1. The phone's own font
Kept. Inter is not downloaded. Nothing else changed.

## 2. Saved copies: encrypted, wiped on sign-out, and a "Shared computer" option
Attorney to confirm.

**What was built (tested)**
- **Encrypted.** Every saved copy is encrypted on the phone or computer with AES-GCM, using a 256-bit key made by the browser's own Web Crypto.
  - The key is "non-extractable": the app can use it, but no code (including ours) can read the key out of the browser.
  - The key is kept in the browser's IndexedDB, and the encrypted copies are kept in localStorage.
  - Storage names are one-way fingerprints, so they do not show which screen or pupil a copy is for.
  - Tested: no names, phone numbers, pupil ids or screen names appear in storage, and a changed copy is refused.
- **Wiped on sign-out.** Sign-out, including the automatic sign-out after inactivity, deletes every copy **and the key**.
  - So any copy someone had taken before sign-out can never be read.
  - Tested in the unit tests, and in a real browser.
- **Cleared after 7 days.** Staff copies are cleared after 7 days.
  - **Families' copies follow the same 7-day rule.** Your decision named staff only. Tell me if families should keep theirs longer or shorter.
- **"Shared computer, don't save"** is a tick box on the sign-in page. When it is ticked:
  - nothing is saved, encrypted or not;
  - the sign-in lasts for that browser tab only, so closing the tab or the browser signs the person out;
  - tested: nothing is saved, and a new tab is not signed in.
- **Where it shows.** The box is on both sign-in tabs ("Parent or staff" and "Student"), because students may use lab computers. Tell me if you want it on the staff tab only.

**What it does not protect against.** Someone who picks up an unlocked phone while the person is still signed in sees what the app shows. Encryption cannot change that. The automatic sign-out after inactivity is what limits it.

**Still not encrypted.** The driver's taps waiting to send while there is no signal: these are a pupil id, "got on" or "got off", and the time. They are deleted as soon as they are sent. Attorney to confirm.

## 3. Marks wait for "Release marks"
**What was built (tested)**
- A new mark is seen only by the teacher (and the admin) until the teacher taps **Release marks** on that assessment and confirms.
- After release:
  - students and parents see every mark for that assessment;
  - they get a notice;
  - marks changed later are shown straight away.
- The release is recorded in the audit log with who did it and when.
- Only the subject's teacher or the school admin can release, and only once. An assessment with no marks cannot be released.
- The teacher's list shows "Released" or "Not released" for each assessment.

Tested in the database (12 tests) and in the browser:
- the student does not see the mark;
- the teacher releases it;
- the student then sees "85% · A".

## 4. Live bus map for parents
**What was built (tested)**
- Each child's card on the Bus tab shows:
  - a line such as "The bus is about 1.2 km from Demo Stop A1 (in a straight line). Updated 15 seconds ago.";
  - a small map with two markers: the bus, and that child's own stop.
- **No other children's details.** The map shows no other children, names or stops. Tested: the answer contains no other pupil's name or stop.
- **Only while on route.** It shows only while the trip is running (started and not yet ended). Before and after, the parent sees "The live map shows here while … bus is on route", and the stored position is hidden too. Tested in the database.
- **Only the parent's own child.** Asking for another child is refused. Tested.
- **Updates every 20 seconds** (your range was 15 to 30), only while the screen is open.
- **Driver's side.** The driver's phone now sends its position every 20 seconds (it was 60), only while the driver has "Share bus location with parents" on.
- **Map pictures.** They come from OpenStreetMap's free tile server: no account, no key, no cost.
  - The map moves only when the bus nears its edge, so few pictures are downloaded: about 6 to 9, roughly 150 KB the first time (GUESS from typical tile sizes; not measured on a real phone).
  - With **Data saver** on, the map waits for a tap on "Show map".
- **[Owner to fill in: map tile provider for scale]**
  - OpenStreetMap's free server is meant for light use. Its rules ask heavy users to use another provider.
  - A few pilot schools should be fine (GUESS). Before many schools use the map, choose a provider and budget, or host the map pictures yourself.
  - Changing it is one line, in `app/src/lib/tiles.ts`.
- **Privacy note for the attorney.** OpenStreetMap's server sees which map area is being looked at and the phone's internet address. It does not see who the parent is, the child or the school. The request names the app's web address only, not the page.

**Bug found and fixed while testing this.** The driver's "Share bus location" switch never actually sent the position. The database library only sends a request once its result is used, and that one call never used it. The same mistake meant that opening an emergency broadcast was never marked as "seen". Both are fixed and now tested.

## 5. Absence notes: typed reason only, photos switched off
**What was built (tested)**
- Photos are **off for every school**.
  - The parent's form shows no photo field.
  - The database refuses a note with a photo, and the file store refuses an upload, while the setting is off (tested).
- The photo feature is built and ready:
  - the parent can take or choose a photo;
  - it is shrunk to save data;
  - only the child's teachers and the school office can open it;
  - the teacher taps "Open photo" to see it.
  - Tested in the browser by switching it on for the demo school, then off again.

**Replaced by round 2:** photos are now switched on by the school admin in School settings, after the attorney's sign-off is recorded. See `OWNER-ANSWERS.md`, section 9. The old steps below no longer work on their own.

**(Old) How you switch photos on for one school, after the attorney's review**
1. Open your project at supabase.com.
2. In the left menu, click **SQL Editor**, then **New query**.
3. Paste this line. Replace the name with the school's exact name:
   ```sql
   update public.school_settings set feature_absence_photos = true
    where school_id = (select id from public.schools where name = 'Demo High School');
   ```
4. Click **Run**. To switch photos off again, run the same line with `false`.

## 6. Percentage and letter grade, with each school's own scale
**What was built (tested)**
- Students and parents see each mark as, for example, "85% · A".
  - If a school has no scale yet, only the percentage shows.
- The school admin sets the scale in **More > School settings > Grading scale**:
  - up to 15 grades;
  - each grade has a letter such as A, B+ or 1, the percentage where it starts, and an optional meaning;
  - the lowest grade must start at 0%;
  - mistakes are caught before saving, and again by the database.
- **Every change is recorded in the audit log.**
- **The demo scale is a GUESS:** A from 80%, B from 70%, C from 60%, D from 50%, U below. [Owner to fill in: grading scale per school]

## 7. Incident types: a list each school controls
**What was built (tested)**
- The school admin edits the list in **More > School settings > Incident types**: add, remove and reorder.
- Teachers choose from that list when they report an incident.
- A type that is removed is switched off, not deleted, so past incidents keep their type.
- If a school has no list yet, the teacher types the type.

**Current list, for you to confirm with the pilot school:**
1. Behaviour
2. Lateness
3. Bullying
4. Injury
5. Health
6. Uniform
7. Other

## 8. Voiding payments
**What was built (tested)**
- Voiding stays admin only, and needs a written reason.
- It is recorded in the audit log with the reason.
- Everyone at the school with the principal's role is notified, with the reason; nobody else is.
- The void dialog now tells the admin this.

## Still open: answer these together

**All 14 were answered on 7 December 2026. See `OWNER-ANSWERS.md` for what was built.**

1. **Authenticator code for teachers and drivers:** required, or offered with "Not now" (as now)?
2. **Inactivity sign-out times:** admin 15 minutes, teachers and drivers 30 minutes, families 7 days (GUESS). Keep or change?
3. **Consent purposes wording:** school records, attendance alerts, school bus check-ins (GUESS). Attorney to confirm.
4. **Sign-in lockout on the free plan:** accept the current protection (limit per internet address, strong passwords, authenticator codes), or plan a paid Supabase plan later?
5. **Dependabot alerts on GitHub:** switch them on? They are free.
6. **Data request reply deadline:** blank until the attorney confirms it. [Owner to fill in: response deadline confirmed by attorney]
7. **Saved copies:** families keep the same 7-day limit as staff. Keep it? Show "Shared computer, don't save" on the student tab too (as now), or the staff tab only? Attorney to confirm the encryption rules.
8. **Map pictures provider** for more than a few schools: [Owner to fill in: map tile provider for scale].
9. **Absence-note photos:** switch on after the attorney's review, per school (steps above)?
10. **Grading scale** of each pilot school: [Owner to fill in: grading scale per school].
11. **Incident types:** confirm the list above with the pilot school.
12. **Preact instead of React** (Stage 6): keep the smaller build?
13. **SMS provider and budget**, if text messages are wanted: [Owner to fill in: provider and budget].
14. **Online payment provider and budget**, if paying in the app is wanted: [Owner to fill in: provider and budget].

## Test results after these changes

| Check | Result |
|---|---|
| Type check (strict) | Passed |
| Unit tests | 60 passed |
| Browser tests | 39 passed (8 screenshot tests skipped unless asked for) |
| Accessibility (axe, WCAG 2.2 A and AA) | Passed, now including School settings |
| Database tests | 26 schema checks and 481 pgTAP tests passed |
| API tests | 26 passed |
| `npm audit` (what reaches phones) | 0 vulnerabilities |
| `npm audit` (including build tools) | 4 moderate, in build-time tools only, unchanged |
| Main code, compressed | 74 KB (was 72 KB) |

## Files changed

**Database**
- `supabase/migrations/20261207002400_owner_decisions.sql`
- `supabase/tests/database/12_owner_decisions.test.sql`
- `supabase/tests/database/_fixture.sql` and `02_parent.test.sql`
- `supabase/seed/demo.sql`: demo marks released, the demo grading scale, the incident list.
- `supabase/seed/remove-demo.sql`: also removes the demo's stored files.

**App**
- `app/src/lib/vault.ts`: new; the encryption.
- `app/src/lib/sharedDevice.ts`: new; the shared-computer option.
- `app/src/lib/offlineCache.ts`: now encrypted.
- `app/src/lib/grades.ts`: new; letter grades.
- `app/src/lib/tiles.ts`: new; the map maths.
- `app/src/lib/supabase.ts`: the sign-in storage, and file upload and opening.
- `app/src/screens/account/SchoolSettings.tsx`: new.
- `app/src/screens/grades/Classes.tsx` and `Marks.tsx`
- `app/src/screens/bus/FamilyBus.tsx` and `Roster.tsx`
- `app/src/screens/attendance/FamilyAttendance.tsx`, `AbsenceNotes.tsx` and `data.ts`
- `app/src/screens/welfare/Welfare.tsx`, `fees/Fees.tsx` and `alerts/Broadcast.tsx`
- `app/src/auth/SignIn.tsx` and `AuthProvider.tsx`
- `app/src/App.tsx`, `lib/nav.ts`, `screens/account/More.tsx` and `lib/useRpc.ts`
- `app/vite.config.ts`: the security policy allows map pictures from `tile.openstreetmap.org` only.

**Tests**
- `app/src/lib/grades.test.ts`, `tiles.test.ts` and `offlineCache.test.ts`
- `app/e2e/photos.spec.ts` (new), plus `learning`, `bus`, `office`, `offline` and `a11y`
