# Scale and reliability audit, Monday 28 December 2026

The owner asked: "Run a Scale & Reliability Audit on ScholarHelm JA so the
architecture is ready to grow cleanly from one pilot school to millions of
users with zero errors."

In plain words first: no app can promise zero errors at millions of users.
What this audit does is find what would slow down or fail first as schools
are added, fix it, and measure the difference. The last part of this note
lists what is still a risk and what the owner must set in the hosted
Supabase project before January.

Files changed:

- `supabase/migrations/20261228090000_scale_audit.sql` (indexes, row rules, lists, summaries)
- `supabase/tests/database/35_scale_audit.test.sql` (68 checks)
- `app/src/lib/registerSave.ts` and `app/src/screens/attendance/Register.tsx` (saving the register)
- `app/src/screens/people/People.tsx`, `messages/Messages.tsx`, `learning/Notices.tsx` ("Show more")
- Limits on smaller lists in seven more screens
- `app/src/auth/SchoolPicker.tsx` (keeps the school lists on the phone)
- `scripts/perf/many-schools.sql`, `scripts/perf/scale-audit.sh` and `scripts/perf/time-functions.sql` (the load test)

## How it was measured

The checks ran on a copy of the local database, never on the shared one
the other tests use. The copy held the large fake school from the
15 December round (1,500 pupils) plus 49 more fake schools: about 50,000
pupils, 2.05 million register marks and 825,000 test marks. Every name is
made up ("Load Test Student 00042", emails ending `@load.invalid`). The
timings are the middle of 5 runs, as the person who would make the call
(parent, teacher, admin), with the row rules on.

To run it again: `scripts/perf/scale-audit.sh` (the steps are at the top of
the file).

## 1. Indexes

**Checked:** every foreign key in the database, plus the columns the
screens actually search by. That includes school, student, parent and link
code. It also includes register marks by pupil and date, test marks by
pupil and test, bus positions by bus and time, and notices and the audit
log by school and time.

**Found:**

- 110 foreign keys had no index at all.
- 12 more had only an index limited to rows that are not deleted. Postgres
  can't use that kind of index to check a key.

Without these indexes, removing a person, a class or a pupil reads the
whole of each linked table. With 50 schools, that is millions of rows for
one click. Two everyday reads were also missing an index:

- Invite codes were looked up by reading every invite on the system.
- Old bus positions were cleared without an index on school and time.

The named hot columns were already covered:

- register marks by pupil and date, and by class and date
- test marks by pupil and test
- `bus_positions` by bus and time
- link codes (unique)
- guardian links both ways
- notices and the audit log by school and time

**Changed:**

- 110 new indexes, one for each foreign key that had none.
- The 12 limited indexes are replaced by full ones with the same name and
  columns, so every read that used them still does.
- An index on invite code fingerprints (`code_hash`), for open invites only.
- The `bus_positions` school index now also covers time.
- All are `create index if not exists`, so running the migration twice is safe.

**Kept honest:** test 35 lists every foreign key and fails if one has no
index that can check it. There is no allow-list. The only partial indexes
it accepts are "column is not null", which Postgres can still use.

## 2. Lists with no limit

**Checked:** every `.from(...).select(...)` and `.rpc(...)` call in the app,
and every database function that returns a list.

**Found:**

- **People** stopped at 200 with a note, so a big school's admin could
  not see everyone.
- **Messages** loaded a whole conversation every 30 seconds.
- **Notices** fetched every notice the person had ever read.
- **Homework** and the parent's **Home** fetched every homework tick
  visible to the person.
- These had no limit: absence notes waiting for review, a class's
  assessments, consents, data requests and progress reports.

These were already limited:

- alerts (50)
- the pupil record (500 marks, 400 days, 100 incidents)
- pupil lists (2,000)
- the audit search (its own page size)

**Changed:**

- **People:** 100 at a time with **Show more**. The server function
  `people_directory` now takes `p_limit` (1 to 200) and `p_offset`, and
  always sorts the same way, so pages never repeat or skip anyone.
- **Messages:** the newest 50, with **Show earlier messages**. The
  30-second check reads only the newest 50.
- **Notices:** the newest 50, with **Show older notices**. The read marks
  come only for the notices on screen.
- **Homework and Home:** ticks only for the homework on screen.
- **Messages list (server):** `my_conversations` now starts from the
  person's own conversations, instead of checking every conversation on
  the system. It returns the newest 200.
- **Fixed limits** on the other lists:
  - 200 for absence notes and assessments
  - 100 for consents and data requests
  - 50 for a parent's progress reports, 500 for a teacher's

**Not changed:** the gradebook already reads one test at a time. Attendance
history already comes through the pupil record with its 400-day limit.

## 3. Row rules (RLS)

**Checked:** every rule in `pg_policies`, every helper they call, and the
plans of the slow reads.

**Found:**

- 49 rules still worked something out for every row. Either they read
  `auth.uid()` per row, or they called a helper per row, for example
  `rls.is_admin(school_id)`. With 50 schools, reading notices meant asking
  "is this person an admin of this school?" for every notice on the
  system.
