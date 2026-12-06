# 3. Every feature

For each feature: what it does, who uses it, and **how real it is**. The levels are:

- **Works (local)**: it works in the browser, but only for the person using it, and is lost on reload.
- **Simulated**: it shows what would happen, but the real-world action (a text message, a payment, an email, GPS) does not happen.
- **AI**: it uses the claude.ai `sample` capability; outside claude.ai, or if the viewer declines, it falls back to built-in text.
- **Static**: fixed sample content.

## 3.1 Attendance

| Feature | Who | Level | Notes |
|---|---|---|---|
| Morning register (present / late / absent; everyone starts present) | Teacher | Works (local) | `views.office`, Save Register & Text Parents. Timer shows seconds taken. Undo restores the previous marks. |
| Lesson register (one period) | Teacher | Works (local) | "Taking the register for" picks a lesson; parents told which class was missed. |
| Texts to parents of absent or late students | Teacher | Simulated | `send()` adds to an in-memory message list and the parent's notifications; no SMS or WhatsApp is sent. |
| Attendance report (patterns by weekday and class, students to watch) | Admin | Static history + today's register | History is generated from a seeded random function (`attHistory`), not stored data. |
| PATH 85% alert | Admin, Dean, Counsellor | Works (local) | Students below 85% red, 85 to 88% amber; "Text parent" simulated. The 85% figure is hard-coded. |
| Lunch collected (PATH) | Teacher | Works (local) | Simulated kitchen system. |
| Absence notes by photo | Parent → Teacher | Works (local) | Photo is shrunk to 480 px and kept in memory as a data URL. |
| Staff attendance and leave | Teacher → Admin | Works (local) | Two staff are seeded as away. |
| Gate lateness | Dean | Static | Late counts come from a seeded random function. |

## 3.2 Grades, reports and exams

| Feature | Who | Level |
|---|---|---|
| Gradebook (term marks, assessments, import, publish) | Teacher | Works (local); marks seeded by a random function (`marksOf`) |
| Student and parent grade views | Student, Parent | Works (local) |
| Report comments (from grades, attendance and behaviour) | Teacher | Built-in sentence templates (not AI), editable, approve / approve all |
| Report cards (compile and issue) | Teacher, Admin | Works (local); no PDF output |
| Performance tracker, Class analytics, CSEC readiness, Exam management, Curriculum tracker | Teacher, Admin | Works (local) on seeded data |
| SBA tracker | Teacher, Student, Parent | Works (local) |
| "Ask in plain words" chart (e.g. Grade 8 maths) | Admin, Teacher | Works (local); Demo High only has marks for a few classes, so it says so and shows all classes |
| Board meeting pack | Admin | Works (local); download as HTML through the downloads capability |
| Monthly report, Ministry reports, School Improvement Plan, Parish comparison | Admin | Works (local) on seeded data; the parish comparison figures are invented and labelled as such |

## 3.3 Timetable and calendar

| Feature | Who | Level |
|---|---|---|
| Daily and weekly timetable with rooms and a "Now" marker (Jamaica time) | Student, Teacher | Works (local); timetable generated from a seeded function (`daySlots`) |
| Timetable changes issued by the office; teachers can only request | Admin, Teacher | Works (local) |
| School calendar (exams, PTA, sports day, holidays, deadlines, homework) | All | Seeded events; admins add more (local) |
| Add school dates to my calendar (.ics) | Parent, Student | Works: produces a real .ics file through the downloads capability (or copies it) |

## 3.4 Homework and learning

| Feature | Who | Level |
|---|---|---|
| Homework posts, hand-in with photo/PDF upload, extend, remind | Teacher, Student, Parent | Works (local); uploads are checked for blur, darkness and size in the browser |
| Homework tracker (overdue / this week / handed in) | Student, Parent | Works (local) |
| Study Assistant | Student | AI; built-in practice questions when AI is not available |
| Past papers library | Student | Static list (no real papers are included) |
| Career guidance | Student | Static content |
| Brain Break games (Word Match, Sliding Puzzle, Quick Maths, Word Scramble) | Student | Works offline; best scores in `localStorage["sc-games:<studentId>"]`, streak in `sc-streak` |
| S Automation (mark photographed work, lesson plans, question papers, letters, summaries; voice input) | Teacher, Dean, Counsellor, Admin | AI with a two-pass check and "⚠ Check this one" flags; without AI it falls back to simple local answers |
| Lesson plans, question papers | Teacher | AI or templates |
| IEPs | Teacher, Admin, Parent (sign) | Works (local) |
| Professional development | Teacher | Static workshop list; registration local |

## 3.5 Messages, notices and communication

