# ScholarHelm JA: architecture (Stage 2)

Status: proposal for approval. Nothing here is live. All data is fake demo data until the "Before real data" gate (`BEFORE-REAL-DATA.md`) is passed.

## 1. The honest starting point

- **The current claude.ai artifact stays a clickable demo.** It runs only in the visitor's browser and keeps every record and every permission check there. Anyone can open the browser tools and change anything. It cannot be made secure, and it will never hold real data.
- **The real app is a new, separate project:** the `scholarhelm/` folder in this repository. It has a real backend (Supabase), and the database enforces who can see and change what. The browser is treated as untrusted.

## 2. The parts, and why each was chosen

| Part | Choice | Cost | Why |
|---|---|---|---|
| App (all roles) | React 18 + Vite + TypeScript + Tailwind CSS + Lucide icons | Free (open source) | One codebase for phones and desktop; small bundles; type checking catches mistakes early. |
| Installable app | PWA: web app manifest + service worker (Workbox through `vite-plugin-pwa`) | Free | Installs from the browser on Android and iPhone, so no app-store fees or review delays. Works offline for the key screens. |
| Offline storage on the phone | IndexedDB (through the small `idb` library) | Free | Holds the timetable, notices and the class or bus roster, plus a queue ("outbox") of actions taken offline. |
| Sign-in | Supabase Auth: email and password, email one-time code, and authenticator-app MFA (TOTP) | Free tier | MFA with an authenticator app (Google Authenticator, Microsoft Authenticator, Authy) costs nothing. |
| Database | Supabase Postgres with Row Level Security on every table | Free tier | The database itself refuses rows the user may not see, so a bug in the app cannot leak another family's data. |
| Server logic | Postgres functions (called as RPC), plus Supabase Edge Functions for the few jobs that need the private service key | Free tier | Every write goes through a function that checks the caller's role and ownership and validates the input. |
| Live bus position and alerts | Supabase Realtime (private channels, authorised by the database) | Free tier | Pushes the bus position to the parents of children on that bus only. |
| Files (absence-note photos, homework sheets, report PDFs, school crest) | Supabase Storage, private buckets, short-lived signed links | Free tier | No public file lists; type and size limits set on each bucket. |
| Scheduled jobs | `pg_cron` inside Postgres | Free tier | Nightly data clean-up, 30-day purge of deleted records, Ministry statistics. |
| Push notifications | Web Push (VAPID keys) sent by an Edge Function | Free | Works on Android; on iPhone only after the app is added to the Home Screen (iOS 16.4 or later). |
| Hosting the app files | Cloudflare Pages (free plan). Netlify or Vercel free plans also work. | Free | Static files only (no personal data), served over HTTPS with our security headers. GUESS: Cloudflare's free plan currently has no bandwidth cap; check their terms when deploying. |
| WhatsApp | `wa.me` click-to-chat links | Free | The school taps once and WhatsApp opens with the message filled in. Nothing is sent automatically. |
| Bulk SMS, online card payments | Screens and code hooks built, **switched off** | Paid | [Owner to fill in: SMS provider and monthly budget]; [Owner to fill in: payment provider, if any]. |

**Is there something better that is also free?** I considered the main alternatives:
- **Firebase (free Spark plan):** its security rules are harder to test, and the Ministry's statistics would be harder to compute safely.
- **PocketBase or a self-hosted Postgres:** these need a server that someone must run and patch.

For a multi-school app with strict access rules, Supabase is the better free choice. I recommend keeping it.

## 3. Diagram

