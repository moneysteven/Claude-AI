# Owner decisions that change the brief

The v11 brief is the plan. Where you have changed it, the change is recorded here, dated, so later stages follow it.

## Friday 11 December 2026

### 1. The logo is the Sign In background, with an intro

**What you asked, in order:**

- On Sign In only, the background should not be plain white or black. Use the ScholarHelm logo as the background, softened so it blends in.
- When the app opens, the intro should be the logo becoming the background, faded, and fitting perfectly.
- The animation should feel the way Apple would do it.
- After the intro, the logo should not be in the top-left corner.
- The background looked cropped: smooth it out and make it fill without looking odd.

**What was built:**

- **The intro.** When the app opens, the logo arrives in the middle of the screen as an app icon (120 points), a little small and soft, and springs to size with a slight overshoot. After a short pause it grows into the background like an app opening: the corners square off, its edges soften into the blurred fill, and it fades to its background strength. The sign-in content then rises, sharpens and fades in, one piece after another. It takes about 2 seconds. A tap or key press skips to the end. The content cannot be tapped until it has appeared.
- **Apple-style motion.** Springs instead of fixed curves, described as Apple describes them (response and damping). They are worked out in `src/lib/spring.ts` and given to the browser as CSS `linear()` easing. Browsers without `linear()` get a close fixed curve.
- **Plays once each time the app opens.** Phones set to reduce motion get a short fade instead.
- **The final background.** The whole logo, as big as fits the screen (the shorter side), centred and faded, so nothing important is cut off. Its edges fade out over the outer 20%, into a heavily blurred copy of the same logo that covers the whole screen. Above the logo that copy carries on the sky colours, and below it the green banner, so the background reads as one smooth image with no hard edge. The image file is unchanged.
- **Light and dark.** In light mode the blurred copy adds only the logo's colours and keeps the page's brightness, so it never darkens the text. In dark mode it shows normally at 12%.
- **No small logo above the title.** After the intro the logo is only the background. The title moves up into the space the small logo used.
- **Faint enough to read over.** 10% in light mode and 11% in dark. The two small grey lines use the next-darker grey.
- **Plain page when the phone asks for it.** Phones set to reduce transparency or increase contrast get the plain page colour.
- **Settings.** Every value lives in `src/design/tokens.ts` (`backdrop`, including `backdrop.intro`).
- **Watch it.** The design page has a Play Intro button that replays it in both phones.

**How it is checked:**

- `npm run a11y` hides the text, photographs the real background behind every line, and checks the text colour against every pixel there. The lowest result is 4.52:1 (4.5:1 is the minimum).
- `tests/unit/spring.test.ts` checks that the springs start and settle correctly, that the grow never overshoots, and that the whole intro stays under 2.5 seconds.

**Brief affected:**

