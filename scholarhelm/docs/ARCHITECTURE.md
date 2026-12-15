# ScholarHelm JA: how the app is put together (December 2026)

Written 15 December 2026 from the code on branch `claude/kind-pasteur-r8y0c3`. It describes what exists today. The longer Stage 2 design, which this follows, is in `docs/stage-2/ARCHITECTURE.md`. Where the two differ, this page says so.

## In one paragraph

There are two separate things with the ScholarHelm name:

1. **The real app** (`app/` plus `supabase/`). An installable web app (PWA) built with Preact 10, Vite 7, TypeScript and Tailwind 4, talking to Supabase (Postgres, Auth, Storage, one Edge Function). The database decides who sees what. It holds fake demo data only.
2. **The demo file** (`docs/design/ScholarHelm-JA-demo.html`, about 10 MB, built by `scripts/build-polished-demo.py` from `scripts/demo-parts/`). It runs only in the visitor's browser, keeps every record and every check in the page, and can never be made secure. It is for showing the design, never for real data.

Everything below is about the real app unless it says "demo file".

## Diagram

```
 PHONE OR COMPUTER (untrusted)
 +-----------------------------------------------------------------+
 | ScholarHelm JA PWA  (Preact build of React components)          |
 |  App.tsx routes -> Gate (sign-in, code, privacy, role, guide)   |
 |  -> AppShell (tabs from lib/nav.ts) -> lazy-loaded screens      |
 |                                                                 |
 |  supabase.ts: auth-js + postgrest-js, PUBLIC key only           |
 |  offlineCache.ts + vault.ts: last answers, AES-GCM encrypted,   |
 |     wiped on sign-out (localStorage + key in IndexedDB)          |
 |  outbox.ts: driver taps made offline, sent later                 |
 |  Service worker (Workbox): app files only, never school data     |
 +-------------------------------+---------------------------------+
                                 | HTTPS, Bearer token (no cookies)
 +-------------------------------v---------------------------------+
 | SUPABASE (free plan)                                            |
 |  Auth: password, passkey (Face ID / fingerprint), TOTP code,    |
 |        15-minute tokens, refresh rotation, no public sign-up    |
 |  PostgREST:                                                     |
 |    api_guard.pre_request: rate limit on every change            |
 |    READ  = SELECT on 74 tables, each with RLS on school_id      |
 |    WRITE = 116 RPC functions only (no direct INSERT/UPDATE)     |
 |            each checks caller, school, link, input; triggers    |
 |            write audit_log (append-only)                        |
 |  Storage: 4 private buckets, path starts with school_id         |
 |  Edge Function: send-push (built, switched off)                 |
 |  pg_cron: retention clean-up, purge, Ministry aggregates        |
 +-----------------------------------------------------------------+
 Static files: Cloudflare Pages (free), with _headers (CSP, HSTS)
 Map pictures: tile.openstreetmap.org (images only)
```

## The parts

| Part | Where | Notes |
|---|---|---|
| Routes | `app/src/App.tsx` | About 50 addresses. All signed-in screens sit inside `Gate` and `AppShell`. `RoleRoute` hides pages a role may not open (a convenience only; the server enforces). |
| Tabs per role | `app/src/lib/nav.ts` | Secondary and primary school variants. `allowedPaths()` lists every page each role may open. |
| Sign-in and first run | `app/src/auth/` | `SignIn.tsx`, `Gate.tsx`, `MfaScreens.tsx`, `PasswordScreens.tsx`, `FirstRun.tsx`, `biometric.ts`. |
| Screens | `app/src/screens/` | One folder per area. See `docs/UI.md`. |
| Design parts | `app/src/design/`, `app/src/styles.css` | Tokens in `@theme`, dark mode by `prefers-color-scheme`, high contrast and large text settings. |
| Database | `supabase/migrations/` (31 files) | Tables, RLS policies (`rls` schema helpers), server functions, guards. |
| Database tests | `supabase/tests/database/` (16 pgTAP files) | 782 tests passing in the last saved run (`supabase/tests/results/*.tap`, 14 Dec 2026), plus 26 schema checks. |
| API tests | `scripts/api-security-test.mjs` | 34 real HTTP checks (last saved run 8 Dec 2026). |
| Browser tests | `app/e2e/` (18 Playwright files) | Phone size only (Pixel 7). Run on GitHub (`.github/workflows/scholarhelm.yml`). |
| Unit tests | `app/src/**/*.test.ts(x)` | 9 files, 83 tests, all passing (run 14 Dec 2026). |

## Who sees what is decided on the server

- The browser holds only the Supabase address and the **publishable (anon) key**, which is designed to be public (`app/.env.example`).
- Reads go to tables, but Row Level Security returns only rows for the caller's school and link (own child, own class, own route). Detail: `docs/PERMISSIONS.md`.
- Every change is a call to a `security definer` function with `search_path = ''`. It reads the caller from the verified token (`auth.uid()`), never from the request. List: `docs/API.md`.
- Roles come from the `memberships` table, not from the browser. The sign-in screen's "Who are you?" choice only changes the wording.
- Admins, teachers, the Ministry and any extra staff power need the authenticator code (`aal2`), enforced in the database.