```
 PHONES AND COMPUTERS (untrusted)
 ┌──────────────────────────────────────────────────────────────────┐
 │  ScholarHelm JA PWA (React + TypeScript)                         │
 │   Student · Parent · Teacher · Admin/Principal · Driver · Ministry│
 │   ┌──────────────┐  ┌───────────────────┐  ┌──────────────────┐  │
 │   │ Screens      │  │ Offline store     │  │ Service worker   │  │
 │   │ (one design  │  │ (IndexedDB:       │  │ (app shell cache,│  │
 │   │  system)     │  │  roster, notices, │  │  web push)       │  │
 │   └──────┬───────┘  │  outbox queue)    │  └──────────────────┘  │
 │          │          └─────────┬─────────┘                        │
 │          │  supabase-js with the PUBLIC anon key only            │
 └──────────┼────────────────────┼──────────────────────────────────┘
            │ HTTPS only         │ replays queued actions with
            │                    │ client_event_id + expected version
 ┌──────────▼────────────────────▼──────────────────────────────────┐
 │  SUPABASE (one project per environment: demo, later production)  │
 │                                                                  │
 │  Auth ── password, email code, TOTP MFA, sessions, sign-out-all  │
 │    │                                                             │
 │    ▼ JWT (user id, MFA level)                                    │
 │  PostgREST API                                                   │
 │    ├─ READ:  SELECT on tables, filtered by RLS policies          │
 │    │         (own school, own child, own class, own route)       │
 │    └─ WRITE: only RPC calls to SECURITY DEFINER functions        │
 │              that check role + ownership + input, then write     │
 │              and add an audit_log row. Direct INSERT/UPDATE/     │
 │              DELETE is revoked for every browser role.           │
 │                                                                  │
 │  Edge Functions (Deno; hold the service key as a secret)         │
 │    sign-in with lockout · CSV student import · staff and parent  │
 │    invitations · web push sender · child data export             │
 │                                                                  │
 │  Realtime ── private channels: bus position, SOS, broadcasts     │
 │  Storage  ── private buckets, signed links valid for minutes     │
 │  pg_cron  ── nightly retention clean-up, 30-day purge,           │
 │              Ministry aggregate tables (groups under 10 hidden)  │
 │  Postgres ── 61 tables, all with school_id + RLS, append-only    │
 │              audit_log                                           │
 └──────────────────────────────────────────────────────────────────┘
            │
            ▼ nightly encrypted export (GitHub Actions, free minutes)
   Owner-controlled backup location [Owner to fill in]
```

## 4. Multi-school from day one

- Every school-owned table has `school_id NOT NULL`.
- Links between tables use **two-column foreign keys** of the form `(school_id, id)`. The database itself therefore refuses, for example:
  - a student placed in another school's class;
  - a form teacher from another school;
  - an attendance mark filed under the wrong school.

  This was tested (checks 5 to 9 in `supabase/checks/stage2_schema_checks.sql`).
- Stage 3 adds the RLS read rules. Every rule starts with "the row's `school_id` is a school where the caller has an active membership".
- Ministry viewers have no school membership and no read rights on any school table. They can only call the aggregate functions (section 9).
- Platform operators (Steven Scale Solutions staff) can create schools and Ministry accounts. They have **no** access to pupil data through the app.

## 5. How reads and writes work

**Reads.** The app reads tables directly, but RLS filters every row, as in this example:

```sql
-- Parent sees attendance marks only for children linked to them (Stage 3)
create policy "parents read their children's marks" on attendance_marks
  for select to authenticated
  using (private.is_guardian_of(student_id));
```

Where a role may see only some columns, it gets no table access at all. Instead it calls a function that returns only those columns:
- drivers get first name, stop and the emergency contact;
- parents get only the parent summary of an incident.

**Writes.** The browser cannot `INSERT`, `UPDATE` or `DELETE` any table; this was tested (checks 2, 4, 21 and 22). It calls functions instead, for example `submit_register(class_id, date, exceptions, expected_version, client_event_id)`. Each function:
1. reads the caller from the verified token (`auth.uid()`), never from the request body;
2. checks the caller's membership, role, capability and, for admins, MFA level (`aal2`);
3. checks ownership (for example, the teacher teaches this class);
4. validates every input (types, lengths, dates, score within the maximum);
5. applies rate limits where the brief asks for them (sign-in, codes, messages, uploads);
6. writes the change, bumps the row version and records the old and new values in `audit_log`.

All functions are listed in `SERVER-FUNCTIONS.md`.

**Tampered requests.**
- Changing the student id, the school id or a score in a request does not help, because the function re-checks the caller's rights against the database.
- Changing the role in the browser does nothing, because roles are read from `memberships` on the server.

## 6. Sign-in design

