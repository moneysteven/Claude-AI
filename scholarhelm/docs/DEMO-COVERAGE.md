# What the preview does, function by function

Friday 25 December 2026, updated Saturday 26 December 2026 (V22: "Build missing pieces"; see `CHANGES-2026-12-26.md`). The owner's words: "I need everything to function as if the app is live ... use the file that I send for everything that an app will need, every function". This list covers the owner's spec files (master prompt v10, school types v5, gate security v7, gate device privacy v8, liquid glass v6, Apple finish v4, launch ready), `SPEC.md`, `OWNER-DECISIONS.md` and the real app (`app/src`, read-only audit of 25 December 2026).

**The preview** is `docs/design/ScholarHelm-JA-demo.html`, built by `scripts/build-polished-demo.py`.

**How each function was tested:**
- **Sweep:** the account sweep (`sweep21.mjs`, and `sweep22.mjs` from 26 December, the same checks with Constant Spring Primary & Junior High as the primary school). It signs in to every test account, Day and Night, at 390 px, taps every tab, button and row (6 per tab), and taps the buttons inside each sheet. It checks for console errors, sideways scrolling, any "Demo High", "Demo Westmoreland" or "Demo Primary" text, and that Home shows the school that was picked.
- **Journey:** a scripted end-to-end test of that function (the scripts are named below; `tv22.mjs` covers everything added on 26 December).
- **Look:** checked by screenshot only.

Status words:
- **Done**: works end to end in the preview.
- **Partly**: works, with a gap noted.
- **Not done**: not in the preview yet, with the reason.

## 1. The owner's words of 25 December 2026

