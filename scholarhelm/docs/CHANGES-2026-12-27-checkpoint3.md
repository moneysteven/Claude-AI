# Checkpoint 3: Parent Home, the School Day Arc and live registration (Sunday 27 December 2026)

The owner said "next" after Checkpoint 2. Only Checkpoint 3 of the final locked design prompt (`SPEC.md`) was done: Parent Home (Screen 1, `design/reference/screen-1-home.png`). The flight-tracker map (Checkpoint 4), the Progress ring screen (Checkpoint 5) and the rest wait for the owner.

Every change is in both the real app and the preview.

## What a parent sees on Home

- **Sunlight.** Warm sunlight at the top (#F6DFB0 to #FBF4E4 to #FAF8F3), with faint sun rays and very faint leaves drawn in SVG. At night it is a very soft warm glow on #0B0D0F.
- **Two glass pills at the top.**
  - Left: the emerald crest and the child's school. In the preview this is the school picked on that phone; in the app it is the school the child is at.
  - Right: the child's initials in emerald inside a gold ring, with "First name · Gr N".
  - Tapping the right pill opens the family sheet (see below).
- **The School Day Arc.**
  - It runs from the first lesson (left) to the end of the last lesson (right) of the child's timetable that weekday.
  - Small gold and ivory ticks sit outside a recessed beige groove.
  - The part of the day gone by is one solid colour: green when present, orange when late. There are no gradients on the arc.
  - A golden sun orb with a soft halo sits at the current time, with the time written above it.
  - If the school has no timetable for the day, the arc stays empty and Home says "Times not set yet". It never invents times (decision 180).
- **Inside the arc.**
  - A glass pill with a coloured dot, the word and the time, for example "PRESENT · ON TIME | 7:52 AM".
  - Under it, a big headline, the lesson now with its room ("English A · Room 11B"), and a second line ("All clear today").
  - The headline and pill are measured after every change. If they would touch the arc, they first get smaller, then move lower, then the pill uses its short word (decision 177).
- **"N things to do".** This is a quiet row. It opens a sheet with the consent prompt, homework due and SBA stages, which were cards on the old Home.
- **One floating cream card.**
  - It has a gold bar on the left and shows the latest teacher note: teacher, subject, time (or date) and the note in quotes. Tapping it opens Notes.
  - Under the note, a pale sage strip shows "Bus 9 · Departs 3:15 PM · On time". The strip appears only when the child has a bus, and tapping it opens Map.
  - The Settings switch that hides the strip comes in Checkpoint 4. The hooks are `busOnHome()` in `app/src/lib/prefs.ts` and `S.v27busHome` in the preview.
- **The dock** is Home, Map, Progress and Notes, with Home active.
- **Demo data pill.** "Demo data – not real" stays visible as a small quiet pill under the top pills.

## Registration states

The colours come from the shared Checkpoint 2 function: green for Present, orange for Late, red for Absent, and calm grey for the neutral states. The word is always shown with the colour. When the state changes, the pill, headline and arc fade and rise on the Stage 3 curves, using only transform and opacity. With Reduce Motion nothing moves.

| State | Pill | Headline | Second line |
|---|---|---|---|
| Present | PRESENT · ON TIME, time the register was taken | Safe in class | Lesson now · room; "All clear today" |
| Late | LATE · 12 MIN (app) / LATE (preview), time the mark was saved | Arrived late | Lesson now; "Marked late at registration" |
| Absent | ABSENT | Not in school today | "Marked absent at registration", with "Send an absence note" |
| Excused | EXCUSED ABSENCE | Off school today | "The school has accepted the absence" |
| Before registration | BEFORE SCHOOL, start time | Not at school yet | First lesson and its time |
| Register not taken yet | REGISTER NOT TAKEN YET | School has started | Lesson now |
| After dismissal | SCHOOL'S OUT, dismissal time | School's out | Present / Late / Absent today |
| No school | NO SCHOOL TODAY | No school today | Weekend, holiday name or between terms; "Back on" the next school day |
| No times | SCHOOL DAY | Times not set yet | What the register says |

About the times in the pills:
- Nothing in the app records a gate check-in. The Present time is when the register was taken (decision 170).
- If no time is recorded, the pill shows only the word.
- "Checked out" means after dismissal only, because early sign-outs are not recorded (decision 172, TODO).

## Where the old parent tabs went (nothing is more than two taps away)

| Item | Before | Now |
|---|---|---|
| Today | tab | Home tab |
| Bus | tab | Map tab (also the bus strip on Home) |
| Marks | More › Marks | Progress tab (also the family sheet) |
| Attendance | tab | Family sheet › Attendance (also "Send an absence note" on Home when absent) |
| Messages | tab | Notes › Messages, and family sheet › Messages |
| More (Settings, Help, About, Privacy, Devices and the rest) | tab | Family sheet › Settings and more |
| Sign out | More | Family sheet › Sign Out (and still in More) |
| Alerts (bell) | top bar | Family sheet › Alerts (with the unread count), and Notes › Alerts |
| Notices | More | Notes › Notices |
| Timetable, Term report, Fees | More | Family sheet |
| Consent prompt, homework, SBA stages | cards on Home | "N things to do" on Home |
| Switch child | child list on Home | Child pill › family sheet (light haptic tap on switching) |
| Primary families: Attendance, Messages, More | tabs | Family sheet (Progress is the Progress tab) |
| Preview only: Add or manage children | More | Family sheet |

Other roles' tabs are unchanged:
- Student: Today, Timetable, Homework, Bus, Me.
- Teacher: Today, Register, Classes, Messages, More.
- Admin: Today, Attendance, People, Alerts, More.
- Primary teacher and admin: as before.

## Real app

- `src/screens/home/FamilyHome.tsx`: rewritten as Screen 1. It is still the parent's Home for secondary and primary families.
- `src/screens/home/DayArc.tsx`: the arc, orb, pill, headline and fit-inside measuring.
- `src/screens/home/HomeSky.tsx`: the sunlight.
- `src/screens/home/FamilySheet.tsx`: the iOS sheet behind the child pill.
- `src/screens/notes/Notes.tsx`: the new Notes tab, with a `/notes` route in `App.tsx`.
- `src/lib/schoolDay.ts`: state selection and arc maths. `src/lib/strings.ck3.ts`: all new screen text.
- `src/lib/nav.ts`: the parent and primary-parent docks are now Home, Map, Progress, Notes. `/attendance` and `/messages` are still allowed as inner screens.
- `src/lib/haptics.ts`: a `'child'` tap reason.
- `src/lib/prefs.ts`: the bus strip hook.
- `src/shell/AppShell.tsx`: `data-sky` on the parent's Home. The top bar is hidden there on phones because the pills replace it.
- `src/styles.css`: the Checkpoint 3 section.
  - Tokens for Day, Night and high contrast.
  - Safe areas, and 44 pt targets for the pills, sheet rows, card and strip.
  - A container query for 320 px phones.

## Database

- New migration `supabase/migrations/20261227000100_ck3_family_day.sql`, which adds two functions:
  - `public.family_day(student, date)` returns, for one child:
    - school and grade;
    - why there is no school, if so (weekend, a calendar closure, or between terms) and the next school day;
    - that weekday's timetable slots;
    - the day's register mark with its time;
    - the latest teacher note written by the end of that day;
    - the child's bus, preferring an afternoon route.
  - `public.family_notes(student, limit)` gives the Notes list.
- Both are security definer and refuse anyone who is not a verified guardian of the child (`rls.is_guardian_of`). They count as reads for the read limit.
- `supabase/tests/database/28_ck3_family_day.test.sql` has the pgTAP tests:
  - a guardian sees their own child and no one else's;
  - students and other parents are refused;
  - weekends, holidays and term breaks;
  - the mark and its time;
  - a past day never shows a note written later.
- `supabase/seed/demo.sql`: demo comments on two pupils' marks (decision 173).

## Preview

- New final layer: `scripts/demo-parts/v27.js` and `v27.css`, and `scripts/demo-v27-patches.py`, all run by `build-polished-demo.py`.
- The same Home, sheet, Notes tab, Map tab and docks as the app.
- It reads the register the demo already keeps, and stamps the time when a teacher saves it on that phone.
- Settings › "Test controls: the school day on Home" sets the day, time and register, so every state can be seen (decision 175).

## Tests changed because the owner's design replaced what they checked

| Test | Why it changed |
|---|---|
| `e2e/attendance.spec.ts` "parent sees the absence and sends a note" | The alert is now under Alerts in the family sheet, and Attendance is a sheet row rather than a tab |
| `e2e/bus.spec.ts` and `e2e/v25-map.spec.ts` | The parent's tab is named Map, not Bus |
| `e2e/design.spec.ts` "reduce motion turns animations off" | The parent's counting number is now the average on Progress (`/marks`); Home is the arc |
| `e2e/journeys.spec.ts` "parent reads marks with keyboard only" | Marks is the Progress tab, not More › Marks |
| `e2e/offline.spec.ts` | Home names the child in the child pill instead of listing children as links |
| `e2e/roles.spec.ts` "parent sees both children and the consent prompt" | The children are in the family sheet and the consent prompt is in "Things to do" |
| `e2e/v20-zoom.spec.ts` (card zoom, both Reduce Motion tests, the parent's tab list, alerts from Home) | The parent's Home has no cards that open inner screens, so the zoom is tested from the Notes rows. The parent's tabs are now `/today`, `/bus`, `/marks`, `/notes`, and Attendance, Messages and More are inner screens with a Back button |
| `e2e/v22.spec.ts` "primary › parent sends an absence note" | Attendance is in the family sheet |
| `e2e/v24-motion.spec.ts` "the hero number counts up once" | The counting number is on Progress, not Home |

New tests:
- `src/lib/schoolDay.test.ts` (17 unit tests) covers:
  - the orb at the start, middle and end of the day and outside it;
  - every state, including weekends, holidays and term breaks;
  - the pill words and times;
  - the bus words.
- `e2e/ck3-home.spec.ts` (12 tests, with the clock and the demo register set per test) covers:
  - each state;
  - child switching;
  - the dock and every moved item;
  - the headline and pill against the arc at 320, 390 and 430 px;
  - 44 pt targets;
  - Reduce Motion;
  - a primary parent.
- `e2e/ck3-shared.ts` holds the helpers. They put every register they change back afterwards, and they clear the demo parents' request-limit counters before each test, as `signin.spec.ts` already does.

## Pictures

`design/ck3/` holds the preview and app pictures in Day and Night at 390 × 844 (@2x):
- Present at 10:15 AM, Late, Absent, Before arrival, Checked out and No school today;
- the family sheet;
- a primary parent's Home;
- side-by-side comparisons with the reference.

## Not done, or for the owner

- Night bus strip: its secondary words use a new token (#B8C2CC, 6.8:1 on the Night sage strip) after the screen audit found #8B949E at 4.1:1.
- There is no gate check-in time anywhere. The pill shows the register time (decision 170).
- The demo has no afternoon bus routes, and the preview's buses have no times (decision 179).
- The preview's primary school and the other schools apart from the one with a timetable have no bell times, so their arc shows "Times not set yet" (decision 180).
- The Settings switch for the bus row is Checkpoint 4.
