# V11 real app: Academics (14 December 2026)

Four academic features added to the real app (not the demo file). Each one has a database migration with read rules, database tests, fake demo data for the invented demo school only, and screens built from the existing design parts.

## Where to find them

Open **More** (the student's tab is called **Me**). A new section called **Academics** is at the top. It shows only the rows that role can use:

| Row | Student | Parent | Teacher | School admin |
|---|---|---|---|---|
| SBA progress / SBAs | yes | yes | yes | no |
| What to study | yes | yes | yes | no |
| Merit points | yes | yes | yes | yes (totals by class) |
| Early warning | no | no | yes | yes |

The bottom tabs have not changed. Typing the address of a page a role cannot use shows "Page not found".

## 1. SBA stages (`/sba`)

- **What it does:** an SBA is an assessment of type "SBA" (as before). It now has stages in order, each with a due date. The default is 4 stages: "Plan and topic", "Collect information", "First draft", "Final copy". A teacher can rename them, remove some, or add up to 8.
- **Teacher:** More, then SBAs. "New SBA" picks the class and subject, the title and the stage dates. Open an SBA to see the class: pick a stage, then tap "Mark done" for each student who has finished it. Tap again to undo. The parent is told in the app when a stage is ticked.
- **Student and parent:** More (or Me), then SBA progress. Each SBA shows a line like "Stage 2 of 4: Collect information, due Monday 11 January 2027" and a small step bar (green done, the accent colour for now, red if the current stage is overdue, grey for later).
- **Who sees what:** teachers only the subjects they teach; students only themselves; parents only their linked children, in every school they have children at.

## 2. What to study (`/study`)

- **What it does:** a teacher posts, for one of their classes and subjects, a test date and 1 to 12 topics (one per line), with an optional note.
- **Posting tells the parents:** every parent in the class who gets alerts receives one in-app notification ("What to study: Mathematics. Test on Friday 18 December 2026. 5 topics to revise."). A parent with two children in the class gets one, not two. No email or text message is sent.
- **Student:** taps "Tick" next to each topic they have revised. The ticks are saved for that student only.
- **Parent:** sees the topics and "Kemar has revised 2 of 5 topics".
- **Teacher:** sees each list with "3 of 10 students revised all 5 topics".

## 3. Merit points (`/merits`)

- **Teacher:** picks a student they teach, 1, 2 or 3 points, and a reason from a short list: Excellent work, Big effort, Helping others, Good conduct, Leadership, Most improved. The student and the parents are told in the app. The reasons list is a guess; the owner or each school may want different words.
- **Student and parent:** this term's total and the list (points, reason, date, teacher).
- **School admin:** totals by class this term, and how many students in each class have points. The admin does not give points; teachers do.
- **"This term"** is the term that contains today. In a holiday it is the term that ended last.

## 4. Early warning (`/early-warning`)

- **What it does:** lists students whose attendance this term is under 90%, or whose latest released mark is lower than the one before in 2 or more subjects. Each student shows the reasons in plain words, for example "Attendance this term is 86.7% (under 90%)." or "Marks down in 2 subjects: English Language 76% to 56%, Integrated Science 70% to 50%."
- **Who sees whom:** a teacher sees their form class; a teacher with no form class sees the classes they teach. Deans (behaviour lead) and guidance (counsellor) see the whole school, and so does the school admin. Parents and students cannot open it.
- **How it counts:** present and late count as attending; excused days are left out (the same rule as the existing attendance summary). Only released marks are used. Any drop counts as "down"; the numbers are shown so staff can judge.
- **Note:** the owner's brief removes the separate Dean and Guidance logins. Here, dean and guidance are powers on a teacher's account (as the database already had them), not separate logins.

## Demo data (invented demo school only)

All on "Demo High School" (fake):
- A Mathematics SBA for 7A and 9A with the 4 default stages. Stage 1 is ticked for 8 of 10 pupils, so Kemar and Jaheim are on "Stage 2 of 4: Collect information, due Monday 11 January 2027".
- A Mathematics "What to study" list for 7A and 9A for a test about 4 days ahead, 5 topics. Kemar and Jaheim have ticked 2; three pupils in each class have ticked all 5.
- Merit points this term for most pupils (Kemar has 5, Jaheim 3).
- Two English and two Science tests for 7A, released. Tyrese (DHS-0003) drops in both, so he is on the 7A early-warning list. Some pupils are on the list for attendance (from the made-up registers).

Nothing was added to the demo primary school.

## Safety

- Every new table has Row Level Security on and only read rules. The browser cannot write to any table; every change goes through a checked server function, and every change is in the audit log.
- School admins and teachers need the authenticator code, as before.
- No paid services, no secrets in the browser.

## Files

- Database: `supabase/migrations/20261214000100_v11_academics.sql`
- Database tests: `supabase/tests/database/16_v11_academics.test.sql`
- Demo data: `supabase/seed/demo.sql` (new block at the end of the Demo High School section)
- Screens: `app/src/screens/academics/` (`Sba.tsx`, `Study.tsx`, `Merits.tsx`, `EarlyWarning.tsx`, `shared.tsx`)
- Menu and routes: `app/src/screens/account/More.tsx`, `app/src/App.tsx`, `app/src/lib/nav.ts` (allowed pages only; tabs unchanged)
- Tests: `app/src/screens/__tests__/academics.test.tsx` (unit), `app/e2e/academics.spec.ts` (browser)

## Not done / for the owner

- A teacher cannot yet delete a study list, an SBA stage or a merit point given by mistake from the app. A "remove" button is a small follow-up.
- SBAs set up earlier through "New assessment" with type SBA have no stages; they show "No stages set yet". Adding stages to an existing SBA is not built yet.
- [Owner to fill in: the merit reasons list, and whether "down" in early warning should mean any drop or a drop of a set size.]
