# 2. Screens, tabs, buttons and forms, by role

This is the readable guide. The exhaustive, machine-generated lists are:
- `APPENDIX-A-actions.md`: all 349 button and action types, with the exact line of code each one runs.
- `APPENDIX-B-forms.md`: all forms, with their submit handlers.
- `APPENDIX-C-screen-text.md`: every heading, button, tile, list row and field label in every screen function.

## 2.0 Parts every signed-in role shares

| Element | What it does |
|---|---|
| **Top bar** | School name on the left ("Demo High School" with the logo), the current tab title in the middle, a bell (parents and students: notifications, with an unread badge) and a round button with the person's initials (opens **Settings**). |
| **Bottom tab bar** | Up to five tabs per role (listed under each role). A glass "pill" slides to the selected tab. Hidden while typing. |
| **Banners** | iPhone-style notification banners at the top for confirmations, codes, alerts. They disappear after 4 to 6.5 seconds. |
| **Panels** | Every tool opens as a full-height sheet that slides up, with a grabber, a title and **Done**. Swipe down or Done closes it. |
| **Sheets** | Small pop-ups at the bottom (help, PIN check, forgot PIN, feedback and similar) with **Cancel**. |
| **Search bar** (all roles except driver and gate security) | Opens Search. Understands plain words: a name, a class like "10B", "late this week", "absent today", "incidents this week", "homework overdue", "PATH", "at risk", and feature names. Staff can ask "Which Grade 8 classes are struggling in maths?" and get a bar chart. Results are limited to the students that role may see. |
| **Today strip** (all roles except driver) | Plain-words summary lines, each green (fine), amber (watch) or red (act now), each tappable. Has a **Listen** button (always for parents; optional for others) and a **?** help button. Shows a "🎉" good-news line when there is one. |
| **Sync bar** | Amber "No signal…" bar while offline (students also get a **Play Brain Break 🧩** link); green "Back online… synced" bar for 90 seconds afterwards. |
| **Cards at the top after sign-in** | "Sign in with Face ID next time?" (Turn On / Not Now), "New sign-in on this iPhone. Was this you?" (Yes, It Was Me / No, Secure My Account), and on first use "New here? A 1-minute tour" (Show Me / No Thanks). |
| **? help buttons** | Next to known headings (Today, Quick actions, Shortcuts, Needs you, Recent incidents, Principal's tools, Teaching tools, Sign-in, Reminders, Easy to use). They open an explanation, steps, **Listen** and **Still stuck? Chat**. |
| **School life section** | A list of extra tools at the bottom of each home screen (contents differ by role, listed below). |
| **Undo toast** | After saving a register, logging an incident or removing staff: "…  ↶ Undo" for 8 seconds. |

### Settings (every role, from the initials button)

Groups, in order:
1. **Appearance**: Light / Dark / Automatic, and **Accent Colour** (Blue, Indigo, Purple, Pink, Orange, Jamaica, Teal, Graphite).
2. **Display & Motion**: Reduce Motion switch, Bold Text switch, **Match My Phone Again**.
3. **Notifications** (parents only): switches for Bus approaching, Got on or off the bus, Arrived at school, Bus delays, Attendance, Grades posted, Homework & class updates, Fee reminders, Meetings, School announcements, Calendar reminders; plus the guardians list with Add guardian / Verify / Revoke / Remove.
4. **Sign-in**: "Sign In with Face ID" switch (not students; students have it on their profile).
5. **Security & Privacy** row: opens the Security & Privacy tool.
6. **Easy to use**: Text size (Standard / Large / Larger), Simple mode, High contrast, Read aloud.
7. **Reminders** (signed in): Homework and SBA due dates, Exams and tests, Bus is near or late (parents and students), Daily summary with time (6:30 am, 3:30 pm, 6:30 pm, 8:00 pm), Quiet hours (9 pm to 6 am).
8. **Help**: Show the tour again, Get help (AI help chat), Suggest an improvement (feedback form).
9. **Your demo details** (if "Use my own details" was used): Remove My Details from This Phone.
10. **Data**: Try it with no signal (switch that simulates being offline), Low-data mode, Saved for offline use (parents and students).
11. **Sign Out**.
12. Footer: "ScholarHelm JA · Learn · Track · Achieve · Powered by Steven Scale Solutions & SynFurnTech".

---

## 2.1 Parent

**Tabs:** Home · Bus · Calendar · Grades · School. The Bus tab is hidden if none of the children uses a school bus. With no linked child, the only tab is **Children**.

### Home
- Hero card with the date, a greeting ("Good morning, Marcia") and how many things need attention, over a Jamaican landscape illustration that changes with the time of day.
- Search bar, **Today** strip (each child: at school, late, absent or register not taken; homework overdue or due soon; new updates).
- **Weekly summary** card and, when one is pending, **Early pickup today** card.
- **Needs you**: important teacher reports, new updates, documents to sign, homework due soon, and "Please read and agree to how the school uses your child's information" until consent is given.
- A card per child (attendance, bus status, next class).
- Tiles: Bus, Calendar, Grades, Homework, Documents, Messages, Children.
- Parent dashboard per child: grades, attendance, assignments, exams, missing-work alerts, report cards, auxiliary fee status with **Pay** (Fygaro or WiPay, simulated).
- **School life**: Early pickup, Book a meeting, Send an absence note, Add school dates to my calendar, Fees and balance, Surveys & polls, Lost and found.

### Bus
A live map of Jamaica drawn from the embedded road data, showing the bus, its route, the child's stop and an **alert zone** circle the parent can resize. Sections: Route & Passengers, On & Off (boarded / got off times), Alert Zone (slider from 200 m to 5 km, **Tap the Map** to move it, **Back to my stop**), Notifications (Text message, Alert on this phone, Sound & vibration), Messages. **Send a Test Alert**, **Start the Demo Bus** / **End the Demo Trip** (simulates a moving bus). On wide screens it shows a driver phone and a parent phone side by side (Parent's phone / Driver's phone switch).

### Calendar
Month calendar and agenda of exams, meetings, events, holidays, deadlines and homework due dates for the parent's children. A bell on each item sets a reminder.

### Grades ("Academics")
Per child: each subject's term mark and last term's mark, average, letter grade, SBA progress, report card.

### School
Feed of class updates and homework, **Documents** (permission slips with fee, notices, forms to fill such as the emergency contact and medical form; **Sign**, **Fill in**), **Messages with the school** (compose box; teachers never see the parent's number; messages can't be edited or deleted), Important reports from teachers (**Seen** / reply).

### Children (also at Settings → Children)
List of linked children with **Add a child**: by student ID (the parent types the ID; details are looked up) or **Find by School Instead** (parish → school → child). **Remove** a child.

### Parent tools (panels)
Weekly summary (with Listen and Translate), Early pickup, Book a meeting, Absence note, Calendar sync (.ics download), Homework tracker, Surveys, Lost and found, Security & Privacy (privacy notice, **I Agree**, **Get a copy of my child's information**, **Ask for a correction**, data protection officer, devices, two-step switch, backup password), Help chat, Feedback.

---

## 2.2 Student

**Tabs:** Home · Bus · Timetable · Grades · School. Before sign-in the only tab is **Me** (sign-in, sign-up and register screens). The Bus tab is hidden for students without a bus.

### Before sign-in ("Me" tab, `views.students`)
- **Which school do you go to?** (parish, then school; remembered in `sc-stuschool`).
- **Student Sign In**: school ID and PIN, or **Sign In with Face ID**.
- **Sign up** (activate an existing ID with a code sent to the parent).
- **Register a Student** (create a new ID).

### Home
Hero, search bar, Today strip, **study streak** card ("🔥 3 days") and **Exam countdown** card, the student dashboard (today's timetable, homework due, grades, upcoming exams, recommended revision), smart reminders, a wellbeing check-in (**I'm OK**, **Stressed**, **Someone's bullying me**), and tiles: Bus, Timetable, Calendar, Grades, Homework, Study Assistant, Past Papers, Careers, **Brain Break**, ID card, Messages, Updates. School life: Brain Break games, Add exams to my calendar, Surveys & polls, Lost and found.

### Bus
Same map as the parent's, plus **Leave home by** advice using the student's walking time to the stop.

### Timetable
Today's lessons with times, subjects, teachers and rooms ("Now" marker), week view, and a calendar.

### Grades
Term marks per subject, SBAs (My SBAs), ID card (My ID with a QR code).

### School
Class feed, homework hand-in (upload a photo or PDF; **Hand In to <teacher>**, **Replace with a new photo**), messages with the school.

### Student tools
Homework tracker, Study Assistant (explain a topic, practise questions, chat; uses the AI when available), Past Papers (CSEC/CAPE list, mark as done), Career guidance, **Brain Break** (Word Match, Sliding Puzzle, Quick Maths, Word Scramble; offline), Help, Feedback, Security & Privacy.

---

## 2.3 Teacher (form teacher)

**Tabs:** Register · Timetable · Grades · Messages · Students.

### Register (home)
- Hero with the teacher's name, search bar, Today strip (register taken or not, homework overdue, parent replies, students needing help), staff notice card if unread.
- **S Automation** launcher.
- **Quick actions** tiles: Take Register, Homework, Enter Marks, Message Parents, Lesson Plans, Question Papers, Alerts (with badge), Staff Room.
- Today's teaching day card (lessons, rooms, the "Now" lesson).
- **Teaching tools** list (Student profile, PATH attendance, Monthly report, Performance tracker, Class analytics, CSEC readiness, Exam management, Report cards, Report comments, Curriculum tracker, IEPs, Substitute cover, Professional development).
- **Register**: class switch (all 35 classes), "Taking the register for" (the whole day or one lesson), **Mark All Present**, a row per student with **Present / Late / Absent**, a running tally, **Save Register & Text Parents** (texts parents of absent and late students; shows how many seconds it took; Undo for 8 s).
- **Lunch** (PATH students): Collected / Text parents.
- **Today at a glance** and **Message Parents** (send to all parents, a class, or a bus route; ready-made texts: Weather closure, Early dismissal, PTA meeting; **Send to Every Parent's Phone**).
- Shortcut rows: Refer to Guidance, Student profile, Report a student.
- **School life**: Seating plan, Staff notices, Parent meetings, Absence notes, Room booking, Report absence or leave, Surveys & polls, Lost and found.

### Timetable
The teacher's own timetable by day, with rooms; "Request a change" form (the office approves; teachers can't edit the timetable directly).

### Grades (gradebook)
Term marks per class and subject (type marks, import from a pasted list or file, assessments: create, score, publish), class view, SBA tracker.

### Messages ("Texts")
Every message sent to parents, grouped, with delivery channel; **Reset Demo**.

### Students
Student list with search, each opening the student's profile, parents and ID card.

### Teacher tools (panels)
S Automation (choose department and task, upload photos or files with a title, results with "⚠ Check this one" flags, copy/share), Homework manager (set, remind, extend, view work), Lesson plans (AI draft, edit, share), Question papers, Report comments (write, rewrite, approve, approve all), Report cards (issue), Exam management, Curriculum tracker, Performance tracker, Class analytics, CSEC readiness, IEPs, Intervention alerts, Substitute cover (create a cover pack and code), Staff room, Professional development, Seating plan, Staff notices (Got It), Parent meetings, Absence notes, Room booking, Report absence or leave, Student profile, Refer to Guidance, Surveys, Lost and found, Help, Feedback, Security & Privacy.

---

## 2.4 Dean of Discipline (Teacher role with `DHS-DEAN`)

**Tabs:** Discipline · Students · Messages.

Home: hero, search bar, Today strip (incidents today, students late, students at 20+ points), **Shortcuts** (Log incident, Late today, Student profile, Monthly report), S Automation launcher (dean tasks: suspension letter, incident summary, behaviour contract), and the Discipline section with five views:
- **Incidents**: **Log an incident** form (Student, What with points, Where, When, Date, Witnesses, Action taken, Tell the parent now switch, **Log Incident**; Undo) and Recent incidents.
- **Points**: running totals; 10 points = detention, 20 = parent conference, 30 = suspension risk; **Suspension** (drafts a letter; **Send to Parent**, **Copy**, conference date and notes, "Recorded for the board and the Ministry" switch) and **Profile**.
- **Lateness**: late today, repeat offenders (3+ in 20 days), lateness by route.
- **Hotspots**: a place-by-time heat map and "Where to put duty teachers".
- **Contracts**: New behaviour contract (goals, support), signatures (student, parent, dean), weekly check-ins with stars.
Shared with Guidance: Student profile, Guidance referrals, PATH attendance, Monthly report.

## 2.5 Guidance Counsellor (Teacher role with `DHS-GUIDE`)

**Tabs:** Guidance · Students · Messages.

Home: hero, Today strip (urgent referrals, new referrals, students at high risk), Shortcuts (New referrals, Students at risk, Case notes, Student profile), S Automation (counsellor tasks), and six views:
- **Referrals**: inbox sorted by urgency (Urgent, Soon, When possible); **Open Case** / **Close**.
- **At Risk**: early-warning list combining attendance, grades, behaviour points and PATH, with reasons.
- **Cases**: private case notes. **Asks for the PIN (or Face ID) every time it is opened.** Add a session note; close a case. The dean, teachers and principal see only "receiving support".
- **Sessions**: session log form.
- **Wellbeing**: anonymous check-in results; **Open a Check-in for All Grades** / **Close This Week's Check-in**.
- **More**: Child protection checklist (CPFSA: 211 hotline, 876-878-2882 / 876-822-7031 phone or WhatsApp, report@childprotection.gov.jm, as confirmed or edited by the principal), external referral directory. Also asks for the PIN each time.

---

## 2.6 Bus driver

**Tab:** My Run (`views.bus` in driver mode).

- Before the first real run, a new driver must **Allow location** and do a **test run**.
- **Start School Run** (afternoon) or **Start the morning run instead**.
- During a run: the map (Full screen, Route, zoom + / −), each student with **Boarded** and **Not Here**, a speed control for the demo (1×, 2×, 4×), **Demo: Lose Signal**, **⚠️ Report Delay** (minutes and reason, sent to every parent on the route), **Hand Over Route** (to a relief driver), **Emergency** (SOS), **End Trip** with confirmation (**End Trip** / **Keep Driving**).
- Documents on file (driver's licence, Transport Authority licence and expiry).

---

## 2.7 Gate Security

**Tabs:** Gate · Log.

### Gate
- Title "Front Gate" with the officer's name and shift.
- Today strip: visitors on the compound, signed in today, early pickups to release.
- **Log a visitor** form: ID they showed (National ID (NIDS), Driver's licence, Passport, Work ID / company card), Full name (as on the ID), TRN or ID number (a driver's licence must be a 9-digit TRN, formatted 123-456-789), Photo matches the person (switch), ID is not expired (switch), Reason for visit (Meeting with staff, Parent visit, Delivery, Contractor or repairs, Ministry or official visit, Collecting a student, Other), Visiting, Vehicle plate, Anything else. Buttons: **Log Visitor In** (time and pass number recorded automatically) and **Refuse Entry** (logged as refused).
- **On the compound now**: each visitor with **Sign Out**.
- **Early pickups today**: for approved requests, type the adult's 6-digit code, tick "Photo ID checked", **Release** (the parent is told). Requests for a new adult show "Waiting for the school office to approve this adult. Do not release."

### Log
Searchable list of every visitor (name, plate, reason, ID number), **Export the gate log** (CSV).

---

## 2.8 School admin / principal

**Tabs:** Overview · People · Transport · Notices · Billing.

### Overview
- School name, parish, subscription status pill.
- Search bar, **Morning briefing** (sent at 7:00 am: Staff away, Lessons need cover, Incidents since yesterday, Events today; each opens the relevant tool; Listen), **Today** strip (students absent, late, incidents, parent replies, PATH below 85%), **Shortcuts** (Students absent today, Send a notice, Ask S Automation, Security & privacy).
- Summer-pause and payment-due notices, admin alerts (licences expiring and similar).
- Today figures (at school %, buses running, homework handed in, messages to parents).
- **Principal's tools**: S Automation, PATH attendance, Auxiliary fees, Discipline, Guidance, Monthly report, Child protection contacts, Parish comparison, Timetable (issue changes; approve or dismiss teachers' requests), School Improvement Plan, Ministry reports, Individual Education Plans, Class analytics, Performance tracker, Exam management, Report cards, Curriculum tracker, Substitute cover, Staff room, Professional development.
- Activity log, Getting set up checklist (subscription, staff, students and parents, bus routes), **Go to Billing**.
- **School life**: Staff attendance & leave, Staff notices, Board meeting pack, Front Gate, Room booking, Surveys & polls, Lost and found.

### People
Switch between **Students** (roster: Add a student form with student, class, parent, parent phone, texts by SMS or WhatsApp, school bus; all students), **Attendance** (attendance patterns by weekday and class, students to watch), **Staff** (Add staff: teacher, admin or driver, with name, title, subject, form class, bus, email, phone; Administrators, Teachers with an "All parents" messaging permission switch, Bus drivers; **Remove** goes to a 30-day recycle bin with Undo) and **Parents** (guardians, verification, block access).

### Transport
Buses and routes, drivers (licence and Transport Authority licence numbers and expiry), **Register Driver & Send Invite**, relief drivers (**Approve Relief Driver**, Remove), stop assignments per student, alert zones, handovers & incidents log.

### Notices
Switch between **Announce** (send to whole school, a grade or a class), calendar events (**Add to Calendar**, delete) and documents (**Post Document**: slip, notice or form, with reply-by date).

### Billing
Subscription: J$50,000 setup, then J$20,000 a month (September to June) or per term; payment history and receipts; **Pay** (simulated card or bank transfer); **Simulate a Missed Payment** (demo control; access then pauses for everyone except admins). July and August are not charged.

### Admin-only tools
Security & Privacy centre (School checklist, **Staff access**: on/off switch and level Minimal / Standard / Extended per staff member, **Temporary access for a substitute** with days and a code, Recently deleted with Restore / Delete Now; **Activity**: the log, unusual-activity alerts, **Export the log**, **Demo: simulate unusual activity**; **Privacy**: notice, record-keeping years, correction requests, data protection officer form, breach steps, "What ScholarHelm JA does behind the scenes"), Front Gate (read-only visitor log with partly hidden ID numbers, early pickups, approve or refuse new adults), Staff attendance & leave (Approve, Mark Away / Mark In), Staff notices (send, read receipts, Remind), Board meeting pack (download as HTML, copy), Child protection contacts.

---

## 2.9 Screens with no role

- **Register your school** (onboarding, 4 steps) from the admin sign-in screen.
- **Paused** screen when the subscription is unpaid (everyone except admins).
- The tour page (`source/tour-page/index.html`), a separate artifact that plays the presentation video in four parts with chapters, Full Screen and download buttons.
