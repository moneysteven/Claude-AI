# Stage 2: what works, what does not, what you need to decide

Date: 7 December 2026. Scope: architecture, database schema, the role and permission matrix, the server function list and the design guide (sections 3, 4 and 8 of the brief).

> **Update after Stage 3:** the schema checks moved to `supabase/checks/` (now 26 checks), and the Plain-PostgreSQL imitation in `scripts/local-db/` was removed. All tests now run on the real Supabase software with `scripts/test-db.sh`. See `docs/stage-3/STAGE-3-NOTES.md`.

## Files in this stage

| File | What it is for |
|---|---|
| `docs/stage-2/ARCHITECTURE.md` | How the real app is built: the parts, a text diagram, sign-in, files, offline, the bus, the Ministry view, free-tier limits and security headers. |
| `docs/stage-2/ROLES-AND-PERMISSIONS.md` | The six roles, the capabilities, and a table of each role against all 61 tables (read, create, update, delete). |
| `docs/stage-2/SERVER-FUNCTIONS.md` | Every server function (101 entries) with who may call it and what it checks. |
| `docs/stage-2/DESIGN-GUIDE.md` | Colours with hex codes and measured contrast, the type scale, spacing, icons, components, navigation per role and writing style. |
| `docs/stage-2/design-guide.html` | The same design guide drawn on one page. Open it in any browser. |
| `supabase/migrations/20261207000100_foundations.sql` | Shared types (parishes, roles, statuses) and the small trigger helpers. |
| `supabase/migrations/20261207000200_tenancy_and_accounts.sql` | The production switch, the seven go-live checks, schools, school settings, profiles, memberships, Ministry scopes, platform operators. |
| `supabase/migrations/20261207000300_school_structure_and_people.sql` | Years, terms, classes, subjects, grading scales, students, guardians, invitations, privacy notices, consent. |
| `supabase/migrations/20261207000400_attendance_and_grades.sql` | Registers, attendance marks, absence notes, assessments, marks (with SBA progress), report cards. |
| `supabase/migrations/20261207000500_learning_and_notices.sql` | Timetable, homework, homework ticks, notices, read receipts, calendar. |
| `supabase/migrations/20261207000600_messaging.sql` | Parent and staff conversations, messages, the report button. |
| `supabase/migrations/20261207000700_bus.sql` | Buses, routes, stops, drivers, riders, trips, check-on and check-off, live position, SOS. |
| `supabase/migrations/20261207000800_fees_welfare_emergency.sql` | Fees, payments, the optional canteen, incidents, encrypted counsellor notes, emergency broadcasts, notifications, web push. |
| `supabase/migrations/20261207000900_privacy_audit_security.sql` | Data requests, retention rules, breach records, the append-only audit log, sign-in attempts, rate limits. |
| `supabase/migrations/20261207001000_lockdown.sql` | Switches RLS on for every table, removes every browser privilege, and guards the production switch. |
| `supabase/tests/stage2_schema_checks.sql` | 23 automatic checks of the schema's safety rules. |
| `supabase/tests/stage2_schema_checks.RESULT.txt` | The output of the last run: 23 passed, 0 failed. |
| `scripts/local-db/supabase-shim.sql` | Imitates the parts of Supabase the tests need, so they can run on plain PostgreSQL. |
| `scripts/local-db/run-stage2-checks.sh` | Builds a throwaway database, applies every migration, runs the checks and deletes the database. |
| `BEFORE-REAL-DATA.md` | The go-live gate from section 12 of the brief, all unticked. |
| `README.md` | The project README. It is updated at every stage and completed in Stage 7. |

## What works (tested)

All 10 migration files apply cleanly, in order, to PostgreSQL 16, creating 61 tables. The 23 checks pass:

- **Row Level Security** is on for all 61 tables.
- **No browser access to tables or functions.** The signed-out and signed-in browser roles hold no privileges on any table and cannot run any function. Supabase's default grants are removed, including for tables added later.
- **The database refuses rows that cross schools.** Five cross-school cases were tested:
  - a student in another school's class;
  - a form teacher from another school;
  - a guardian link across schools;
  - a conversation with another school's teacher;
  - an attendance mark filed under another school.
- **Role rules hold:**
  - a Ministry viewer cannot belong to a school;
  - parents and teachers cannot be given principal powers.
- **Bad data is refused:** minutes late without "late", and badly formatted phone numbers.
- **The audit log cannot be edited or deleted.**
- **The production switch refuses to turn on** while any go-live check is unconfirmed, and while any demo school or demo account exists.
- **Signed-out users** cannot read students or settings.
- **Signed-in users** cannot write marks directly, touch the production switch or reach the private helper functions.

