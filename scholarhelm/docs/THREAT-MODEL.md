# ScholarHelm JA: threat model

Written 15 December 2026. It builds on the OWASP review in `docs/stage-3/SECURITY-REVIEW.md` and does not repeat its detail. "Tested" means an automatic test passed on a local Supabase with demo data. Nothing here has been checked by an independent reviewer or against a hosted project; both are required by `BEFORE-REAL-DATA.md`.

## What we protect

Children's names, classes, attendance, marks, behaviour and counsellor notes; parents' contact details; staff accounts; the school's fee records. Lower value: timetables, notices.

## Who might attack

| Attacker | Motive | Starting point |
|---|---|---|
| Curious or hostile parent | See another child, change their own child's record | A real parent account |
| Student | Change marks or attendance, read classmates | A real student account |
| Insider teacher | Look up pupils or parents they have no reason to | A real staff account with the code |
| Another school's staff | Read a rival school's data | A real account at another school |
| Thief or family member | Use a lost or unlocked phone | Physical phone, maybe signed in |
| Outside attacker | Steal data in bulk, take over accounts | The internet, the public key |
| Fraudster | Fake or reverse a payment | Fees clerk account, or a payment webhook later |

## Attacks, how they are stopped today, and gaps

| # | Attack | Stopped today by | Evidence | Gap |
|---|---|---|---|---|
| 1 | **Another parent's child:** change the student id in a request | RLS `rls.is_guardian_of` on every read; every function re-checks the link | Tested: `supabase/tests/database/02_parent.test.sql`, tampered ids return 403 | None known |
| 2 | **Another school's data** | `school_id` in every RLS rule; two-column foreign keys; whole-database row sweep | Schema checks 1, 8 to 12; pgTAP sweep in `01`, `02`, `03`, `05`, `15`, `16` | Homework files are school-wide, not class-wide (`...001800_ministry_storage_jobs.sql:159`) |
| 3 | **Student changes marks or attendance** | No write grants; functions check teacher or admin | Tested in `04_student_driver.test.sql` | None known |
| 4 | **Stolen or unlocked phone** | Idle sign-out per role (set per school); encrypted offline copies wiped on sign-out; "Sign out everywhere"; sign-in list with per-device sign-out; staff need the 6-digit code at each sign-in | `app/src/shell/IdleWatcher.tsx`, `app/src/lib/vault.ts`, `list_my_sessions` tests in `07` | **Families stay signed in for 7 days and students 24 hours** (`...002500_owner_answers.sql:233`); no app PIN or Face ID lock on reopening; **password can be changed without the old password or a fresh code** (`supabase/config.jsonc:270` `secure_password_change: false`, `app/src/auth/PasswordScreens.tsx:102`); driver "remembered phone" secret in plain browser storage |
| 5 | **Brute-force password** | Supabase per-IP limit (30 sign-ins per 5 min, `config.jsonc:246`); 10-character minimum; code required for staff | API tests | **No per-account lockout on the free plan** (hook built, off: `...002000_home_screens_and_sign_in.sql:396`); password minimum is 10, not 15; no common-password list on the server; spread across many IPs, a parent's password can be guessed slowly |
| 6 | **Brute-force the 6-digit code (TOTP or email)** | Supabase per-IP verify limit (30 per 5 min, `config.jsonc:248`); TOTP codes change every 30 s | API tests accept real codes and refuse wrong ones | No per-account limit on code tries; no app PIN exists yet, so nothing to brute-force there |
| 7 | **Guess a guardian invite code** | Only the hash is stored; `accept_guardian_invite` is rate limited | `15_v10_stage1.test.sql` | Confirm code length and expiry before real use |
| 8 | **Cross-site scripting (XSS)** | Preact escapes text; no `innerHTML` or `dangerouslySetInnerHTML` anywhere (searched); own safe Markdown renderer (`app/src/lib/markdown.tsx`); CSP `script-src 'self'`, no inline scripts, `object-src 'none'` (`app/vite.config.ts:53-66`) | CSP tested with the built app (Stage 6) | **No Trusted Types** and no nonces; the CSP lives only in Cloudflare's `_headers`, so a different host would serve none; **crests bucket accepts SVG** (`...001800...:133`), and SVG can carry script if ever opened directly |
| 9 | **Cross-site request forgery (CSRF)** | The app sends the token in an `Authorization` header from storage, not a cookie, so another site cannot ride on the session; `form-action 'self'`, `frame-ancestors 'none'` | By design | If cookies are ever introduced, add SameSite and CSRF tokens |
| 10 | **Upload abuse** (huge files, malware, wrong type) | Private buckets; size and type limits per bucket (`...001800...:130-133`); path must start with the uploader's school; absence-note photos are off and, when on, shrunk and re-encoded to JPEG in the browser (`FamilyAttendance.tsx:21-25`) | Storage tests in `12_owner_decisions` | **Re-encoding is in the browser only** (an attacker can upload directly); **PDFs are not checked for scripts or active content**; MIME type is what the client says; no virus scan |
| 11 | **Spreadsheet formula injection** (a name like `=HYPERLINK(...)` in an export) | Nothing to attack yet: the app has no CSV or spreadsheet export or import (searched) | n/a | Must be built in before the planned people import or any export: prefix `=`, `+`, `-`, `@`, tab, CR with `'` |
| 12 | **Mass record scraping** by a signed-in account | RLS limits what can be read; PostgREST returns at most 1,000 rows a request (`config.jsonc:20`) | Schema and pgTAP tests | **Reads are not rate limited** (`api_guard.pre_request` counts changes only); **no alert on unusual numbers of records opened**; reads are not logged |
| 13 | **Insider teacher** browsing pupils they don't teach | Teacher rights stop at classes taught; counsellor notes need the counsellor power and every opening is logged | `03_teacher.test.sql`, `05_...counsellor.test.sql` | Within their own classes nothing is logged or alerted; a teacher with dean or guidance power sees the whole school |
| 14 | **Insider admin or project owner** | Admin changes need the code and are audited; audit log append-only | Schema checks 18, 19 | Supabase project owner can decrypt counsellor notes (Vault key) and read everything; no second person check on sensitive admin actions |
| 15 | **Payment fraud** | Online payments are off. Office payments need the fees clerk power or admin with the code; voids need a reason, notify the principal, 20 a day max | `12_owner_decisions.test.sql`, `...002500...:312` | If online payments are switched on: no webhook, signature check or idempotency exists yet; all must be server-side |
| 16 | **Forged or replayed token** | Supabase signs tokens; unsigned and wrong-signature tokens refused; 15-minute tokens; refresh rotation | API tests (`supabase/tests/results/api-tests.txt`) | None known |
| 17 | **Abuse of messaging** (spam, harassment) | Messaging hours, 20 messages an hour, report and hide with audit | `06_messaging_broadcast_tamper.test.sql` | None known |
| 18 | **Secrets leaked** | Only the public key in the app; CI fails if `service_role` or `sb_secret_` appears in the build; service key only in Supabase for `send-push` | `.github/workflows/scholarhelm.yml` | No full secret scanner (for example gitleaks) over the repository and history; demo password and demo authenticator key are in `README.md` and the seed (demo only; live mode refuses while demo accounts exist) |
| 19 | **Supply chain** (bad package update) | Exact versions in `app/package.json`; lock file; `npm audit --omit=dev` in CI; Dependabot config | CI | Edge Function imports `npm:@supabase/supabase-js@2` (not pinned to an exact version); `react` and `react-dom` are listed as runtime dependencies though the phone build swaps in Preact |
| 20 | **Lock-screen leak** | Push text is generic ("You have a new alert") | `supabase/functions/send-push/index.ts` | Push is not tested end to end |

## Biggest gaps, in order

1. No per-account sign-in lockout and a 10-character password floor (rows 5, 6).
2. Stolen phone: long family sessions, no app lock, password change without re-checking (row 4).
3. No read rate limit and no alert on mass record opening (row 12).
4. Uploads checked only in the browser; SVG allowed; PDFs not inspected (rows 8, 10).
5. CSP without Trusted Types, tied to one host (row 8).
6. No formula-injection guard ready for the coming import and exports (row 11).
7. No independent security review or test on a hosted project.