| Function | Status | Where in the preview | How tested |
|---|---|---|---|
| No "Demo ..." school anywhere | Done | All screens. The three internal school records take the name, short name, crest initials, parish, town, address and level of the real school picked | Sweep: no Demo school text on any screen, both schemes |
| Pick the school first: parish, then Primary or High, then the school from the list of Jamaican schools | Done | First screen ("Find your school"). The test accounts sheet asks for a school too if none is picked | Journey `t1.mjs`, `tlist.mjs` |
| Every role uses the picked school | Done | Top bar name and crest, Home, Settings "School" card, sign-in screens, emails (`office@<school>.edu.jm`), receipts, calendar file name | Sweep checks the picked school on Home for every account |
| Primary school gives the primary experience | Done | Picking a primary school shows Parent, Teacher and School Admin only, with grades 1 to 6 and the admin's class names | Sweep with "Constant Spring Primary & Junior High" (St. Andrew) |
| Change school in Settings changes everything | Done | Settings › School › Change. If the level changes, you are signed out, as the roles differ | Look and journey |
| Parent with two children at two schools | Done | The second child keeps their own school. Settings shows "<Child>'s school" with Change | Look |
| Bus routes in the school's parish, on real roads, into the school | Done | Bus tab: 2 routes for the main school and 1 for the second school. They follow the bundled OpenStreetMap roads inside the parish boundary to the school's map position. The stops are named after nearby real roads and towns. The routes are the same every time for the same school | Journey `tzone.mjs`: Manning's High (Westmoreland) "Route 1 – Ferris Cross" and Cornwall College (St. James) "Route 1 – Montego Bay" |
| Only buses in that parish | Done | Cross-parish routes are removed for the picked school | Journey |
| Moving bus, My zone (100 m to 2 km) and "Bus has entered your zone" | Done | Bus tab. The sheet now rests above the tab bar, so Show more and Set My Zone can be tapped | Journey `tzone.mjs`: the alert came after 21 s (Manning's, parent) and 26 s (Cornwall, student). `tbus.mjs` checks the sheet's position at 320, 390 and 430 px |
| "Demo data – not real" pill and the simulated-bus footnote stay; nothing else says "demo" | Done | A word pass at build time ("Testing:", "test account", "this preview"). Stylesheets and data are left alone | `scan.mjs` |

## 2. Sign-in and security (real app, audit items 1 to 7)

| Function | Status | Where | How tested |
|---|---|---|---|
| Email + password for parents and staff; school code + student number + password for students | Done | Sign-in step after "Who are you?". Password rules: 15 or more characters, letters and a number, not common, not your name or the school's. Every test account's password is ScholarHelm-2027-JA | Journey `tauth.mjs` (wrong password, then right) |
| Show/Hide, Caps Lock warning, "Shared computer, don't save" | Done | Sign-in form. Shared computer keeps the session for this tab only | `tauth.mjs` |
| Apple, Google and text-message sign-in hidden (off in the real app) | Done | Not shown | Sweep |
| Robot check (Turnstile) | Partly (needs the owner's key) | The real app has the code in the sign-in screens and the sign-in function, switched on only when `VITE_TURNSTILE_SITE_KEY` is set (open question 35, decision 122). With no key it is off. The preview does not pretend to show it | Real app: `sign-in` function tests |
| Forgot password → "Check your email" → link (once, 15 minutes) → new password; "Link not valid" | Done | "Forgot your password?" Links arrive in a **Test Inbox** sheet on the sign-in screen | `tauth.mjs`: reset, then sign in with the new password |
| Growing waits, then a 15-minute lock after 5 wrong passwords | Done | Sign-in | `tauth.mjs`: tries 3 and 4 wait; try 5 locks |
| Set up your account with a 10-character set-up code (once, 7 days), choose password, "All set" | Done | "Set up your account" on the sign-in step. A code for Ms. Grant is in the Test Inbox | `tauth.mjs` |
| Authenticator: QR code, set-up key, 6-digit code (real TOTP), required for staff | Done | First staff sign-in. "Show the current code" lets you test without a phone | `tauth.mjs` |
| 10 backup codes: copy, save as a file, "I have saved them", "Use a backup code instead", make new, remove (not for staff) | Done | Sign-in and Settings › Security | `tauth.mjs` signs in with a backup code |
| Change your password; Change your email (link sent) | Done | Settings › Security | Look |
| Stay signed in until you sign out; Sign out of all devices (including this one) | Done | Settings › Security. The old 15/60-minute automatic sign-out is removed (owner, 15 December) | Sweep; code check |
| Face ID lock screen when the app opens | Done | When Face ID is turned on: "ScholarHelm is locked", Open with Face ID, Use Passcode, Sign in with password | Look |
| "Confirm it's you" before private records and downloads | Done | Authenticator code or password (Face ID first if on). Used for counsellor notes, counselling records and the report PDF | `tmore.mjs`, look |
| Privacy notice for every role, per-child consent, Withdraw, ask to see, correct or delete, with status | Partly | Settings › Privacy, and a "Before you start" card on Home until read. The real app blocks the app until it is read; the preview shows a card instead, so testers are not stopped on every account | Look |
| PIN wording, "Backup password", 10-character minimum | Done | Removed or reworded | Sweep, scan |

## 3. Parent (secondary)

| Function | Status | Where | How tested |
|---|---|---|---|
| Home: greeting, children today, Needs you, Coming up, All tools | Done (earlier rounds) | Home | Sweep |
| Absence note: first and last day, reason, details; the teacher approves; photo off until the school turns it on | Done | Home › Send an absence note | `tmore.mjs`: parent sends, teacher approves, parent sees "Approved: excused" |
| Book a meeting; **Cancel**; times teachers opened | Done | Home › Book a meeting | `tmore.mjs` |
| Weekly summary: Previous/Next week, Needs you | Done | Home (Fridays) › Weekly summary | Look |
| From the school: **Mark all read** | Done | Home | `tmore.mjs` |
| Notes from the school (incident summaries the school shared) | Done | Home › Notes from the school (once there is one) | Look |
| Term report: principal's comment, **Print**, **Download PDF** after "Confirm it's you" (each download recorded) | Done | School › Documents › report | Look. It shows a print-style page, not a file |
| Fees, receipts | Done | Home › Fees and balance | Sweep |
| Calendar weeks start Monday | Done | Calendar | Look |
| Bus | Done | Bus tab (section 1) | Journey |
| Messages: kept-on-record note, Report a message, closed outside the school's hours | Done | Messages | Look |
| Messages: subject line, "About which child?" | Done (26 Dec) | Messages tab › New Message: About which child?, To (form teacher, subject teachers, office), Subject, Message. Conversations list each subject and child; the teacher replies | `tv22.mjs`: sent, reply arrives, round back button shows |
| Permission slips with signature | Done (V15) | Home › Things to do | Sweep |
| Tabs as in the real app (Today · Attendance · Bus · Messages · More) | Done (26 Dec) | The old Grades, School and Calendar screens open from More | Sweep; `dump.mjs` |
| Attendance tab: each child's last four weeks and the absence note | Done (26 Dec) | Attendance tab | `tv22.mjs` (screenshot); sweep |
| A report is only shown once the teacher releases it | Done (26 Dec) | School › Documents | Code check; the test family's reports start released (decision 120) |

## 4. Student

| Function | Status | Where | How tested |
|---|---|---|---|
| Sign in with school code + student number + password | Done | Sign-in | `tauth.mjs` |
| Home, timetable, homework, grades, SBA, study, merits | Done (earlier rounds) | Tabs | Sweep |
| Bus with zone alert | Done | Bus tab | `tzone.mjs` (Cornwall College) |
| Tabs as in the real app (Today · Timetable · Homework · Notices · Me) | Done, with Bus (26 Dec) | Today · Timetable · Homework · Bus · Me. Bus takes the Notices place for high-school students; Notices is in Me (decision 117) | Sweep |

## 5. Teacher

| Function | Status | Where | How tested |
|---|---|---|---|
| Register with Present / Late / Absent | Done | Register tab | Sweep |
| Excused in the register | Partly | Approving an absence note turns today's "absent" into "excused". There is no Excused button in the register itself | `tmore.mjs` |
| Absence notes: Approve / Do Not Approve, open photo | Done | Tools › Absence notes | `tmore.mjs` |
| Merit points: give, **Take Back** | Done | Tools › Merit points | `tmore.mjs` |
| What to study: send, **Delete (with Undo)** | Done | Tools › What to study | `tmore.mjs` |
| Open meeting times (day, first time, how many, length, place); Remove | Done | Tools › Parent meetings | `tmore.mjs` |
| Welfare: report an incident (the school's types, facts, what you did); incidents you reported; counsellor notes behind "Confirm it's you" for teachers with the counsellor duty | Done | Home › Welfare | Look |
| Fees for teachers with the fees-clerk duty | Done | Admin gives the duty in People; the Fees screen then has the admin tools | Look |
| SBA: New SBA, Add a stage (up to 8) | Done (26 Dec) | More › SBAs › New SBA (own stages and dates); Add a Stage inside each SBA | `tv22.mjs`: new SBA with 5 stages, then a 6th added. Real app: `e2e/v22.spec.ts` and `step4.spec.ts` |
| Permission slips sent by teachers, with one reminder | Done (26 Dec) | More › Permission slips: send to a class; yes, no, still waiting, names; Send One Reminder (once) | `tv22.mjs`. Real app: `step4b.spec.ts` |
| Term report draft → release per pupil | Done (26 Dec) | More › Term reports: Released, Draft or Not started for each pupil; comment, Save Draft, Release to the Family; the whole class still possible | `tv22.mjs`. Real app: `e2e/v22.spec.ts` |
| Notices "Opened by" count | Done (26 Dec) | Messages › Class Updates: "Opened by N of M people" on each update (simulated for other families, decision 121) | `tv22.mjs`. Real app: `learning.spec.ts` |
| Messages: subject and "About which pupil?" | Done (26 Dec) | Messages tab: "About a pupil" list and New Message | `tv22.mjs` |
| Tabs as in the real app (Today · Register · Classes · Messages · More) | Done (26 Dec) | Students, Timetable and the SBA tracker open from More and Today | Sweep |

## 6. School admin

| Function | Status | Where | How tested |
|---|---|---|---|
| Alerts: Bus SOS (Seen, I'm Dealing With It, Mark Resolved with a note); Reported messages (Hide / Keep); Data requests (status, refusal warning); Incidents to review (status, action, summary shared with parents); recent broadcasts | Done | Overview › Alerts | `tadmin.mjs` |
| Emergency broadcast: ready-made messages, type, title, message (1000 characters), who gets it, "Send this now?", status page with Sent to / Seen / Not yet seen (every 15 s), Copy for WhatsApp; recipients see an urgent card with Got It | Done | Overview › Emergency broadcast | `tadmin.mjs` (sent; parent sees it; Got It) |
| School settings: grading scale (checked), incident types, absence-note photos, messaging hours, class names, school crest | Done | Overview › School settings | `tadmin.mjs` (every part) |
| People: invite a parent → set-up code card (Print Slip, Copy for WhatsApp, Send by Email to the Test Inbox); the invited parent sets up and signs in | Done | Overview › People and accounts | `tadmin.mjs`: invite, set up, sign in, sees the child |
| Import from a spreadsheet (paste rows, check, refused rows, make accounts and codes) | Partly | Same screen. Paste only; no file upload | `tadmin.mjs` |
| New set-up code for staff; Locked accounts with Remove the Lock; Sign out of all devices; extra duties (fees clerk, counsellor) | Done | Same screen | `tadmin.mjs` |
| Fees: add a fee (everyone / grade / class), students owing with search, void a receipt with a reason | Done | Overview › Fees | `tadmin.mjs` |
| Notices "Opened by N of M families" | Done (26 Dec) | More › Notices › Documents | `tv22.mjs` |
| Tabs as in the real app (Today · Attendance · People · Alerts · More) | Done (26 Dec) | Attendance (report and absence notes), People, Alerts; Notices, Fees and Settings in More | Sweep |

## 7. Primary roles

| Function | Status | Where | How tested |
|---|---|---|---|
| Parent Home, Progress, Messages, School; teacher class, register, marks, send progress; admin overview, classes, class names | Done (earlier rounds) | Primary tabs | Sweep (primary parent, teacher, admin; Day and Night) |
| Primary parent Attendance (absence note), More with Security, Devices, Privacy | Done (26 Dec) | Attendance tab: term attendance and the absence note; the class teacher approves in the Register; More has Settings | `tv22.mjs`: sent, approved by the class teacher, parent sees "Approved: excused". Real app: `e2e/v22.spec.ts` |
| Primary admin People and Alerts | Done (26 Dec) | People tab: invite a parent (set-up code), search staff, parents, children. Alerts tab: reported messages, data requests, absence notes; no Bus SOS | `tv22.mjs`. Real app: `e2e/v22.spec.ts` (no Bus SOS at primary, decision 118) |
| Tabs as in the real app | Done (26 Dec) | Parent: Today, Progress, Attendance, Messages, More. Teacher: Today, Register, Progress, Messages, More. Admin: Today, Overview, People, Alerts, More | Sweep |
| Bus for primary schools | Not built, on purpose | Primary schools have no bus, in the real app and the preview | – |

## 8. Settings (all roles)

| Function | Status | Where | How tested |
|---|---|---|---|
| Notifications: alerts on the lock screen switch, recent alerts | Done | Settings › Notifications | `tmore.mjs` |
| Switch role | Done | Settings › Switch role (Current is marked; you sign in to the other role) | `tmore.mjs` |
| About: version, made by, business, map credit | Done | Settings › About | `tmore.mjs` |
| Display: Reduce motion, larger text, high contrast, data saver | Done (earlier rounds) | Settings | Sweep |
| Ideas not in the app yet | Done (26 Dec) | Settings › "Ideas not in the app yet" (caption "In this preview only") | `tv22.mjs` |
| Wording "Data saver" | Done | Settings › Display ("Low-data mode" is now "Data saver"). The text size keeps its 3 steps rather than one "Larger text" switch | Look |

## 9. Design rules from the spec files (liquid glass, Apple finish, launch ready)

These were built in earlier rounds (V13 to V20) and are kept unchanged in this round. That covers the colours, logo, V19 light, V20 zoom and back, the glass tab bar, the 44-point tap areas, the empty states and British spelling. The sweep checks for no sideways scrolling and no console errors on every screen it opens.

## In the preview only, not in the app

These stay in the preview's code. They are tools the real app does not have, so the owner should not expect them at launch:
- the live moving bus, My zone and its alert (decision 108: the real Bus tab is map only until buses have GPS);
- Billing and the subscription;
- Transport;
- staff access levels;
- the Assistant;
- Gate security;
- Brain Break games;
- the board pack;
- surveys;
- lost and found;
- the seating plan;
- the staff room.

Since 26 December they are off the main tabs and Home, and open only from Settings › "Ideas not in the app yet" (decision 119). Their code is kept.

## Not in the real app yet

Everything built in the preview copies a screen the real app already has. The one exception is the live moving bus with My zone and its alert, which waits for GPS trackers on the buses (decision 48).

On 26 December the real app gained one change (primary Alerts leaves out Bus SOS, decision 118) and new end-to-end tests (`e2e/v22.spec.ts`). Everything else on the list was already in the real app.

## The real app and the picked school

The real app needs no change for the owner's words:
- It uses the signed-in person's own school from the database.
- No screen outside the test data names a "Demo ..." school.
- The Bus map (`FamilyBus.tsx`, `SchoolMap.tsx`) opens on the person's school.
- Live bus tracking stays off, as decided.
