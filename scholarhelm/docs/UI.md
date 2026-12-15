# ScholarHelm JA: every screen, per role

Written 15 December 2026 from `app/src/App.tsx`, `app/src/lib/nav.ts` and `app/src/screens/`. The design rules are the V12 makeover (`docs/design/V12-MAKEOVER.md`) and the design guide (`docs/stage-2/DESIGN-GUIDE.md`).

## How to read this

- **Status:** **Works** = real screen, real server calls, demo data. **Demo-only** = the button or screen exists but the service behind it is switched off or not set up (SMS, Apple or Google sign-in, online payment, lock-screen alerts). **Planned** = not built.
- **Phone (390 px):** bottom glass tab bar (at most 5 tabs), one column, 16 px gutters (V12 asks for 20 px).
- **Computer (1440 px):** from 1024 px the tab bar is replaced by a left side menu 256 px wide; content sits in a centred column of at most 1152 px (`app/src/shell/AppShell.tsx:118-147`). The school name and role show in the top bar from 640 px.
- **Checked automatically:** only at phone size (`app/playwright.config.ts` has one project, Pixel 7, 412 px). Nothing checks 390 px exactly, 1440 px, or Night mode. So every "1440 px" note below is from reading the layout code, not from a test.

## Before sign-in (everyone)

| Screen | Address | What is on it | Status |
|---|---|---|---|
| Who are you? | `/sign-in` (first visit) | Four roles: Parent, Student, Teacher, School admin. Remembered on the phone. | Works |
| Sign in | `/sign-in` | Logo, "Signing in as ...", Continue with Apple, Google, Email (email and password, or school code, student number and password for students), Face ID or fingerprint (passkey) when the phone supports it, phone number plus "Text me a code", "Shared computer, don't save", DEMO fill-in buttons while live mode is off. | Email, student and passkey: Works. Apple and Google: Demo-only (explains not set up). Text me a code: Demo-only (SMS off). |
| Forgot password | `/forgot-password` | Email, "Send reset link". Same answer whether or not the email exists. | Works (needs an email service on the hosted project) |
| New password | `/reset-password` | New password with strength meter. | Works |
| Authenticator code | inside Gate | Set up (QR code) or enter the 6-digit code. Required for admins, teachers and any staff power. | Works |
| Privacy notice | inside Gate | Must be read on first use and after each new version. | Works |
| Choose role | inside Gate | For people with more than one membership. | Works |
| Short guide | inside Gate | 3 to 5 steps per role, once per role. | Works |
| Not configured | any | Shown if the app was built without the Supabase address. | Works |

## Parent (secondary school)

Tabs: Today, Attendance, Bus, Messages, More.