| Who | How they sign in | MFA |
|---|---|---|
| Parent or guardian | Invited by the school. Signs in with an email one-time code, or email and a password with a strength check. | Optional |
| Student | Account created by the school (CSV import), never self sign-up. Signs in with student number and a password set by the school; the app maps this to a hidden sign-in address. | None |
| Teacher, driver | Invited by the school; password | Authenticator app (as the brief asks) |
| School admin, principal, vice principal, counsellor | Invited; password | **Required.** The database refuses their sensitive functions without MFA. |
| Ministry viewer | Invited by the platform operator; password | Required (recommended) |

- **Lockout.**
  - Supabase Auth limits sign-in attempts per IP address, but it does not lock an account.
  - Sign-in therefore goes through an Edge Function. It counts failures per account in `sign_in_attempts` and pauses the account after repeated failures. The thresholds will be settings; GUESS default: 5 failures in 15 minutes, then a 15-minute pause.
- **Phone codes by SMS** need a paid SMS provider, so they stay off. Parents use email codes or a password. [Owner to fill in: SMS provider and monthly budget]
- **Important limit on email.** Supabase's built-in email sender only delivers to the project's own team members, at a very low hourly limit. Real parent emails (invitations, one-time codes, password resets) need our own mail server connection (SMTP). Some email services have free plans (for example Brevo or Resend). You must pick one, and the attorney should check it, because email addresses go through it. [Owner to fill in: email sending service]
- **Sessions.**
  - The app signs people out after inactivity: GUESS defaults of 15 minutes for admin, 30 for staff and 5 on sensitive screens. These are per-school settings in `school_settings`.
  - "Log out everywhere" uses Supabase's global sign-out.
  - The signed-in devices list reads Supabase's own session records through a function.
  - GUESS: Supabase's server-side session time limits may be a paid feature. If so, the timeout is enforced by the app, plus short-lived tokens and fresh-MFA checks in sensitive functions. I will confirm this in Stage 3.
- **No hard-coded logins.** Demo accounts exist only in the separate demo seed (Stage 7). They are flagged `is_demo`, and the production switch refuses to turn on while any exist (tested, check 18).

## 7. Files

| Bucket | Holds | Limits | Who can open |
|---|---|---|---|
| `absence-notes` | Photos of absence notes | JPEG/PNG/WebP, 2 MB; the app shrinks photos to about 200 KB first | The parent who sent it, the class teachers, the admin |
| `homework` | Worksheets | PDF/JPEG/PNG, 5 MB | The class, its parents, its teachers |
| `reports` | Published report-card PDFs | PDF, 2 MB | The student, their parents, the school's staff |
| `crests` | School crest | PNG/SVG, 500 KB | Anyone signed in at that school |

All buckets are private. Files open through signed links that expire within minutes. The path always starts with the school id, and the storage rules check it.

## 8. Offline and low data

- **What works offline:** the app shell, the timetable, notices, homework, the class register and the bus roster are cached on the phone.
- **The outbox.** Actions taken offline go into a queue and are sent when the signal returns:
  - register marks;
  - driver check-on and check-off;
  - stop reached;
  - homework done.

  Each queued action carries:
  - `client_event_id`: the same tap sent twice is stored once (enforced by unique keys in the schema);
  - `expected_version`: if someone else changed the record meanwhile, the server refuses and the app shows both versions for the person to choose. Nothing is silently overwritten.
- **Lite mode** turns off the map tiles and images and checks for updates less often.
- **Budgets** (targets, to be measured in Stage 6):
  - first screen usable within 3 seconds on slow 3G;
  - starting JavaScript at most about 150 KB gzipped, with each role's screens loaded only when needed;
  - one font file of about 50 KB.

  These are GUESS targets until measured.

## 9. Ministry view (aggregates only)

- Every night `pg_cron` builds aggregate tables: attendance rate, enrolment counts and lateness by school, parish and region, by week and term.
- **Any group of fewer than 10 students is replaced by "hidden"** when the tables are built, so the raw figure never reaches the Ministry's account.
- Ministry users can call only `ministry_*` functions. These read the aggregate tables within the user's scope (national, region or parish). There are no names, phone numbers, addresses or individual records, and no access to any base table.
- Stage 3 tests prove a Ministry user cannot read any individual record.