| Feature | Who | Level |
|---|---|---|
| Message parents (all, class or bus route; ready-made texts) | Teacher, Admin | Simulated SMS / WhatsApp |
| Parent and student messages to the school | Parent, Student | Works (local); canned replies are simulated |
| Important teacher reports to one parent | Teacher → Parent | Works (local) |
| Announcements, calendar events, documents (slips with fees, forms) | Admin | Works (local) |
| Staff notices with read receipts | Admin → Staff | Works (local); other staff "read" it on a timer to show receipts |
| Staff room | Staff | Works (local) |
| Weekly summary per child, Listen, Translate | Parent | Works (local); Listen uses the phone's speech synthesis; Translate is AI |
| Notifications list with unread badge | Parent, Student | Works (local) |
| Help chat (AI only; escalation to info@stevenscalesolutions.com) | All | AI; local guide fallback; escalation **saves** the question on the phone and offers a mailto link. No email is sent automatically. |
| Feedback form | All | Saved in `localStorage["sc-feedback"]` only |
| Surveys and polls | Admin creates; Parents, Staff, Students answer | Works (local); seeded vote counts |

## 3.6 School bus

| Feature | Who | Level |
|---|---|---|
| Live map of Jamaica with real roads (OpenStreetMap and Natural Earth data embedded in the page) | Parent, Student, Driver, Admin | Works; the bus moves along a pre-computed road route (`ROAD_ROUTES`) in a simulation, not from real GPS |
| Alert zone around the stop (200 m to 5 km) | Parent | Works (local) |
| Bus approaching / boarded / arrived / delay alerts | Parent, Student | Simulated |
| Driver run: start, Boarded / Not Here, delay, hand over, SOS, end | Driver | Works (local) on the simulation; the phone's real location is requested but blocked inside claude.ai |
| Driver registration with licence and Transport Authority licence expiry | Admin | Works (local) |
| Relief drivers, handovers, incidents | Admin, Driver | Works (local) |
| Bus routes for 66 real Jamaican schools plus Demo High and the demo "WML" schools (invented families attached) | All | Seeded |

## 3.7 Fees and payments

| Feature | Who | Level |
|---|---|---|
| Auxiliary fee (J$6,000) status per student | Admin, Parent | Works (local), seeded |
| Pay by card through Fygaro or WiPay | Parent | **Simulated**: no card details are collected and no payment is made |
| Automatic weekly reminders to unpaid families | Admin | Simulated |
| School subscription (J$50,000 setup; J$20,000/month, September to June, or per term; July and August free) | Admin | Simulated payments and receipts; "Simulate a Missed Payment" pauses everyone's access except admins |

## 3.8 Safety, discipline and welfare

| Feature | Who | Level |
|---|---|---|
| Incidents, points (10/20/30 thresholds), suspensions with letters, behaviour contracts, lateness, hotspots | Dean, Admin | Works (local) |
| Referrals, at-risk list, private case notes (PIN every time), sessions, anonymous wellbeing check-in | Counsellor, Admin (limited) | Works (local) |
| Child protection checklist with CPFSA contacts editable by the principal | Counsellor, Admin | Works (local) |
| Early pickup (approved adults only; code + photo ID at the gate; new adults approved by the office) | Parent, Gate Security, Admin | Works (local); codes simulated |
| Visitor log at the gate (ID type, name, TRN or ID number, photo and expiry checks, reason, visiting, plate, notes, sign out, refuse entry, export) | Gate Security; Admin read-only | Works (local) |
| Lost and found with photos, claim | Staff post; Parents, Students claim | Works (local) |

## 3.9 Security and privacy features

All are client-side demonstrations (see `01-roles-and-sign-in.md` section 1.11 and the audit): Face ID / fingerprint, two-step codes for senior staff, lockout, PIN reset, backup password with strength meter and leaked-password list, automatic sign-out, devices list, new-device alert, PIN re-check before counselling notes and child protection, blur in the app switcher on sensitive screens, staff access switches and levels, temporary substitute access, 30-day recycle bin, activity log with export and unusual-activity alert, watermark line on CSV exports, consent recording, data copy download (JSON), correction requests, record-keeping setting, data protection officer contact, breach steps text, offline copy wiped on sign-out.

## 3.10 Ease of use

Text size, simple mode, high contrast, dark mode, accent colours, reduce motion, bold text, read aloud, low-data mode, plain-words search, Today strip with colours, big shortcut tiles, Undo, ? help, 4-step first-use tour, quiet hours and reminder switches.

## 3.11 Offline

- "Try it with no signal" (Settings → Data) simulates being offline. Real offline events (`online` / `offline`) are also handled.
- While offline: outgoing parent messages are queued (`S.outbox`), every activity record is queued (`S.pendingSync`), a pill at the bottom counts "changes waiting to sync", and the sync bar says so.
- When back online: messages are sent (simulated), records are saved to the cloud database (if the viewer is allowed), and a green "Synced" bar shows.
- A snapshot of today's timetable, notices and bus details is saved in `localStorage["sc-offline"]` for parents and students, and wiped on sign-out.
- **Not offline-capable in reality**: the page is a single file served by claude.ai; there is no service worker, so it will not open without a connection unless it is already open.

## 3.12 Maps and school data

- `SCHOOL_DIRECTORY` (embedded JSON, from OpenStreetMap contributors, ODbL) and `CONFIRMED` (coordinates of real Jamaican schools supplied parish by parish) place every school on the map.
- Students and parents can choose their parish and school; the parish can come from the phone's location (blocked inside claude.ai; a parish picker is shown instead).
- Parish outlines and coastline: geoBoundaries (CC BY 4.0). Roads: OpenStreetMap (ODbL). Highways: Natural Earth.
