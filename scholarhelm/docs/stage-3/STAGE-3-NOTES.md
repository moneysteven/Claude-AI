# Stage 3: what works, what does not, what you need to decide

Date: 7 December 2026. Scope: the read rules (Row Level Security), the server functions, file storage rules, nightly jobs, and the security test suite (sections 4 and 5 of the brief).

## In one paragraph

The database now enforces who can see and change what. Every table is closed to the browser except through read rules. Every change goes through one of 45 server functions that check the caller. 325 automatic tests passed on the real Supabase software running on this computer:
- 26 schema checks;
- 273 database tests across every role;
- 26 tests over real HTTP, with real sign-in and real authenticator-app MFA.

The tests found three real problems in my own work. All three are fixed (details in `SECURITY-REVIEW.md`). There are still no app screens; those are Stage 4.

## Files in this stage

| File | What it is for |
|---|---|
| `supabase/migrations/…001100` to `…001900` | Access helpers, read rules, audit and guards, server functions (accounts and privacy; attendance and grades; messaging and bus; welfare, emergency and admin; Ministry, storage and nightly jobs), and the final function lock-down. |
| `supabase/migrations/…001000_lockdown.sql` | Changed: now also removes PostgreSQL's "everyone may run every function" default (finding 1). |
| `supabase/config.jsonc` | Local Supabase settings. Each ScholarHelm change is marked `ScholarHelm:`. |
| `supabase/checks/stage2_schema_checks.sql` | The 26 schema safety checks (moved here from `supabase/tests/`, and extended). |
| `supabase/tests/database/_fixture.sql` | Fake test data: two demo schools, about 35 fake people, fake 876-555 numbers. It is created inside each test and rolled back. |
| `supabase/tests/database/01_…` to `07_….test.sql` | The pgTAP security tests, one file per area. |
| `scripts/test-db.sh` | Runs the schema checks and all pgTAP tests. Refuses any database that is not on this computer. |
| `scripts/test-api.sh`, `scripts/api-security-test.mjs` | Runs the HTTP-level tests (sign-up, forged tokens, MFA, sign-out). Local only. |
| `supabase/tests/results/` | Output of the last run. |
| `docs/stage-3/SECURITY-REVIEW.md` | The OWASP Top 10 review, the three findings, and the known limitations. |
| `docs/stage-3/SET-UP-YOUR-SUPABASE-PROJECT.md` | Exact steps for your free hosted project, for when you want it. |

Removed: `scripts/local-db/`, the Stage 2 imitation of Supabase. The new migrations need the real Supabase software (Vault, pg_cron, Storage), which the tests now use.

## The brief's required tests, and where they are

| Required test (brief section 5) | Result | File |
|---|---|---|
| A parent cannot read another parent's child | Passed | 02 |
| A teacher cannot read a class that is not theirs | Passed | 03 |
| A student cannot edit grades or attendance | Passed | 04 |
| A driver cannot see grades or addresses | Passed (students have no address column at all) | 04 |
| A Ministry user cannot read any individual record | Passed (whole-database sweep) | 05 |
| One school cannot read another school's data | Passed (whole-database sweep for 4 roles) | 01, 02, 03, 06 |
| A signed-out user can read nothing | Passed (database and HTTP) | 01, API |
| A tampered request is rejected by the server | Passed (class, child, school, route, trip ids) | 02, 03, 04, 06, 07 |
| Mine: admin without MFA has no admin powers | Passed | 05, 07 |
| Mine: counsellor notes unreadable by teachers and parents, and every read logged | Passed | 02, 03, 05 |
| Mine: a deactivated teacher loses access | Passed | 03 |
| Mine: a group of 9 is hidden, 10 shown | Passed | 05 |

## What works (tested)

