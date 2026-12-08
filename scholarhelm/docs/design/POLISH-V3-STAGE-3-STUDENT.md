# Polish prompt v3, Stage 3: student screens

8 December 2026. One line BEFORE and one line AFTER for each student screen. The screenshots are side by side in `POLISH-V3-STAGE-3-STUDENT-compare.html`.

## Screen by screen

**Today (home)**

- BEFORE: A plain large title ("Good afternoon, Kemar") with the date. Then lessons, homework and notices as three cards. Homework said "due Wednesday 9 December 2026".
- AFTER:
  - The same compact greeting card as parent home: day, date and class, "Good afternoon, Kemar" and "5 things need your attention".
  - Then a "Today" list with status dots: homework due soon (orange, or green when none), new notices (blue) and the first lesson.
  - Then today's lessons, homework and notices.
  - Homework says "Due tomorrow" here, as it does on the Homework screen.
- The greeting card is now one shared part used by both parent and student home, not two copies.

**Sign-in**

- BEFORE and AFTER: "Sign In", the same as every role. The demo's "Hi there" was never in the app.
- Students pick "Student" under "Change role".

**Bus**

- Not shown to students, so there is no "Your Children's Bus" to fix.
- The server refuses a student any bus data. This was checked in the Stage 1 audit.

**Timetable**

- No change.
- The day picker and the lesson lines already wrap on a phone, and nothing is cut off. The clipped "Mrs. Clarke · Language Room · Period 6" line is in the demo only.

**Homework**

- No change beyond Stage 2. It already says "Due tomorrow" and "Due Thursday 10 December 2026".

**Marks**

- No change.
- There is no class position, no sparklines and no extra badge colours. Class position stays off until you decide: [Owner to fill in: show class position to parents and students, yes or no].

**Notices, Me, Alerts, Privacy, Settings, Password and sign-in code, Where you're signed in, Help, About**

- No change beyond what they inherit from the shared parts (Stage 2).

## Complete changed files

All are in the repository on `claude/kind-pasteur-r8y0c3`, commit "Stage 3 student: …":

- `app/src/screens/home/StudentHome.tsx` (rewritten)
- `app/src/screens/home/GreetingCard.tsx` (new, shared)
- `app/src/screens/home/FamilyHome.tsx` (now uses the shared greeting card)
- `app/src/lib/format.ts` (`dueLabel` moved here, so the home screen doesn't load the whole Homework screen)
- `app/src/screens/learning/Homework.tsx` (uses it from there)

## Test results (8 December 2026)

- Type check: passed.
- Unit tests: 63 passed.
- Browser tests for sign-in and every role's Today, accessibility, and homework and timetable: 20 passed.