- All helpers were already `stable`, `security definer` and had a fixed
  `search_path`.

**Changed:**

- The 49 rules now compare the row's column with the person's facts,
  worked out once per query in a sub-select, for example
  `school_id = any ((select rls.my_admin_schools())::uuid[])`. Bare
  `auth.uid()` became `(select auth.uid())`.
- One new helper, `rls.my_guardian_schools()`, replaces the per-row
  `rls.guardian_at_school()`.
- **Left as they were:**
  - `bus_positions`: Realtime checks the same rule, and test 20 checks it
    is unchanged.
  - Storage file rules (one file at a time).
  - Rules about one named row (`in_conversation(id)` and the like).

**Proof the meaning did not change:**

- For 7,383 combinations of person and table, every row each person could
  see was fingerprinted before and after. They were identical.
- The full security suite passes (below). Test 35 fails if a per-row
  helper or a bare `auth.uid()` comes back into a rule.

**Also fixed (found in the plans):**

- The teacher's **early warning**, the admin's whole-school **early
  warning**, **school overview** and **merit totals by class** read every
  register mark and test mark on the system (2 million and 825,000 rows),
  up to 10 times a call.
- The slow early warning showed up only after about five calls on the same
  connection. Connection pooling makes that the normal case: Postgres
  switches to a general plan.
- They now read each pupil's own rows through the pupil index.

### Timings (milliseconds, middle of 5 runs)

| Who | What | Before | After |
|---|---|---:|---:|
| Teacher | notices | 683 | 4.3 |
| Admin | notices | 677 | 2.5 |
| Parent | notices | 539 | 2.3 |
| Teacher | early warning | 465 | 8.8 |
| Admin | merit totals by class | 275 | 6.7 |
| Parent | consents | 9.8 | 0.2 |
| Parent | fees | 7.9 | 0.7 |
| Admin | memberships | 7.1 | 0.5 |
| Admin | whole-school early warning | 404 | 296 to 347 |
| Admin | school overview | 350 | 330 to 426 |

The notices rows returned no notices for these people. The time was spent
deciding which of the other schools' notices they may not see.

The last two rows are the whole-school summaries for a 1,500-pupil school.
They no longer read other schools' rows, so they no longer slow down as
schools are added. They grow only with the size of that school. At about
0.3 seconds for a very large school they are acceptable for a screen an
admin opens a few times a day. They are the first candidates for a
nightly summary table if a school ever has many admins on that screen at
once.

## 4. The morning register (7:30 to 8:15 am)

**Checked:** how the register is saved.

**Found:**

- It was already one request for the whole class, never one per pupil.
  The server function `submit_register` sends only the pupils who are not
  present.
- On the server it was already:
  - checked: teacher of that class, pupils in that class, a valid date
  - all or nothing
  - safe to repeat: a resend with the same event id changes nothing
  - protected against two people overwriting each other
- But on the phone a dropped signal was just an error message. The marks
  were lost if the teacher left the screen, and nothing tried again.

**Changed (`app/src/lib/registerSave.ts`):**

- Every save is first written to the phone, then sent as one request with
  a 15-second limit.
- If there is no signal, or the server is busy (timeout, too many
  requests, a 5xx error), the save stays on the phone. It is sent again by
  itself:
  - when the signal comes back
  - otherwise after 5, 15, 30, 60, then every 120 seconds
- It is always sent with the same event id, so a save that reached the
  server but lost its answer is not counted twice.
- A newer save of the same class replaces the one still waiting.
- A refusal (not allowed, a pupil not in the class, someone else saved
  first) is never retried and never dropped. It stays on screen with the
  reason and a **Retry** button, or **Reload** when someone else saved
  first.
- Sign-out wipes any waiting saves, so the next person on the phone cannot
  send or see them.

**What the teacher sees:**

| State | What shows |
|---|---|
| Saving | "Saving the register" and a busy Save button |
| Saved | "Register saved" with the number absent and late |
| No signal | "Not saved yet. Will retry when you're back online. You can keep teaching; this phone keeps the marks." and **Try again now** |
| Slow connection | "Not saved yet. The connection is slow. It will try again by itself in a moment." |
| Refused | "Not saved" with the server's reason, and **Retry** or **Reload** |

- If the teacher leaves and comes back, the waiting marks are shown, not
  the server's older ones.
- The register list shows the class as "Not saved yet" until it goes.

**Tests:**

- pgTAP test 35 (on the database):
  - A 40-pupil class is saved with one call: 40 marks, one alert batch,
    audited.
  - Repeating the same call changes nothing and adds no audit rows or
    alerts.
  - A pupil from another class is refused and nothing is written.
  - Another class's teacher is refused.
- Unit test `registerSave.test.ts`:
  - one request
  - waiting with no signal, then sent once
  - same event id on resend
  - growing waits
  - refusals kept and not retried
  - sign-out wipes
- Browser test `e2e/register-save.spec.ts`:
  - Saving the class makes exactly one `submit_register` request.
  - With the network off, nothing is sent and "Not saved yet ... Will
    retry when you're back online" shows.
  - Network back on: exactly one request, "Register saved", and the marks
    are on the server.
  - The demo 7A class has fewer than 40 pupils. That is why the
    40-pupil case is in pgTAP and the unit test.

