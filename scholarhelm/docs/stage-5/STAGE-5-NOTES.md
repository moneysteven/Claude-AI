# Stage 5 notes: the features

Date: 7 December 2026. Demo data only: the fake "Demo High School" and invented people.

Stage 5 was built in five parts, each committed on its own:

| Part | Commit | Contents |
|---|---|---|
| 5a | 64cc6f9 | Attendance register, absence notes, parent attendance |
| 5b | be4e2d0 | Gradebook, marks, homework, timetable, notices |
| 5c | a34fba4 | Parent and teacher messaging |
| 5d | 47fe921 | Driver roster, check-ins that wait for signal, parent bus view |
| 5e | this commit | Welfare, the admin's Alerts tab, emergency broadcast, fees, People |

## What works (tested)

### Attendance
- **Teachers** take the register for their form class. Everyone starts as present, so they tap only the pupils who are absent or late, then save.
- **Two people saving at once:** if two people save the same register, the second is told to reload. Nothing is overwritten without warning.
- **Parents** get an alert when their child is marked absent or late.
- **Parents' Attendance tab:** the last 60 days, days missed, and term attendance in red when it is below the school's target. Parents can send an absence note for one day or several.
- **Absence notes:** the form teacher or the office approves or rejects them. Approving turns "absent" into "excused" for those days.
- **Admin:** can open any class's register and sees every note waiting.

### Marks, homework, timetable, notices
- **Teachers** create a test or assignment for a class they teach, then type the marks.
  - An impossible score (for example 25 out of 20) is caught before saving.
  - If two people edit at once, the second is told to reload.
- **Students and parents** see marks by subject, with percentages.
- **Homework:** teachers set it with a due date within the next 120 days. Students tick it done. Parents see it on Today.
- **Timetable:** for students by class, and for teachers by what they teach.
- **Notices:**
  - The admin can post to the whole school or to one group. A teacher can post only to a class they teach.
  - The author sees how many have read a notice. Their own reading is not counted.

### Messages
- **Parents** message their child's form teacher, subject teachers or the school office. Staff message the parents of pupils they teach.
- **Only during school hours.** The demo uses 07:30 to 16:30 on weekdays. Outside those hours the app says when messaging opens again.
- **Students** cannot message staff privately.
- **Every message is kept.** Any message can be reported, and reports go to the admin's Alerts tab.

### School bus
- **Drivers** start the route, then tap "On", "Off" or "Not at stop" for each child at each stop. They can also report a delay (5, 10, 15 or 30 minutes).
- **No signal:** taps are saved on the phone and sent when the signal is back. A "waiting to send" count shows how many are left. Tested with the phone offline.
- **Bus location** is shared only while the driver has it switched on, every 60 seconds.
- **Parents** see "On the bus now", the stop, and any delay. There is no live map; see decision 4 below.

### Welfare (new in 5e)
- **Teachers** report an incident about a pupil they teach: when it happened, the type, what happened, and what they did. They see the status of the reports they sent.
- **The admin or behaviour lead** reviews each report, then either keeps it in the school or shares a summary they write with the parents. Parents never see the teacher's own text. (Tested.)
- **Parents** see only the shared summaries, under "Notes from the school".
- **Counsellors** keep confidential notes.
  - The text is encrypted in the database.
  - The authenticator code is required.
  - Every opening is recorded in the audit log.
  - The notes are never shown to parents or students.

### The admin's Alerts tab (new in 5e)
One page lists everything waiting for the admin:
- **Bus SOS:** "I'm dealing with it", then "Mark resolved" with a note. A map link opens only when the admin taps it.
- **Reported messages:** "Hide the message" or "Keep it", with a reason that is kept on record. A hidden message shows "[Hidden by the school]" to the people in the conversation, and the original text is kept for the record.
- **Data requests:** change the status and write what was done. Closing a request needs an outcome. When the admin refuses one, the app says to check the reason with the attorney first.
- **Incidents to review**, as described under Welfare.
- **The last 10 emergency broadcasts**, with how many people have seen each one.

Older alerts that pointed to `/admin/...` pages now open the Alerts tab. This fixes the broken data-request link from Stage 4.

### Emergency broadcast (new in 5e)
1. Start from a ready-made message (closure, early dismissal, weather or lockdown) or write one.
2. Choose who gets it: parents, staff, drivers, or any mix.
3. Confirm with "Yes, send it".
4. The status page shows how many people it was sent to and how many have seen it. It refreshes every 15 seconds.

The limit is 5 broadcasts an hour per school. Each person sees it as a red urgent message, and opening it counts as seen. (Tested end to end.)

**Delivery is in the app only.** Text messages (SMS) are switched off. [Owner to fill in: SMS provider and budget]

### Fees (new in 5e)
**Who can do what**

| Person | Can |
|---|---|
| Parents | See, for each child, what was charged and what was paid, with receipt numbers. |
| School office (the admin, or staff given "fees clerk") | See totals, who owes the most, and search by name or student number. Record payments taken by cash, bank transfer, cheque or card at the office. |
| Admin only | Add a fee: it is charged at once to every enrolled student in a grade, or the whole school. Void a payment, with a reason. The voided payment stays on record. |

