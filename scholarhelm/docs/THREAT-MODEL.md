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
| 2 | **Another school's data** | `school_id` in every RLS rule; two-column foreign keys; whole-database row sweep | Schema checks 1, 8 to 12; pgTAP sweep in `01`, `02`, `03`, `05`, `15`, `16` Homework files were school-wide; since step 3 only the class (its students, their parents, its teachers) and the admin can open them (`rls.can_open_homework_file`, `rls › homework file only for the class` in `19`) |
| 3 | **Student changes marks or attendance** | No write grants; functions check teacher or admin | Tested in `04_student_driver.test.sql` | None known |
| 4 | **Stolen or unlocked phone** | Idle sign-out per role (set per school); encrypted offline copies wiped on sign-out; "Sign out everywhere"; sign-in list with per-device sign-out; staff need the 6-digit code at each sign-in | `app/src/shell/IdleWatcher.tsx`, `app/src/lib/vault.ts`, `list_my_sessions` tests in `07` Step 3: phone PIN (server-held 256-bit wrapping key, scrypt, device key signature, fifth wrong PIN wipes the key and ends the sign-in on the server) and Face ID; "Sign out everywhere" ends every Supabase sign-in and forgets PIN phones on the server; a password change needs a sign-in within 24 hours (`secure_password_change: true`). Still: **families stay signed in for 7 days and students 24 hours**; the PIN lock itself is enforced by the app (see "App-only" below); driver "remembered phone" secret in plain browser storage |
| 5 | **Brute-force password** | Supabase per-IP limit (30 sign-ins per 5 min, `config.jsonc:246`); 10-character minimum; code required for staff | API tests Step 3: password minimum 15 on the server (`auth › server refuses 14-character password`); Turnstile CAPTCHA built, tested locally with Cloudflare's test key, **off on the hosted project until the owner gives a key**. Still: **no per-account sign-in lockout on the free plan** (Supabase's sign-in has no hook for it); no common-password list on the server (the app checks one); spread across many IPs a password can be guessed slowly until CAPTCHA is on |
| 6 | **Brute-force the 6-digit code (TOTP or email)** | Supabase per-IP verify limit (30 per 5 min, `config.jsonc:248`); TOTP codes change every 30 s | API tests accept real codes and refuse wrong ones Step 3: our own codes (PIN, set-up codes, reset codes through the `reset` function) have growing waits per account (1, 2, 4, 8 s … 15 minutes), a new code after 5 wrong tries, never a hard lock (`lockout ›` tests). Still: **TOTP codes and a reset code sent straight to Supabase Auth's `/verify` skip our counter** (only Supabase's per-IP limit and the 15-minute expiry stop them); a botnet could try many reset codes. Fix: a paid-plan Auth hook or our own code store |
| 7 | **Guess a guardian invite code** | Only the hash is stored; `accept_guardian_invite` is rate limited | `15_v10_stage1.test.sql` | Confirm code length and expiry before real use |
| 8 | **Cross-site scripting (XSS)** | Preact escapes text; no `innerHTML` or `dangerouslySetInnerHTML` anywhere (searched); own safe Markdown renderer (`app/src/lib/markdown.tsx`); CSP `script-src 'self'`, no inline scripts, `object-src 'none'` (`app/vite.config.ts:53-66`) | CSP tested with the built app (Stage 6) | **No Trusted Types** and no nonces; the CSP lives only in Cloudflare's `_headers`, so a different host would serve none; the crests bucket took SVG until step 3; now PNG or JPEG only, uploaded only through the checked inbox |
| 9 | **Cross-site request forgery (CSRF)** | The app sends the token in an `Authorization` header from storage, not a cookie, so another site cannot ride on the session; `form-action 'self'`, `frame-ancestors 'none'` | By design | If cookies are ever introduced, add SameSite and CSRF tokens |
| 10 | **Upload abuse** (huge files, malware, wrong type) | Private buckets; size and type limits per bucket (`...001800...:130-133`); path must start with the uploader's school; absence-note photos are off and, when on, shrunk and re-encoded to JPEG in the browser (`FamilyAttendance.tsx:21-25`) | Storage tests in `12_owner_decisions` Step 3: direct uploads to the real buckets refused; files go to a private inbox and the `upload` Edge Function decides the type from the bytes, refuses SVG, re-encodes pictures with pinned WASM codecs (2 MP, 2 MB) and refuses PDFs with active content, also inside compressed object streams (`upload ›` tests). Still: no virus scan; a PDF without active content can still carry a misleading link; files the app puts in the inbox but never sends on stay there until removed (nobody can read them) |
| 11 | **Spreadsheet formula injection** (a name like `=HYPERLINK(...)` in an export) | Nothing to attack yet: the app has no CSV or spreadsheet export or import (searched) | n/a | Must be built in before the planned people import or any export: prefix `=`, `+`, `-`, `@`, tab, CR with `'` |
| 12 | **Mass record scraping** by a signed-in account | RLS limits what can be read; PostgREST returns at most 1,000 rows a request (`config.jsonc:20`) | Schema and pgTAP tests Step 3: marks, attendance, incidents and dates of birth can no longer be read from the tables; a record opens only through `open_student_record` (POST, logged, 600 reads a minute), lists through capped functions; more than 60 different students in 10 minutes alerts the school admin and the platform owner; requests over 1 MB refused (`audit ›`, `rate ›`, `size ›`). Still: student names and classes can be listed (up to 1,000 rows a request, not logged); home screens and dashboard summaries read records without logging (counts and short lists) |
| 13 | **Insider teacher** browsing pupils they don't teach | Teacher rights stop at classes taught; counsellor notes need the counsellor power and every opening is logged | `03_teacher.test.sql`, `05_...counsellor.test.sql` Step 3: every record a teacher opens is logged, and mass opening alerts the admin. Still: a teacher with dean or guidance power sees the whole school |
| 14 | **Insider admin or project owner** | Admin changes need the code and are audited; audit log append-only | Schema checks 18, 19 | Supabase project owner can decrypt counsellor notes (Vault key) and read everything; no second person check on sensitive admin actions |
| 15 | **Payment fraud** | Online payments are off. Office payments need the fees clerk power or admin with the code; voids need a reason, notify the principal, 20 a day max | `12_owner_decisions.test.sql`, `...002500...:312` | If online payments are switched on: no webhook, signature check or idempotency exists yet; all must be server-side |
| 16 | **Forged or replayed token** | Supabase signs tokens; unsigned and wrong-signature tokens refused; 15-minute tokens; refresh rotation | API tests (`supabase/tests/results/api-tests.txt`) | None known |
| 17 | **Abuse of messaging** (spam, harassment) | Messaging hours, 20 messages an hour, report and hide with audit | `06_messaging_broadcast_tamper.test.sql` | None known |
| 18 | **Secrets leaked** | Only the public key in the app; CI fails if `service_role` or `sb_secret_` appears in the build; service key only in Supabase for `send-push` | `.github/workflows/scholarhelm.yml` | No full secret scanner (for example gitleaks) over the repository and history; demo password and demo authenticator key are in `README.md` and the seed (demo only; live mode refuses while demo accounts exist) |
| 19 | **Supply chain** (bad package update) | Exact versions in `app/package.json`; lock file; `npm audit --omit=dev` in CI; Dependabot config | CI Step 3: every Edge Function import pinned to an exact version (`packages ›` Deno test). Still: `react` and `react-dom` are listed as runtime dependencies though the phone build swaps in Preact |
| 20 | **Lock-screen leak** | Push text is generic ("You have a new alert") | `supabase/functions/send-push/index.ts` Step 3: `send-push` tested with a fake push service (`push ›`); not yet tested against a real push service |