## Data kept

74 tables in `public`, all with RLS on (schema check 1). Main groups, each in its own migration:

| Group | Migration | Examples |
|---|---|---|
| Schools and accounts | `...000200_tenancy_and_accounts.sql` | schools, school_settings, profiles, memberships, ministry_scopes |
| Structure and people | `...000300_school_structure_and_people.sql` | classes, subjects, students, guardian_links, consents |
| Attendance and marks | `...000400_attendance_and_grades.sql` | registers, marks, absence notes, assessments, report cards |
| Learning | `...000500_learning_and_notices.sql` | timetable, homework, notices, calendar |
| Messages | `...000600_messaging.sql` | conversations, messages, reports |
| Bus | `...000700_bus.sql` | buses, routes, stops, trips, positions, SOS |
| Fees, welfare, emergency | `...000800_fees_welfare_emergency.sql` | fee items, charges, payments, incidents, counsellor notes (encrypted), broadcasts |
| Privacy and audit | `...000900_privacy_audit_security.sql` | data requests, retention rules, breach records, audit_log, rate limit counters |
| Academics (V11, V12) | `20261214000100_v11_academics.sql`, `20261214000200_v12_marks_down_five_points.sql` | SBA stages, study lists and ticks, merit points, early warning (5-point drop rule) |

No health data, no home addresses, no payment card data are stored.

## Hosting plan (free)

- **App files:** Cloudflare Pages, free plan. The build writes `_headers` (Content Security Policy, HSTS, no framing, nosniff, no referrer) and `_redirects` (`app/vite.config.ts`). Steps: `docs/stage-7/DEPLOY.md`.
- **Backend:** Supabase free plan. Limits that matter: the project pauses after a week without use, there are no automatic backups (we run our own encrypted backup, `scripts/backup.sh`, drill in `docs/stage-7/BACKUPS.md`), built-in email reaches team members only, and the per-account sign-in lockout hook needs a paid plan. Details and sources: `docs/stage-2/ARCHITECTURE.md` section 11.
- **Settings that are not in git:** the hosted Supabase dashboard must be set by hand to match `supabase/config.jsonc` (no sign-up, 15-minute tokens, TOTP on, passkey domain). See `docs/stage-3/SET-UP-YOUR-SUPABASE-PROJECT.md`.

## Data flow, one example (teacher takes the register)

1. The teacher opens `/register/:classId`. The screen reads `classes`, `attendance_registers` and `attendance_marks`; RLS returns only classes the teacher teaches.
2. The teacher taps absent and late pupils and saves. The app calls `submit_register(class, date, exceptions, version, client_event_id)`.
3. `api_guard.pre_request` counts the change against the rate limit (120 changes a minute per person).
4. The function checks sign-in, `aal2`, that the teacher teaches the class, the inputs and the version, then writes. Triggers add audit rows. Parents of absent or late pupils get an in-app alert.
5. If the version is stale the server answers `conflict` and nothing is overwritten. If the same `client_event_id` arrives twice it is stored once.

## Offline

- The service worker keeps only the app's own files (`app/vite.config.ts`, `workbox`), so the app opens with no signal. School data is never put in the service worker cache.
- The last answers from the server are kept for offline reading: at most 60, at most 7 days, encrypted with AES-GCM 256 and a non-extractable key (`app/src/lib/vault.ts`, `offlineCache.ts`). School-wide lists, Ministry figures and counsellor notes are never kept. Sign-out deletes the copies and the key.
- "Shared computer, don't save" keeps the session for the tab only and saves no copies (`app/src/lib/sharedDevice.ts`).
- Driver taps made offline go in the outbox and are sent later with `client_event_id`. This outbox is not encrypted (noted in `docs/stage-3/SECURITY-REVIEW.md`). The driver role is hidden for now.
- Tested: `app/e2e/offline.spec.ts`, `app/src/lib/offlineCache.test.ts`.

## Product decisions in force (14 December 2026)

- Four roles in the UI: parent, student, teacher, school admin. Driver, Ministry viewer (and gate, which does not exist in the real app) stay underneath, hidden from the sign-in picker (`app/src/auth/SignIn.tsx` `ROLES`). Their screens and tests still exist.
- Bus tab is the school map only (`app/src/screens/bus/FamilyBus.tsx`) until schools fit GPS trackers.
- Academics first: SBA stages, What to study, merit points, early warning with the 5-point drop rule.
- Neutral, calm V12 design with one green accent (`--color-accent: #0b6b4f`), dark mode follows the phone.
- Demo data only. Live mode is refused by the database until every `BEFORE-REAL-DATA.md` check is confirmed and no demo data remains.

## What differs from the Stage 2 plan

- React 18 became React 19 components rendered by Preact 10 in the phone build.
- The full Supabase library is replaced by `@supabase/auth-js` and `@supabase/postgrest-js`; there is no Realtime use, and IndexedDB holds only the encryption key.
- The planned Edge Functions (sign-in with lockout, CSV import, invitations, child data export) were not built. Only `send-push` exists. Invites use the `create_guardian_invite` and `accept_guardian_invite` RPCs instead.
- The live bus map was built and then hidden (owner, 14 Dec 2026).