**Proof the checks work.** I ran them once without the lockdown migration: 10 checks failed and the run stopped with an error (exit code 3). With the lockdown migration all 23 pass. So the checks catch real gaps rather than always passing.

## What does not work yet (by design at this stage)

- **No read rules yet.** RLS is on with no policies, so nobody can read anything through the API, not even their own data. This is the safe starting point; Stage 3 adds the narrow read rules and the server functions.
- **No app screens yet.** Stage 4 starts the React app.
- **Tested on local PostgreSQL 16 with a small imitation of Supabase**, not on a real Supabase project. A real Supabase project may behave slightly differently. The real test comes in Stage 3, on a free Supabase project you create (steps below).
- **The cross-role tests in the brief** (a parent cannot read another child, and so on) need the read rules, so they come in Stage 3.
- **Some facts are marked GUESS until checked in Stage 3:**
  - session time limits on the free plan;
  - the sign-in hook on the free plan;
  - Realtime message allowances;
  - the size of the font file.

## What you need to decide

1. **Gate security role.** The current demo has a Gate Security role, but the brief does not list it. My recommendation is to leave it out of the pilot and add it later as a staff capability with a visitor log. Keep it or drop it?
2. **Counsellor and nurse.** My recommendation is to make the counsellor a capability on a teacher or admin account, and leave the nurse out of the pilot. Agree?
3. **Primary-school students.** Should young primary students have their own sign-in at all, or should parents see everything for them? My recommendation is no student sign-in below grade 4 (GUESS; your and the school's choice).
4. **Email sending service for parents.** Supabase's built-in email cannot reach parents. Pick a free email service (for example Brevo or Resend) and send it through attorney review. Without one, parents can only sign in with invitation codes and passwords.
5. **Teacher and driver MFA.** The brief says staff and drivers use password plus MFA. Should it be **required** for teachers and drivers too, or only offered? My recommendation is required for admins, counsellors and Ministry viewers; strongly encouraged and switchable per school for teachers and drivers, because some drivers may not manage an authenticator app.
6. **Backups.** The free plan has no automatic backups. I will build a nightly encrypted export, but you must choose where the encrypted file is kept (for example a private Google Drive folder that only you control). For real children's data later, you may want to weigh the paid Supabase Pro plan. That is your decision; I will not use anything paid.
7. **Design.** Approve the colours (Helm green #006B2C as the main colour, gold and black as accents) and the Inter font, or tell me what to change.
8. **Data location.** There is no Supabase region in the Caribbean, so the nearest are in the USA. This is a question for the attorney before real data. For the demo with fake data, I suggest East US.

## What you need to do before Stage 3 (free, about 10 minutes)

These steps create the free Supabase project the Stage 3 tests will run against. Do not paste any password or key into this chat.

1. Go to **supabase.com** and click **Start your project**. Sign up with GitHub or email.
2. Click **New project**.
   - **Organization:** your personal one (the "Free" plan).
   - **Project name:** `scholarhelm-demo`.
   - **Database password:** click **Generate a password**, then save it in a password manager. Do not send it to me.
   - **Region:** pick **East US (North Virginia)** for the demo. This is a GUESS for the nearest; the final choice for real data waits for the attorney.
   - Click **Create new project** and wait about 2 minutes.
3. Leave it there. In Stage 3 I will give you the exact steps to apply the migration files using the **SQL Editor** (left menu, then **New query**, then paste and **Run**).
4. The only values the app will ever need are the **Project URL** and the **publishable (anon) key**. Both are under **Project Settings**, then **API**. They are safe to be public. Never share the **service_role** key or the database password with anyone, including me.

## Items you (Steven) still need to provide

- [Owner to fill in: pilot school and contact]
- [Owner to fill in: attorney name and review dates]
- [Owner to fill in: data protection officer name and contact] (for each school and for Steven Scale Solutions)
- [Owner to fill in: grading scales and attendance threshold used by the pilot school]
- [Owner to fill in: SMS and payment providers, if any, and budget]
- [Owner to fill in: support contact details]
- [Owner to fill in: Ministry contact]
- [Owner to fill in: logo, crest and exact brand colours (if the current ones should change)]
- New from this stage:
  - [Owner to fill in: email sending service];
  - [Owner to fill in: backup storage location];
  - [Owner to fill in: Ministry region names];
  - [Owner to fill in: data-request response deadline confirmed by attorney];
  - [Owner to fill in: breach notification deadline confirmed by attorney].