## 10. Live bus tracking: what to expect

- Only the driver's phone shares its location, only while a trip is active, and it stops automatically at "End trip". Only the latest position is kept, and it is deleted when the trip ends.
- **Accuracy (GUESS):** phone GPS is typically within 5 to 20 metres outdoors in clear sky, and worse among tall buildings or hills.
- **Update interval (GUESS):** every 15 to 30 seconds while moving, to save the driver's battery and data. The parent's map is therefore up to about 30 seconds behind.
- **Free tier load (GUESS, using limits from Supabase's pricing page that I have not re-checked):**

  | Step | Estimate |
  |---|---|
  | 3 buses × 2 trips × 60 minutes × 2 updates a minute | about 720 position updates a day |
  | Each update reaches the parents watching at that moment (say 10) | about 7,200 messages a day, or about 160,000 a month |
  | Free plan allowance (my understanding) | about 2 million Realtime messages a month, 200 connections at once |

  Comfortably within the free plan for one pilot school; to be confirmed against the live pricing page in Stage 5.
- If the driver's phone has no signal, the map shows "Last seen 3 minutes ago" instead of a wrong position.

## 11. Free-tier limits you should know about

Sources: [Supabase pricing](https://supabase.com/pricing), [Supabase billing FAQ](https://supabase.com/docs/guides/platform/billing-faq), [Supabase SMTP guide](https://supabase.com/docs/guides/auth/auth-smtp), [Supabase rate limits](https://supabase.com/docs/guides/auth/rate-limits), checked 7 December 2026. Re-check before launch, because plans change.

| Limit on the free plan | What it means for us |
|---|---|
| 500 MB database, 1 GB files, 5 GB data out a month, 50,000 monthly active users | Enough for a demo and very likely for one pilot school (GUESS until measured with the demo seed). |
| **The project is paused after 1 week with no activity** | During long school holidays the app could go to sleep. Waking it takes a click in the dashboard. A free uptime monitor's regular check may keep it awake (GUESS; check Supabase's terms). |
| **No automatic backups on the free plan** | We will run our own nightly encrypted export and test a restore every month into a second free project (2 free projects are allowed). This is a real gap for real children's data. You may decide the paid Pro plan is worth it once real data starts; that is your decision, and nothing paid will be used without it. |
| Built-in email only reaches team members, at about 2 an hour | We need a free SMTP email service for parents (section 6). |
| Data is stored in one region you choose when creating the project | There is no Caribbean region. The closest are in the United States (for example East US, North Virginia). **Question for the attorney:** may Jamaican children's data be stored in the USA, and under what conditions? Until answered, only fake data goes in. |

## 12. Security headers (set in the hosting `_headers` file in Stage 4)

- `Content-Security-Policy`:
  - `default-src 'self'`;
  - scripts from self only;
  - `connect-src` only to our Supabase address;
  - images from self, `data:`, `blob:` and our Supabase Storage;
  - no inline scripts;
  - `frame-ancestors 'none'`.
- `Strict-Transport-Security: max-age=63072000; includeSubDomains`
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy`: location only for the app itself; camera only for the absence-note photo; microphone off.

There are no analytics trackers, no ads and no third-party scripts. The font file is hosted with the app, not loaded from Google.

## 13. Project folder layout (to be filled in Stages 3 to 7)

```
scholarhelm/
  README.md                    what it is, how to run, deploy, security, limits
  BEFORE-REAL-DATA.md          the go-live gate (all unticked)
  docs/stage-2/                this architecture, roles, functions, design guide
  supabase/
    migrations/                SQL, applied in order (Stage 2: schema; Stage 3: policies + functions)
    functions/                 Edge Functions (Stage 3 to 5)
    tests/                     database and security tests
    seed/demo.sql              fake demo school (Stage 7), never in production
  scripts/local-db/            run the database tests on a local Postgres
  app/                         React + Vite PWA (Stage 4 onwards)
    src/design/                tokens and the shared components (one set, reused)
    src/roles/                 student, parent, teacher, admin, driver, ministry
    src/offline/               IndexedDB store and outbox
    tests/                     unit and end-to-end tests
```