| Screen | Address | What is on it | Status |
|---|---|---|---|
| Today | `/today` | Greeting, "Today" group (each child's register, things to decide), "Your children" (attendance this term), school alerts. | Works |
| Attendance | `/attendance` | Each child's attendance, days missed, send an absence note. Photo of the note is built but switched off for every school. | Works; photo Demo-only (off by owner decision) |
| Bus | `/bus` | Map of Jamaica centred on the child's school, school pins, one line: live tracking comes with GPS trackers. | Works (map only, by decision). Live bus: Planned |
| Messages | `/messages`, `/messages/new`, `/messages/:id` | One parent, one staff member, one child. Only in school messaging hours. Report a message. | Works |
| More | `/more` | Academics rows (SBA progress, What to study, Merit points), Alerts, Notices, Marks, Fees, Notes from the school, Privacy, Password and sign-in code, Where you're signed in, Display, Help, About, Sign out. | Works |
| SBA progress | `/sba` | Per child, per SBA: "Stage 2 of 4: ..., due ..." and a step bar. | Works |
| What to study | `/study` | Topics before a test, "Kemar has revised 2 of 5 topics". | Works |
| Merit points | `/merits` | This term's total and list. | Works |
| Marks | `/marks` | Released marks by subject, letter grade from the school's scale. | Works |
| Fees | `/fees`, `/fees/:studentId` | Charges, payments, balance in J$. Paying online: Demo-only (off). | Works (view) |
| Notes from the school | `/welfare` | Only the summary the school chose to share about an incident. | Works |
| Notices | `/notices` | School and class notices; a read receipt is saved. | Works |
| Alerts | `/notifications` | All in-app alerts. | Works |
| Privacy | `/privacy` | Notice, consent per child, ask to see, correct or delete data. | Works |
| Settings | `/settings`, `/settings/security`, `/settings/devices` | Large text, high contrast, lite mode; password, passkeys, authenticator, remembered phones; signed-in devices with sign-out. | Works |
| Help, About | `/help`, `/about` | Guide again, questions, contact. | Works |
| Lock-screen alerts | (Settings) | Built, switched off until VAPID keys are set. | Demo-only |

**Primary school parent:** tabs Today, Progress, Attendance, Messages, More. **Progress** (`/progress`) shows each child's progress reports and teacher comments. Works.

## Student

Tabs: Today, Timetable, Homework, Notices, Me.

| Screen | Address | What is on it | Status |
|---|---|---|---|
| Today | `/today` | Greeting, what needs doing, today's lessons as an agenda ("Now" on the current one), homework due, new notices. | Works |
| Timetable | `/timetable` | Mon to Fri day strip, that day's lessons as rows, neutral week grid. | Works |
| Homework | `/homework` | What is due, tick done. | Works |
| Notices | `/notices` | Notices for students and their class. | Works |
| Me | `/me` | Academics (SBA progress, What to study with ticks, Merit points), Marks, School bus (map), account rows. | Works |

Students cannot message anyone (by design).

## Teacher

Tabs: Today, Register, Classes, Messages, More. Primary schools: Today, Register, Progress, Messages, More.

| Screen | Address | What is on it | Status |
|---|---|---|---|
| Today | `/today` | Form class register first, things waiting, today's lessons. | Works |
| Register | `/register`, `/register/:classId` | Everyone starts present; tap absent or late; save. Conflicts shown, never overwritten. | Works |
| Classes | `/classes`, `/classes/:csId`, `/classes/:csId/:assessmentId` | My subjects, assessments, enter marks, release marks, set homework. | Works |
| Messages | `/messages` | Conversations with parents of pupils taught. | Works |
| SBAs | `/sba`, `/sba/:id` | New SBA with up to 8 stages; grid to tick each stage per student. No delete yet. | Works |
| What to study | `/study` | Post 1 to 12 topics; see how many revised all. No delete yet. | Works |
| Merit points | `/merits` | Give 1 to 3 points with a reason. No undo yet. | Works |
| Early warning | `/early-warning` | Form class (or classes taught): attendance under 90% or marks down 5 points or more in 2 or more subjects, with reasons in words. Deans and guidance see the whole school. | Works |
| Welfare | `/welfare` | Report an incident; counsellors keep encrypted notes (each opening logged). | Works |
| Timetable, Notices, Fees (fees clerk only), Progress (primary) | various | As above. | Works |

## School admin

Tabs: Today, Attendance, People, Alerts, More. Primary schools: Today, Overview, People, Alerts, More.

| Screen | Address | What is on it | Status |
|---|---|---|---|
| Today | `/today` | Greeting, one hero number (who is here today), attendance, what is waiting, broadcasts, emergency broadcast row. | Works |
| Attendance | `/attendance` | Absence notes to review, open any class register. | Works |
| People | `/people` | Students, staff, parents: read only, search. | Works (read only). Adding people, CSV import: Planned |
| Alerts | `/alerts` | Bus SOS, reported messages, data requests, incidents, recent broadcasts. | Works |
| Emergency broadcast | `/alerts/broadcast`, `/alerts/broadcast/:id` | Pick a template or write one, choose who, confirm, watch "seen" count. In-app only; SMS Demo-only. | Works |
| Merit points | `/merits` | Totals by class this term. | Works |
| Early warning | `/early-warning` | Whole school. | Works |
| Fees | `/fees` | Who owes what, record a payment taken at the office, void with a reason, create fee items. | Works (office). Online payment: Demo-only (off) |
| School settings | `/school-settings` | Class names, grading scale, incident types, absence-note photo switch. | Works. School name, logo and accent colour: Planned |
| Overview (primary) | `/overview` | Every class, teacher, numbers, attendance, children needing attention. | Works |
| Register, Notices, Messages | various | As teacher, whole school. | Works |
| Invite a parent, unlink a guardian, school pin, routes | RPCs exist | No screen yet in the real app for most set-up tasks. | Planned (server ready) |

## Hidden roles (kept underneath)

| Role | Screens | Status |
|---|---|---|
| Bus driver | `/today` (route, big buttons, SOS), `/roster`, `/roster/:tripId` | Built and tested; hidden from the sign-in picker until GPS trackers. |
| Ministry viewer | `/today`, `/ministry/attendance`, `/ministry/schools` | Built and tested (aggregates only, groups under 10 hidden); hidden. |
| Gate security | none | Not in the real app (demo file only). |

A person with a hidden role can still sign in by email, and their screens still open. Hiding is wording only.

## Design gaps against the modernise standard

Strict list. Evidence is file and line where possible. The full table with status is in `docs/GAP-ANALYSIS.md`.

1. **1440 px and 375 to 390 px are not checked.** Tests run at Pixel 7 size only. No test fails on sideways scroll, small buttons, small text or slow screens.
2. **Night mode is not checked.** Dark tokens exist (`app/src/styles.css:110`, `:424`) but axe runs only in Day mode, so dark contrast is unproven.
3. **A button under 44 px:** "Report" in a message is `min-h-8` (32 px) (`app/src/screens/messages/Messages.tsx:242`). Others found are 44 px or more; a full measured sweep is still needed.
4. **Side gutter is 16 px, V12 asks for 20 px** (`AppShell.tsx:147`, `px-4`).
5. **No school identity:** the header always shows the ScholarHelm mark (`app/src/design/BrandMark.tsx`). `schools.crest_path` exists but is never shown; there is no per-school accent colour. The school name is hidden under 640 px (`AppShell.tsx:98`, `hidden sm:block`), so phones never see it.
6. **No translate function.** All words are written directly in the screens. English only (`<html lang="en-JM">`). No right-to-left support. See GAP-ANALYSIS for what applies to Jamaica.
7. **Screen open times are not measured** for signed-in screens (Stage 6 measured the sign-in page only, `docs/stage-6/STAGE-6-NOTES.md`).
8. **Sign-in is the same on phone and computer.** No 6-digit PIN; passkeys exist; there is no "password on computers, PIN plus Face ID on phones" split.
9. **Orientation locked to portrait** in the manifest (`app/vite.config.ts:123`). Tablets and landscape phones cannot rotate the installed app.
10. **Leftover glass effects** (blur, refraction filters in `GlassTabBar.tsx`, `styles.css:180`) sit uneasily with the calm, flat V12 look, and cost battery on older Android phones. The coloured background blobs are already switched off (`styles.css:195`).
11. **Missing small actions owners will notice:** remove a merit point, a study list or an SBA stage given by mistake; add stages to an older SBA; admin set-up screens (invite parent, people import).
12. **Placeholder buttons that look real:** Apple, Google and "Text me a code" on the sign-in screen are always shown and only explain they are off. Fine for a demo, confusing for a pilot.