- Part 0, rule 1 (don't recolour or crop the logo). The image file is used as it is; the scaling and fading happen on screen.
- Mockup 01 showed a small logo above the title. It has been removed at your request.

### 2. Parents see only their child's bus, in their school's parish

**What you asked:** a parent should only see buses in the one parish where their child goes to school, for that school. A child in Westmoreland should never see a bus in St. Andrew.

**The rule:** a parent sees only the bus their child rides, and only when:

- the bus belongs to the child's school; and
- every stop on its route is in that school's parish.

Nothing else is shown: no other school's buses and no other parish's buses. If one of the stops is outside the parish, the Bus tab says the school is checking the route, instead of showing the bus.

**Where it lives:** `busesForChild` in `src/lib/views.ts`, used by the Bus tab and by Parent Today ("on Bus 12", "Bus home leaves at …"). The tests in `tests/unit/views.test.ts` prove that a St. Andrew child never sees a Westmoreland bus, and the other way round.

**Status:** SIMULATED in Stage 0 (the rule runs on the demo data). In Stage 1 the database enforces it with Row Level Security, so other buses are never sent to the phone at all.

**For Stage 1:** when a parent links a child, they choose the parish first, then the school from that parish's list. The Bus tab then shows only that school's bus in that parish.

**Brief affected:** R3 lets an admin approve a route that crosses a parish line (for example Kingston and St. Andrew). Under this rule, parents never see those buses. [Owner to fill in: keep it that strict, or show admin-approved cross-parish routes?]

### 3. "Continue with Email" is on Sign In

**What you asked:** add an email option to sign in. This answers the open question from Stage 0 ("show Continue with Email, yes or no"): yes.

**What was built:** Sign In always shows "Continue with Email" as a third button, under "Continue with Google", in the same white style with an envelope icon. You moved it there; the brief and the Stage 0 proposal had it as a text option under the phone field. The separate proposal screen is gone. It opens an email form that checks the address, then the demo accounts (see decision 4).

**For Stage 1:** "Continue with Email" opens an email address field and sends a one-time code, as the brief already plans for staff and admin.

**Brief affected:** Part 3 puts parents and drivers on phone codes, and staff and admin on email or phone codes. [Owner to fill in: may parents and drivers also sign in with email, or only staff and admin?]

### 4. Everything works in the demo

**What you asked:** the buttons said "not built yet". Make everything functional.

**What was built:** every button, tab and tool now does something. This brings forward a demo version of Stages 1 to 3 (sign-in, the core role apps and every More tool), with invented data and nothing sent anywhere.

- **Sign In.** Apple, Google, Email, the phone code and the school ID link each open a list of five invented demo accounts: Andrea Campbell (parent), Kemar Campbell (student), Mr. Reid (teacher), Mrs. Chambers (principal) and Mr. Whyte (bus driver). The email and phone forms check what is typed first. No PIN is shown or asked for. Reloading signs out.
- **Parent:** Today (sign the field trip form), Children (Kemar's detail with all 9 subjects; Aaliyah's primary-school page with Done or Help Needed on homework), Bus, Messages (conversations you can reply to), More (12 tools) and Settings.
- **Student:** Today, Timetable (Monday to Friday), Work (hand in with a photo or file), Grades, the bus map, More (7 tools) and Settings.
- **Teacher:** Register (switch between 10B, 10A and 11B), Classes, Marks (enter, save and release), Messages, More (16 tools) and Settings.
- **Admin:** Today (Send a Notice, the transport and staff tiles, and "Needs you": assign cover, verify a guardian, check a route), People, Transport, Notices (write, preview, send), More (17 tools, including an audit log of what you did) and Settings.
- **Driver:** start the morning run, tick children on at each stop, report a delay, end the run.

**Honesty:** all of it is SIMULATED. Actions are kept on the phone until the app closes. Every confirmation that would reach someone says "In the demo, nothing leaves this phone." Payments say no money moved. Downloads are blocked on the hosted demo page, so reports and calendar dates have a Copy button. Unknown facts stay as [Owner to fill in] (support contacts, child-protection numbers, plan prices, the PATH rule, the final name for S Automation).

**For Stage 1 onwards:** each of these becomes real in its own stage: sign-in and the database (Stage 1), the role apps (Stage 2), the More tools (Stage 3). The demo screens are the starting point, and the rules above (one parish for buses, the email button) still hold.

**Brief affected:** none of the brief's rules change. The order of work changes: the screens now exist in demo form before their stage.

## Saturday 12 December 2026

### 5. One connected school (the platform overview)

**What you sent:** the platform overview, "Digital School Management & Learning Platform": a Teacher portal, a Student portal, a Parent portal, a School Administration portal and a School Transportation System, all connected in one system.

**What was built:** every feature in the overview now has a working place in the demo, and the roles are connected. What one person does reaches the people it concerns, and nobody else:

- A teacher marks a student late or absent: the parent gets a notification, and the student's attendance history shows it.
- A teacher sets homework, an assignment or an SBA deadline, uploads notes, posts a class announcement or schedules an exam: the student sees it at once and the parent is told.
- A teacher writes feedback on a student's record: the student and the parent see it.
- A student hands in work: the subject teacher and the parent are told. Work due soon shows as a deadline reminder (3 days before by default; each parent and student can change it in Settings).
- The office posts a notice: only its audience gets it (everyone, parents, staff, or one form's families).
- The office releases report cards, changes a lesson in the timetable or sets term dates: families (and the teacher, where it concerns them) are told.
- The driver ticks a child on, reaches school or reports a delay: that child's parent is told, and the office hears about delays. When everyone at the stop before the child's stop is on, the parent is told the bus is approaching.
- Messages: each side of a conversation sees it from their own account. Teachers and the office can start a conversation with a student's parent.

Signing out no longer clears the demo, so you can do something as one person, sign in as another and see it arrive. "Start the Demo Again" in Settings clears everything.

**Where each feature lives:**

| Overview | In the app |
| --- | --- |
| **Teacher** | |
| Class registers; present, absent, late | Register tab |
| A student's lateness and attendance history | Classes, Form 10B, then the student's record |
| Homework, assignments and SBA deadlines | More, Set homework |
| Announcements and reminders | More, Class announcement |
| Learning materials, notes and resources | More, Upload notes |
| Grades and assessment results | Marks tab |
| A student's performance | The student's record; More, Performance tracker |
| Feedback on progress | The student's record |
| Daily teaching timetable | Classes, Today and Week |
| Messages with parents | Messages tab, New Message |
| **Student** | |
| Timetable, daily schedule and classroom locations | Timetable tab (rooms on every lesson) |
| Homework, assignments and SBA deadlines, with reminders | Work tab; Today; Notifications |
| Exam schedules | Today; More, Exam schedule |
| Teachers' notes and materials | More, Notes and resources |
| Results and progress | Grades tab (with teachers' feedback); More, Report card |
| Announcements and notifications | More, School notices; the bell |
| Bus tracking | Today, Bus 12 |
| **Parent** | |
| Attendance, absence and lateness notifications | The bell; Notifications |
| Homework, assignments, SBAs and exams | More, Homework and exams |
| Exam results and report cards | More, Report cards and results |
| Improvements and areas needing attention | Kemar's page (mockup 03); the report card |
| Attendance history | More, Attendance history |
| Announcements | Messages tab, School notices |
| The child's timetable | More, Timetable |
| Bus tracking | Bus tab |
| Messages with teachers and the office | Messages tab |
| **Administration** | |
| Student and teacher accounts | People: Add Staff, Add Student, change a role, switch an account off |
| Classes, grades and departments | More, Classes and departments |
| Teachers to classes and subjects | More, Teaching assignments |
| Timetables | More, Timetables |
| Attendance across the school | Today (mockup 06) |
| Attendance and lateness reports | More, Attendance and lateness |
| Terms and school years | More, Terms and school years |
| School-wide announcements | Notices tab |
| Report cards and academic records | More, Report cards and records |
| Parent and student access | People, Family access (link codes, pause access) |
| Transport information | Transport tab |
| Reports and statistics | More, Monthly report; Attendance and lateness |
| Permissions and roles | More, Roles and permissions |
| **Transport** | |
| Bus on a map, arrival times, stops | Bus tab (SIMULATED position) |
| Approaching, picked up, dropped off | Notifications, from the driver's run |
| Buses, drivers and routes | Transport tab: Add a Bus, Change Driver, Add a Stop (with the parish check) |

A test checks that every row above points at a screen or tool that exists (`tests/unit/platform.test.ts`).

**Honesty:**

- All of it is SIMULATED. Notifications appear inside the app only, on this phone. Nothing is sent by push, email or text.
- The bus position is a drawing, not GPS. Live GPS comes in Stage 2.
- "Picked up" and "dropped off" are the driver's own tick, not a verified scan. Your overview says "where supported by an approved verification system": that system is [Owner to fill in: which verification system, if any, is approved for bus boarding].
- Roles and permissions are shown, not enforced, in the demo. In Stage 1 the database enforces them on every request.
- Pausing a parent's access tells the parent, but in the demo her screens stay as they are.
- Only Kemar Campbell has a full record (marks, report card, family accounts). Other students show attendance only, and say so.
- Two new demo-data choices are invented: Mr. Reid's weekly timetable, and the lateness counts by form in the admin report. Both are labelled as demo data where they appear.

**Still GUESS:** "Needs attention" below 65 (now also used on report cards), and 3 days for deadline reminders.

**Brief affected:** none of the brief's rules change. More screens exist in demo form before their stage, as in decision 4. Each More list grew: parent 16 tools, student 11, teacher 19, admin 25.