## Biggest gaps, in order

Updated after step 3 (15 December 2026).

1. CAPTCHA is off on the hosted project until the owner gives a Turnstile key, and there is no per-account sign-in lockout on the free plan (rows 5, 6).
2. Reset codes and TOTP codes sent straight to Supabase Auth skip our per-account counter (row 6).
3. Long family sessions; the phone lock is enforced by the app (row 4).
4. Names and class lists are still readable in bulk, unlogged (row 12).
5. CSP without Trusted Types, tied to one host (row 8).
6. No formula-injection guard ready for the coming import and exports (row 11).
7. No independent security review or test on a hosted project.

## App-only protections on the free plan

The server cannot enforce these on Supabase's free plan; only the ScholarHelm app does them, so someone calling the API with their own tools is not held by them.

| Protection | Where | Why not on the server |
|---|---|---|
| Phone lock after time away (PIN or Face ID before the app opens again) | `app/src/auth/PhoneLock.tsx` | The token stays valid until it expires; the server cannot know the phone was put down. What the server does hold: the wrapping key, so the saved sign-in cannot be opened without the PIN check |
| Idle sign-out per role | `app/src/shell/IdleWatcher.tsx` | Supabase's session time limits ("time-box", "inactivity timeout") are a Pro plan feature |
| Face ID / fingerprint as the unlock | passkeys in the browser | A passkey proves the person to the browser; Supabase sign-in with passkeys is still a separate project switch |
| Common-password list | `app/src/lib/password.ts` | Supabase's leaked-password check (HaveIBeenPwned) is a Pro plan feature; the server enforces length (15) only |
| Turnstile on sign-in and reset | app sends the answer; Supabase Auth checks it | Built and switched off on hosted until the owner gives a key (free on Cloudflare; not a plan limit) |
| Per-account sign-in lockout | none (the app slows retries) | Supabase's password sign-in has no hook on the free plan (the "Password verification attempt" hook is a paid feature); our hook is built and off |
| Asking for the password again before changing it | `app/src/auth/PasswordScreens.tsx` | Supabase Auth's own rule (on since step 3) is a sign-in within 24 hours, not 5 minutes |
| Shrinking photos before upload | `FamilyAttendance.tsx` | Not a protection any more: the server re-encodes every picture since step 3 |