## 5. First load and reference data

**Checked:** the production build, what loads before the first screen,
fonts, and how the school lists are fetched.

**Found:**

- Before the app's code arrives, the first screen is a small style inside
  `index.html` and an 11.8 KB logo.
- Then one script and one stylesheet load.
- Loaded only when needed:
  - the map (MapLibre, 1 MB, and its 507 KB worker)
  - the QR reader (jsQR, 131 KB)
  - the QR maker (22 KB)
  - the common-password list (73 KB)
  - live updates (60 KB)
  - every screen
- Fonts are the phone's own (no font files at all).
- The school picker on sign-in and set-up asked the server for the parish
  counts and each parish's schools every time it was opened.

**Changed:**

- The parish counts and each parish's school list are now kept on the
  phone for 12 hours. They are public facts, never personal, and are
  stored with a version number.
- The register save code stays out of the first script. Sign-out wipes
  the waiting saves through code that is already loaded.

**Sizes (compressed with gzip, as sent over mobile data):**

| File | Before | After |
|---|---:|---:|
| App script loaded first | 130.5 KB | 130.8 KB (+0.2 KB: the save states) |
| Stylesheet | 18.2 KB | 18.2 KB |
| Logo on the first screen | 11.8 KB | 11.8 KB |

**For the owner to know:**

- After the first visit, the installed app downloads about 2.9 MB of its
  own files in the background (145 files, before compression), so the next
  visit and the Live Map work with no signal. This does not block the
  first screen, but it is mobile data. About half is the map. Making the
  map download only for people who open it is a choice for the owner
  (listed in OWNER-DECISIONS).
- The street map data (`/map/`, 9.6 MB in all) is kept only for the
  parishes a person actually opens.
- The demo preview file `docs/design/ScholarHelm-JA-demo.html` is 12.9 MB
  (3.5 MB compressed). It is a demo for viewing designs, not the app, and
  was not changed.

## Tests run

| Check | Result |
|---|---|
| Type check (`tsc -b`) | Passed |
| Unit tests (vitest) | 35 files, 283 tests, all passed (including 8 new for the register save and 1 for the picker lists) |
| Colour tokens, screen text, syntax | 0 faults |
| Node checks | Coverage and packages passed. The secret scan reports old commits in other folders of this repository (outside `scholarhelm`), as before this audit |
| Database security suite (pgTAP) on a copy of the local database | 2,054 passed, 0 failed (1,986 before, plus 68 in test 35). Schema checks 26 of 26 |
| API scripts against the local stack (sign-in, step 3, step 4, security v3, QR linking, bus admin and the rest) | All passed |
| Browser tests (phone) | attendance, register save (new), offline, messages, learning, office, journeys, ui, roles, primary, sign-in, academics, Checkpoint 6 link slip, step 4, step 4b, map: all passed |

No test was skipped, weakened or deleted. One existing check needed care:
test 20 expects `bus_positions` to keep its Realtime rule, so that rule was
left alone rather than the test changed.

## What is still a risk, and what the owner must set

These are not fixed by code. They are settings or limits of the hosted
services. The figures change, so check them on the Supabase and Cloudflare
pricing pages at the time.

1. **Compute size.** The free and smallest paid Supabase databases have
   little memory and few connections. Before January, choose a compute
   size that keeps the busiest tables' indexes in memory. Then watch the
   database CPU and memory between 7:30 and 8:15 am in the first week.
2. **Connection pooling.** The app talks to the database through
   Supabase's own API layer, which pools its connections. Edge Functions
   and any outside tool should use the pooler's transaction mode address,
   not a direct connection.
3. **Backups.** Turn on daily backups (paid plans), and point-in-time
   recovery if the plan allows. Then restore a backup into a spare project
   once, to prove it works. Without that, a bad day has no undo.
4. **Realtime limits.** Live updates (the bus map, alerts) count against
   Realtime's limits on concurrent connections and messages per second.
   The bus map is switched off for now (decision 251). When trackers are
   connected, check those limits against the number of families who will
   have the map open at once.
5. **Rate limits.** Supabase Auth limits sign-ins and emails per hour.
   Raise the email limit (or connect your own email sender) before
   inviting a whole school's parents in one day.
6. **Storage and egress.** Photos (absence notes, crests) and the 2.9 MB
   app download use bandwidth on Cloudflare Pages and Supabase Storage.
   Watch the usage page in the first month.
7. **Whole-school summaries.** Early warning and school overview for an
   admin take about 0.3 seconds for a 1,500-pupil school. They are fine
   for now. If many admins open them at once, a nightly summary table is
   the next step.
8. **Audit log growth.** Every change writes an audit row (on purpose).
   At many schools, the audit tables become the biggest in the database.
   Decide how long to keep them (the retention rules already exist), and
   watch the database size.
9. **Real load test.** These timings come from a local copy with fake
   data. Before a large rollout, run a short load test against a staging
   project of the same size as production.
