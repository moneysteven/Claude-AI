# v5 Stage 0: School types, sign-in and parent progress (plan only)

Date: Thursday 10 December 2026. Status: **plan for the owner to approve. Nothing new is built in this stage.**

Key: **Y** = yes, **N** = no, **S** = a setting the school admin controls (default given), **GUESS** = a default I chose that you have not decided, **[Owner to fill in: ...]** = your decision.

---

## 0. Before v5 arrived

Before this prompt arrived you asked (by voice) for primary schools. I had already built part of that. It is saved on the branch so nothing is lost, and it fits inside v5 as follows:

| Already built | Where it fits in v5 | Notes |
|---|---|---|
| Server rule: a primary school cannot have a student account (even an admin can't make one) | Stage 1 | Will be widened to Infant, Prep and All-age grades below 7 |
| "Progress" screen for parents (each subject, the teacher's comment, attendance) | Stage 3 | Will gain trends, "Needs attention", "Most improved", homework and report cards |
| Teacher "Send progress to parents" button (whole class or one child) | Stage 3 | |
| Admin "Overview" (every class, every child, who needs attention) | Stage 2 | |
| Admin "Class names" card in School settings (rename, add, remove classes such as 1 Blue, 1 Yellow) | Stage 2 | Primary limited to grades 1 to 6 |
| Demo Primary School with fake data (7 classes, 42 invented children, 3 demo logins) | Stage 6 | |

**One conflict with your v5 rule 1 (keep my design).** For primary schools only, that work changed three tab bars. You need to approve or undo this (question 1 below):

| Role (primary only) | Before (same as high school) | After (built) |
|---|---|---|
| Parent | Today, Attendance, **Bus**, Messages, More | Today, **Progress**, Attendance, Messages, More |
| Teacher | Today, Register, **Classes**, Messages, More | Today, Register, **Progress**, Messages, More |
| Admin | Today, **Attendance**, People, Alerts, More | Today, **Overview**, People, Alerts, More |

High school tab bars are unchanged. If you say "undo", Progress moves inside the existing Grades screen (parents and teachers) and Overview moves into the admin's More list, and the tab bars go back to "Before".

---

## 1. My understanding (10 lines)

1. Each school has a School type (Primary, Infant, Prep, All-age, High school). The admin picks it at setup and can change it later. Every change is logged.
2. The type decides who can sign in and which features show. The server enforces it, not just the screen.
3. Primary, Infant and Prep: no student accounts at all. The app is a teacher-to-parent channel.
4. High school (grades 7 to 13): students get school-issued accounts (school ID, one-time code, then their own password). They see only their own record.
5. All-age: each child follows their grade. Below 7 = primary rules, 7 and up = high school rules.
6. Parents link to each child with a single-use, expiring code from the school. They see only linked children, at any number of schools.
7. Parents see per-subject averages, trends, "Needs attention", "Most improved", comments, attendance, homework and projects, tests, report cards. Marks show only after the teacher releases them.
8. Teachers post homework and projects. Parents mark "Done" or "Help needed". Teachers grade and give feedback. Messaging goes through the app, with read receipts, quiet hours and no contact details shown.
9. The admin runs everything for their own school only (types, terms, classes, staff, CSV student import, link codes, grading, events, notices, toggles, audit log, export), using the existing screens and no new tab.
10. Everything reuses existing screens and styling, and every rule has an automated test.

---

## 2. School types

The database already has a school type list: `primary`, `primary_junior_high`, `all_age`, `secondary`, `other`. Plan:

| v5 type | Stored as | Grades | Student logins | Notes |
|---|---|---|---|---|
| Infant | new `infant` | [Owner to fill in: grade range for Infant schools]. GUESS: K1 to K3, stored as grade 0 | Never | Treated like Primary |
| Prep | new `prep` | [Owner to fill in: grade range for Prep schools]. GUESS: grades 1 to 6 | Never | Treated like Primary |
| Primary | `primary` (exists) | 1 to 6 (enforced) | Never | |
| All-age | `all_age` (exists) | [Owner to fill in: grade range of an all-age school]. GUESS: 1 to 9 | Grade 7 and up only, checked per child | |
| High school (Secondary) | `secondary` (exists) | 7 to 13 (enforced) | Yes | CSEC and CAPE years: [Owner to fill in: which grades are CSEC and CAPE years]. GUESS: CSEC = grades 10 and 11, CAPE = 12 and 13 |
| (existing) Primary and junior high | `primary_junior_high` | | | Not in your list. GUESS: treated as All-age. Question 3 |
| (existing) Other | `other` | | | GUESS: treated as High school until set. Question 3 |

- "Change school type": admin only, written to the audit log with a reason.
- A change that would leave students in grades that can't have logins (for example High school to Primary) is refused until those accounts are switched off. Nothing is deleted silently.

---

## 3. Who can see and do what

### 3a. Primary, Infant and Prep

| Who | Sign in | Sees | Can do |
|---|---|---|---|
| Parent | Y | Own linked children only: progress, subjects, homework and projects, attendance, report cards, notices, events, bus (if the school has buses) | Message the child's current teachers; mark homework Done or Help needed; answer permission slips; send absence notes |
| Student | **N, no accounts exist** (server-enforced) | Nothing | Nothing |
| Class (form) teacher | Y | Own class | Register, marks and comments, homework and projects, send progress, message parents, class announcements |
| Subject teacher | Y | Only assigned classes and subjects | Marks, comments, homework for those |
| Dean and Guidance | Y | Only students referred or in their scope | Confidential notes stay confidential (never shown to parents, students or teachers) |
| Principal and Admin | Y | Whole school | Everything in section 8 |
| Driver | Y, **S: only if the school turns on Bus** (default OFF for primary, GUESS) | Own route roster, minimal data | Start and end route, on and off taps |
| Gate | Y, **S: default OFF** (GUESS) | Today's visitor log and early-pickup list | Log visitors, check early pickups. Question 4 |

### 3b. High school (grades 7 to 13)

| Who | Sign in | Sees | Can do |
|---|---|---|---|
| Parent | Y | Same as primary. Behaviour notes: S, default OFF (GUESS) | Same as primary |
| Student | Y (school ID) | Own record only: timetable, homework, released grades, attendance, bus, notices, events, own report cards, exam countdown, SBA | Submit homework files; mark homework done. Message teachers: S, default OFF. Message other students: **does not exist** |
| Subject teacher | Y | Assigned classes and subjects | Same as primary |
| Form teacher | Y | Own form class, plus their subjects | Register, form comments, send progress |
| Dean and Guidance | Y | As primary | As primary |
| Principal and Admin | Y | Whole school | Section 8 |
| Driver | Y (if Bus on) | Own route roster | As primary |
| Gate | Y (S, default OFF) | As primary | As primary |

### 3c. All-age

Each child follows their grade. Grades below 7 follow 3a (no student login, enforced per child on the server). Grades 7 and up follow 3b.

### 3d. Features by school type

| Feature | Primary / Infant / Prep | All-age | High school |
|---|---|---|---|
| Attendance and register | Y | Y | Y |
| Parent progress view | Y | Y | Y |
| Homework and assignments | Y | Y | Y |
| Projects (with stages) | Y | Y | Y |
| Student file submission | N (no student accounts) | Y for grade 7+ | Y |
| Homework photos from parents | S, default OFF until the attorney approves | S, OFF | S, OFF |
| Parent-teacher messaging | Y | Y | Y |
| Student-teacher messaging | N | S, OFF (grade 7+) | S, OFF |
| Student-student messaging | N | N | N (not built) |
| Events, RSVP, permission slips | Y | Y | Y |
| Notices (with Urgent) | Y | Y | Y |
| Fees | S, OFF (GUESS) | S, OFF | S, OFF |
| Bus tracking | S, OFF (GUESS) | S, ON | S, ON |
| Lunch / canteen | S, OFF | S, OFF | S, OFF |
| Behaviour notes visible to parents | S, OFF | S, OFF | S, OFF |
| Report cards | Y | Y | Y |
| SBA tracking | N | Y for grades 10 and up (GUESS) | Y |
| CSEC and CAPE tracking | N | Y if the school has those grades | Y |
| Exam countdown | S, ON for PEP (Grade 6) (GUESS) | Y | Y |
| QR class cards on a shared tablet | Leave out (section 6) | N | N |

---

## 4. Screens: reused, and the few new ones

No new tab is added for any role. High school tab bars do not change.

| v5 need | Reuses | New piece | Lives under |
|---|---|---|---|
| School type, toggles, terms, grading, thresholds, quiet hours | School settings | New cards on that screen | Admin, More |
| Classes and subjects | School settings, "Class names" (built) | Subjects per class | Admin, More |
| Staff accounts, roles, cover access | People | Role and cover-until fields | Admin, People |
| Bulk student import (CSV) | People | **New: Import students** (template, preview, row errors) | Admin, People |
| Parent link codes | People, a child's page | **New: Link codes** (make, print, revoke, used or not) | Admin, People |
| Unlink a parent | People, a child's page | Button with a reason | Admin, People |
| Parent enters a link code | Sign-up / More | **New: Add a child** | Parent, More |
| Audit log and export | Audit (exists) | Export button | Admin, More |
| Parent progress | Grades (Marks) and Today; Progress (primary) | Trends, Needs attention, Most improved | Existing |
| Homework and projects | Homework | Status, Help needed, Projects filter, stages | Existing |
| Events, RSVP, slips | Calendar | Yes/No buttons, count for teacher | Existing |
| Messaging receipts, report button, quiet hours | Messages | "Delivered / Read" | Existing |
| Notification choices | Settings, Notifications | Per-kind switches | Existing |
| Student first sign-in | Sign In (Student tab) | **New: Set your password** step after the one-time code | Sign In |
| Student password reset by staff | People, a child's page | Button that makes a new one-time code | Teacher and Admin |
| Gate | (none yet) | **New role and one screen**, only if you approve (question 4) | Gate |

### Sign In

The Sign In screen keeps its look: the Apple, Google, Email and phone buttons, and the Student tab with the "School code" and "Student number" boxes.

- **Student first sign-in:** a small "First time? Use your one-time code" link is added under the Student boxes.
- **Demo logins:** the "Try the demo" card moves out of the real build. It stays only in the demo file's "Demo accounts" sheet, as v5 asks. **This changes the screen: before and after below, question 5.**

| Sign In, before | Sign In, after (real build) |
|---|---|
| Logo, Sign In, Apple, Google, Email, phone, "No account?" line, **"Try the demo" card with 6 buttons**, footer | The same, **without the "Try the demo" card**. The demo file keeps its "Demo accounts" button and sheet |

**In writing:** apart from the primary tab bars (section 0) and the Sign In demo card (above), which both wait for your answer, no existing layout, tab or screen will move, be removed or be reordered.

---

## 5. Sign-in details (section 4 of your prompt)

| Item | Plan | Default |
|---|---|---|
| Student ID | The existing two boxes, "School code" (DHS) and "Student number" (DHS-0001) | [Owner to fill in: the school ID format each school uses]. Example only: MHS-24-0153 |
| One-time code | 8 characters, no look-alike letters, single use, stored only as a hash | [Owner to fill in: how long a one-time code lasts]. GUESS: 14 days |
| Password | At least 10 characters, a strength meter, and a check against a built-in list of very common passwords (offline, free) | GUESS: 10 |
| Lockout | After 5 wrong tries in 15 minutes, 15-minute lock. 3 lockouts in a day alert the admin | GUESS. Reuses the existing sign-in attempt log |
| Student session | Signs out after a period of not using the app | [Owner to fill in: session length for students]. GUESS: 60 minutes idle on a phone |
| School email sign-in | S, OFF | |
| Staff reset | Makes a new one-time code, logs who did it, forces a new password | |
| Hard-coded PINs | The real app has **none** (checked: no 1234 or staff PINs). The original demo file had them; the demo file keeps invented logins only on its "Demo accounts" sheet | |
| Parent link code | 10 characters, single use, rate limited (5 wrong tries per hour per account, then blocked and logged) | [Owner to fill in: how long a link code lasts]. GUESS: 30 days. The table for this already exists; the "Add a child" screen is new |
| Wrong or expired code | One plain message: "That code didn't work. Check it, or ask the school for a new one." It never says whether a child exists | |
| Unlink | Admin only, a reason is required, logged | [Owner to fill in: who may decide on unlinking, and the guardian verification steps, with attorney input] |

---

## 6. QR sign-in cards for primary (optional item)

**My recommendation: leave it out.** It can only be made safe if the card opens something that shows nothing about any one child, such as a class reading list on a school tablet. That gives little value. It also adds a new kind of login that must be secured and tested. It is not built unless you say so (question 6).

---

## 7. Parent progress, homework, messaging, events, notifications: defaults

| Setting | Default | Status |
|---|---|---|
| "Needs attention" threshold | 50% | [Owner to fill in: attention threshold] GUESS |
| "Needs attention" drop since last term | 5 points | [Owner to fill in: drop in points] GUESS |
| Behaviour notes visible to parents | OFF | [Owner to fill in] GUESS |
| Grading scale | The app's existing marked default scale until each school enters its own | [Owner to fill in: grading scale per school] |
| Terms | Term 1 September to December, Term 2 January to April, Term 3 April to July (as already used); admin edits dates | |
| Homework photos | OFF until the attorney approves | [Owner to fill in: whether photos are allowed, attorney to confirm]; keep for [Owner to fill in: how long photos are kept], GUESS 30 days |
| File submission limits | PDF, JPG, PNG, Word; 10 MB each | GUESS. "Scanned for obvious problems" = type and size checked on the server, file signature checked. There is no free virus scanner on the Supabase free tier, so it is not virus-scanned |
| Quiet hours | 8:00 pm to 6:00 am | [Owner to fill in: quiet hours] GUESS. Only an admin's Urgent alert breaks them |
| Teachers reply in school hours only | OFF | [Owner to fill in] |
| Who reads message logs | Admin and safeguarding lead only | [Owner to fill in: who may read message logs, with attorney input] |
| Lock-screen text | "New update from the school" | [Owner to fill in: lock-screen wording, attorney to confirm] |
| High school students message teachers | OFF | [Owner to fill in] |
| SMS | OFF | [Owner to fill in: SMS provider and monthly budget] |
| Email notifications | Supabase Auth's built-in email is for sign-in only and has a very low free limit | [Owner to fill in: free email sending option]. GUESS: push only until decided |

### What's already there and what changes

- **Messages:** already can't be edited or deleted by users. An admin can hide a message from view but it stays in the record. Not yet there: read receipts, the "report" button on every message (a report function exists; the button will be added everywhere), and quiet hours for push.
- **Homework:** already has posting and "Done". Not yet there: Help needed, statuses, grading and feedback, projects with stages.
- **Events:** the calendar already has events by audience. Not yet there: RSVP, permission slips and "add to my phone calendar" (a free .ics file).

---

## 8. Security and tests (plan)

- Every rule is enforced in the database (RLS policies and server functions), as now.
- New tests are added to the existing database test suite (539 passing today) for each rule in your section 12, including:
  - a primary or below-grade-7 student account can't be created, even by an admin or through CSV;
  - a revoked or expired link code stops working;
  - brute-force link codes are blocked and logged;
  - messages can't be edited;
  - one school sees nothing of another.
- OWASP Top 10 is checked again on the new parts in Stage 6.
- **Privacy notice, consent, data requests and breach steps:** updated to describe the new features generally, marked "attorney to confirm". No clause numbers. The app will not be called "compliant".

---

## 9. Questions for you

1. **Primary tab bars** (section 0): keep the new ones (Progress and Overview as tabs), or undo and put them inside existing screens?
2. **Primary roles:** by voice you said primary is only parents and teachers (plus the admin). v5 also lists Dean, Guidance, Driver and Gate for primary. Which is right? GUESS used above: Dean and Guidance ON, Driver only if Bus is on (OFF by default), Gate OFF by default.
3. **School types:** your list has no "Primary and junior high" or "Other", which the app already has. Treat them as All-age and High school (GUESS), or remove them?
4. **Gate role:** build it now (visitor log and early pickup)? A visitor log records visitors' names, and possibly ID numbers. That is personal data, so it needs the attorney. GUESS: build it with name, time in and out and who they came for, and **no ID numbers** until the attorney says so.
5. **Sign In demo card:** remove the "Try the demo" card from the real build (v5 says so)? It stays in the demo file's sheet.
6. **QR cards:** leave out (my recommendation)?
7. **Grade ranges:** Infant, Prep, All-age, and which grades are CSEC and CAPE (section 2).
8. **Times:** how long one-time codes, link codes and student sessions last (section 5).
9. **Numbers:** the attention threshold, the drop in points, the quiet hours and the grading scale (section 7).
10. **Photos:** homework photos allowed, and how long they are kept (attorney).
11. **Messaging:** who may read message logs, and the lock-screen wording (attorney).
12. **Notifications:** do you want email notifications? There is no free email-sending service built into the free tier for this. Push only until you choose one (GUESS)?

---

## 10. End of Stage 0

- **What changed:** this plan, plus the primary work from your voice request (section 0), which is saved and tested: 2 new browser tests pass, 63 of 63 unit tests pass.
- **Still open:** everything in Stages 1 to 6.
- **For you to decide:** questions 1 to 12. Say "go" for Stage 1 (data model, RLS and tests) and I will use the GUESS defaults for anything you leave unanswered.