Everything else in step 3 is enforced on the server: the 5-minute fresh sign-in on settings, the PIN and the crest (`reauth_required`), growing waits on our own codes, the PIN check and wipe, the records watch and read limits, size limits, upload checks, class-only homework files and sign out everywhere.

## Notes from checking the design against the official documentation (15 December 2026)

- **Edge Function limits.** Supabase's limits page gives 256 MB memory and 2 s of CPU per request (wall clock 150 s free, 400 s paid); a Supabase troubleshooting page says 200 ms of CPU. The two disagree. Measured here: scrypt (N=2^16, r=8, p=1) about 0.25–0.3 s per PIN request in the local Edge Runtime (0.45–0.55 s in plain Deno); a 2-megapixel JPEG re-encode about 0.4–0.6 s warm, plus about 0.35 s to compile the WASM codecs on a cold start. Both fit 2 s. If the hosted project enforces 200 ms, the PIN cost must drop (N=2^14) and large photos must be shrunk by the app first: measure on the hosted project before real use.
- **Storage webhooks.** A database webhook on `storage.objects` would carry the service key in the trigger definition (visible in dumps), so the app calls the `upload` function after uploading instead.
- **Turnstile.** Cloudflare's published test keys: site key `1x00000000000000000000AA`, secret `1x0000000000000000000000000000000AA` (always pass). Supabase Auth must reach `challenges.cloudflare.com` to check an answer; this build computer cannot, so locally CAPTCHA is off by default and `scripts/test-captcha.sh` tests only that a missing answer is refused. Answers are single use and expire after 5 minutes. CAPTCHA covers Supabase Auth's endpoints only, not our Edge Functions (the `reset` function relies on the code and the growing waits).
- The official pages (supabase.com, developers.cloudflare.com) could not be opened from the build computer; these notes come from their search results and summaries. Check them again before going live.