**What is checked**
- The receipt number must be new for the school.
- The payment date cannot be in the future or more than a year back.
- Parents get an alert when a payment is recorded.

**Paying online is switched off.** The server refuses an "online" payment. [Owner to fill in: payment provider and budget]

### People (new in 5e)
- The admin can look up students, staff or parents, with a search.
- Each student shows their class, number, and how many parents are linked. Each parent shows their children and phone number.
- **Read only.** Adding or changing people is not built yet; see "What does not work yet".

## Test results

| Check | Result |
|---|---|
| Type check (strict) | Passed |
| Unit tests (`npm test`) | 34 passed |
| Browser tests at phone size (`npx playwright test`) | 26 passed. 8 screenshot tests are skipped unless asked for. |
| Database tests | 26 schema checks and 431 pgTAP tests passed. 50 of them are new for 5e: fees, Alerts, People and pupil lists. |
| API tests | 26 passed |
| `npm audit` (what reaches phones) | 0 vulnerabilities |
| `npm audit` (including build tools) | 4 moderate, in build-time tools only, unchanged; see SECURITY-REVIEW A06 |

What the 5e browser tests cover, from start to finish with the demo accounts:
1. A teacher reports an incident.
2. The admin closes it and shares a summary.
3. The admin sends an emergency broadcast.
4. The admin records a payment, and the same receipt number is refused the second time.
5. The admin searches People.
6. The parent sees the summary, the receipt and the broadcast, and cannot see the teacher's own text.
7. A student cannot open Fees, Alerts, People or Welfare.

## What does not work yet

- **Adding or changing people.** There are no screens to add students, parents or staff, link a parent to a child, or move a pupil between classes. Today, people go in through the database. Planned: a school-list import (spreadsheet upload) with checks, in Stage 7.
- **Fees clerk login in the demo.** The fees-clerk permission works (tested in the database), but no demo account has it. The demo admin does the fees.
- **Behaviour lead screen.** A behaviour lead can review incidents in the database (tested), but the review screen is only in the admin's Alerts tab. GUESS: most schools will let the principal or vice principal do this.
- **Push notifications to the phone's lock screen.** Alerts appear inside the app only. Free web push is possible; it needs a key pair that only you can create. Stage 6 will set it up as a switched-off option.
- **Offline data.** Only the driver's taps are saved offline. Reading data offline comes in Stage 6.
- **Page size:**
  - The first download is 172 KB compressed, unchanged, because every new screen loads only when it is opened.
  - It is still too big for the 3-second target on slow 3G. Stage 6 will fix it.
- **Absence-note photos.** Notes are text only. Photos would use free Supabase storage; see decision 6.

## Decisions for you (the owner)

Carried over from Stage 4:
1. **Authenticator code for teachers and drivers:** required, or offered with "Not now"? It is offered now.
2. **Inactivity times:** admin 15 minutes, staff 30 minutes, families 7 days. These are GUESS defaults.
3. **Consent purposes:** the wording is a GUESS. Attorney to confirm.
4. **Lockout on the free plan:** accept the protection already in place, or plan a paid Supabase plan later?
5. **Dependabot alerts on GitHub:** switch them on? They are free.

New in Stage 5:

6. **When marks are shown.** Students and parents see a mark as soon as the teacher saves it. Should marks wait until the teacher releases them?
7. **Absence-note photos.** Allow a photo of a doctor's note? This uses free storage, but it means keeping health information.
8. **Live bus map for parents.** Today parents see the status, not a map. A map would show a moving location to every parent on the route.
9. **Grading scale.** Marks show as percentages. Do schools want letter grades or CSEC-style bands? [Owner to fill in: grading scale per school]
10. **Incident types.** The list (Behaviour, Lateness, Bullying, Injury, Health, Uniform, Other) is a GUESS.
11. **Who voids payments.** The admin only, so that the person who records a payment cannot also cancel it. Keep it this way?
12. **Data request deadline.** The reply-by date is blank until an attorney confirms the legal deadline. [Owner to fill in: response deadline confirmed by attorney]

## Things only you can provide

All of these are marked [Owner to fill in] in the app or the code:
- the support contact, and the data protection officer's name and contact;
- the logo, crest and colours;
- retention periods (attorney to confirm);
- an SMS provider and budget, if text messages are wanted;
- an online payment provider and budget, if paying in the app is wanted;
- the Ministry contact, for the Ministry view.

## Files added in 5e

**Database**
- `supabase/migrations/20261207002300_fees_alerts_people.sql`
- `supabase/tests/database/11_fees_alerts_people.test.sql`
- `supabase/seed/remove-demo.sql` now also clears the demo's rate-limit counters, so a reloaded demo starts fresh.

**App**
- `app/src/screens/alerts/Alerts.tsx`
- `app/src/screens/alerts/Broadcast.tsx`
- `app/src/screens/fees/Fees.tsx`
- `app/src/screens/welfare/Welfare.tsx`
- `app/src/screens/people/People.tsx`

**Tests**
- `app/src/screens/__tests__/office.test.ts`
- `app/e2e/office.spec.ts`