- Each role sees only what the Stage 2 matrix allows. Signed-out visitors see only the demo banner and the privacy notice.
- **The 10-second register:** one call marks a whole class, and everyone not listed is present. Parents of absent or late pupils get an in-app alert. Corrections need a reason and are logged with the old and new values.
- **Marks:** must be within the maximum. Edits based on an old version come back as conflicts.
- **Absence notes, consent, data requests:** for your own child only, with limits.
- **Messaging:** parent and their child's staff only, inside school hours. Report, hide and unhide; the original is kept for the admin.
- **Bus:**
  - drivers start their own route only;
  - a minimal roster;
  - live position, at most every 10 seconds, deleted at the end of the trip;
  - boarding, stops, delays;
  - SOS to admins and the riders' parents;
  - only the admin closes an SOS.
- **Emergency broadcast:** reaches every active parent, staff member and driver of the school, with read receipts. Limited to 5 an hour.
- **Counsellor notes:** encrypted; MFA required; reads logged; the principal can read only if the school turns that on.
- **Audit log:** append-only; admin search hides counsellor content; the search itself is logged.
- **Soft delete with a 30-day restore; nightly purge after that.**
- **Ministry:** totals only, with small groups hidden (including the subtraction case), scoped to national, region or parish.
- **Sign-in (HTTP):** no public sign-up, 15-minute tokens, real authenticator-app MFA, forged tokens refused, sign-out ends the session.

## What does not work yet, or is not tested

- **No app screens.** That is Stage 4.
- **Only 45 of the 101 planned server functions exist.** The missing ones include:
  - inviting people and creating accounts (needed for Stage 4 sign-in);
  - homework, notices, calendar, fees and payments, school set-up and imports (Stage 5).
- **The sign-in lockout** (5 failures, then a 15-minute pause) is built but not connected; that is Stage 4. Supabase's own limits apply meanwhile.
- **Tested on this computer only, not on a hosted project.** HTTPS and the hosted dashboard settings are untested.
- The Ministry "different groupings" gap, absence-note file rules, and the project owner being able to decrypt counsellor notes: see `SECURITY-REVIEW.md`, known limitations.
- No independent security review yet.

## What I need you to decide (nothing blocks Stage 4)

1. **Ministry groupings.**
   - The issue: should a Ministry user be able to switch between school, parish and region totals? Switching allows subtraction across groupings (limitation 1).
   - My suggestion: one grouping level per Ministry account, set when the account is created.
2. **Limits (all GUESSES):**

   | Limit | Current setting |
   |---|---|
   | Messages | 20 an hour |
   | Absence notes | 10 a day |
   | Data requests | 5 a day |
   | Emergency broadcasts | 5 an hour per school |
   | Bus position | every 10 seconds |
   | Sign-in lockout | 5 failures in 15 minutes, then a 15-minute pause |

   Keep them, or change any?
3. **The principal reading counsellor notes:** off by default, and each school can turn it on. Keep that default? (School policy; attorney to confirm.)
4. **Messaging hours:** closed until each school sets its hours. Keep it?
5. **Your hosted Supabase project:** set it up now, or wait until Stage 4 has screens to try? Steps are in `SET-UP-YOUR-SUPABASE-PROJECT.md`. If you do it, send me only the Project URL and the publishable key, never a password or secret key.
6. **Still open from Stage 2:**
   - gate role;
   - counsellor and nurse;
   - primary-school student logins;
   - email service;
   - MFA for teachers and drivers;
   - backups;
   - design approval;
   - data location.

## Owner items ([Owner to fill in])

- Pilot school.
- Attorney.
- Data protection officer.
- Grading scales and pass mark.
- SMS provider and budget.
- Online payment provider and budget.
- Support contact.
- Ministry contact.
- Logo, crest and colours.
- Email sending service.
- Backup location.
- Ministry region names.
- Deadline for answering data requests (attorney to confirm).
- Deadline for reporting a data breach (attorney to confirm).
- Audit-log retention period (attorney to confirm).

## How to run the tests yourself

You need Docker and Node.js.

```bash
cd scholarhelm
```

```bash
npx supabase start
```

```bash
./scripts/test-db.sh
```

```bash
./scripts/test-api.sh
```
