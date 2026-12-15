# ScholarHelm JA: gap analysis against the modernise standard

Written 15 December 2026 from the code on branch `claude/kind-pasteur-r8y0c3`. Strict: "Met" only when there is code **and** evidence. "Partly" when something exists but falls short or is untested. Checks run for this review: unit tests (83 passed), TypeScript check (passed). Database and API results are the saved runs in `supabase/tests/results/` (782 pgTAP tests and 26 schema checks passed on 14 Dec 2026; 34 API checks on 8 Dec 2026). Browser tests were not re-run here.

Summary: **Met 19, Partly 26, Not met 19, Not applicable 5** (69 items). Four of the five are "Not applicable today" and become required if a phone PIN, cookies or online payments are added.

## Design

| # | Item | Status | Evidence | What is needed |
|---|---|---|---|---|
| D1 | Phone first at 375 to 390 px | Partly | Mobile-first Tailwind layout; tested only at Pixel 7 (412 px) in `app/playwright.config.ts` | Add 375 and 390 px projects to the check script |
| D2 | Computer at 1440 px | Partly | Side menu and 1152 px column from 1024 px (`app/src/shell/AppShell.tsx:118-147`); never tested | Add a 1440 px project; review wide tables and forms |
| D3 | No sideways scroll | Partly | `min-w-0` on main, `break-all` on long paths; no test measures `scrollWidth` | Automatic check on every screen |
| D4 | Buttons at least 44 px | Partly | Controls use `min-h-11`/`min-h-[52px]`, map buttons 44 px (`styles.css:407`); "Report" message button is 32 px (`screens/messages/Messages.tsx:242`) | Fix that button; automatic size check |
| D5 | Text in inputs at least 16 px | Met | Inputs use `text-body` = 17 px (`design/controls.tsx:93`, `styles.css:58`) | Keep in the automatic check |
| D6 | Contrast 4.5:1 checked automatically | Partly | axe-core WCAG 2.2 AA on main screens, Day mode, phone only (`app/e2e/a11y.spec.ts`) | Run axe in Night mode, at 1440 px, and on every screen (academics screens are not in the list) |
| D7 | Visible keyboard focus | Met | `:focus-visible` 3 px outline (`app/src/styles.css:55-57`) | Check it in Night mode |
| D8 | Keyboard-only works | Partly | Skip link (`AppShell.tsx:86`), real buttons and links; map drag has buttons too; no keyboard-only journey test | Playwright journey using Tab and Enter only |
| D9 | Screen-reader labels | Partly | `aria-label` on icon buttons, `role="alert"` on errors, axe passes; no screen-reader trial | A person tries VoiceOver and TalkBack |
| D10 | Reduce motion respected | Met | `@media (prefers-reduced-motion: reduce)` (`styles.css:65`, `:194`) | Add to the automatic check |
| D11 | Design tokens (colour, type, spacing, radius) | Partly | Colour, type and radius tokens in `@theme` (`styles.css:7-78`); spacing uses Tailwind defaults, no named spacing tokens; some raw colours in CSS (glass, map) | Add spacing tokens; remove raw colours |
| D12 | Day and Night themes | Partly | Night follows the phone (`styles.css:110`, `:424`); not tested; no in-app choice (owner chose "follows phone", so that part is fine) | Test Night on every screen |
| D13 | Brand colours | Met | One green accent `--color-accent: #0b6b4f`, neutral ink (`styles.css:15-31`), V12 | None |
| D14 | Text readable on any user-picked colour | Not met | No user-picked colour exists; no contrast adjuster | Needed with D19 |
| D15 | Plain words | Met | Plain British-style English throughout; error codes turned into sentences (`lib/supabase.ts`, `friendlyError`) | Keep |
| D16 | Screen open times measured | Not met | Only the sign-in page was measured (`docs/stage-6/STAGE-6-NOTES.md:29-40`) | Time each screen in the check script, with a budget |
| D17 | Lazy-loaded screens | Met | Every screen except Today shell is `lazy()` (`app/src/App.tsx:13-63`); each role's home loads only for that role (`screens/Today.tsx`) | None |
| D18 | Offline PWA with service worker | Met | Workbox via `vite-plugin-pwa` (`app/vite.config.ts`), encrypted offline copies, `app/e2e/offline.spec.ts` | None |
| D19 | Languages through one translate function, completeness check, right-to-left | Not met | Words written directly in screens; `lang="en-JM"` only | Decision: English is Jamaica's official language, so one language is acceptable for the pilot. Still route words through one `t()` function now (cheap while the app is small) so Spanish or Patois can follow; RTL is **Not applicable** for Jamaica unless a right-to-left language is added |
| D20 | Per-school name, logo and accent colour picked from the logo, adjusted for contrast | Not met | School name in the top bar from 640 px only (`AppShell.tsx:98`); `schools.crest_path` exists but is never shown; no accent field | Show name on phones; crest upload and display; derive accent from the crest and push it to 4.5:1 automatically |
| D21 | Country, currency, time zone (Jamaica, J$, America/Jamaica) | Met | `lib/format.ts:3`, `:40`; `schools.timezone` default `America/Jamaica`; phone numbers `+1876` (schema check 17) | None |
| D22 | Sign-in suited to device: 6-digit PIN plus Face ID or fingerprint on phones, typed password on computers | Partly | Passkeys (Face ID, fingerprint, Windows Hello) built (`auth/biometric.ts`, `account/Security.tsx:31`); no PIN; same screen on every device | Add a 6-digit app PIN on phones (see S6) and show password first on computers |

## Security

| # | Item | Status | Evidence | What is needed |
|---|---|---|---|---|
| S1 | No secrets in the app | Met | Only URL and publishable key (`app/.env.example`); CI fails on `service_role` or `sb_secret_` in `dist` (`.github/workflows/scholarhelm.yml`) | None |
| S2 | No secrets in the repo | Partly | No real keys tracked (searched; `app/.env.local` is ignored and holds only the local demo key); demo password and demo authenticator key are in `README.md` and `supabase/seed/demo.sql` | Acceptable for demo; add a real secret scanner (S27) |
| S3 | No secrets in logs | Partly | Audit trigger removes secret columns (Stage 3 review, A08); push function logs nothing sensitive; no log review on Supabase | Check hosted logs before pilot |
| S4 | Server decides auth, permissions, prices | Met | RLS on 74 tables, no direct writes (schema checks 1, 2); every function checks the caller; fee amounts set by the admin on the server | None |
| S5 | RLS per school with tests | Met | Schema checks 1, 8 to 12; school sweep tests in pgTAP `01`, `02`, `03`, `05`, `15`, `16` | Tighten homework files (`...001800_ministry_storage_jobs.sql:159`) |
| S6 | Passwords at least 15 characters | Not met | Minimum 10 (`supabase/config.jsonc:215`, `app/src/lib/password.ts:22`) | Raise to 15 in the hosted dashboard, config and the app check |
| S7 | Passwords not common | Partly | App warns using a 10-word list (`lib/password.ts:12`); server checks only letters and digits; leaked-password check is a paid feature | A larger common list (for example top 10,000) checked in the app and refused, plus a server check |
| S8 | Not the user's or school's name | Partly | App warns if it contains the person's name or email (`lib/password.ts:25-27`), but does not refuse; school name not checked | Refuse, and include school name and code |
| S9 | Show or hide password | Met | `PasswordField` toggle (`design/controls.tsx:125-141`) | None |
| S10 | Caps Lock warning | Not met | No `getModifierState` anywhere | Add to `PasswordField` |
| S11 | PIN of 6 digits refusing easy ones | Not met | No PIN | Build with S12 and S13 |
| S12 | Slow hashes: Argon2id or scrypt on the server | Partly | Supabase Auth stores passwords with bcrypt (a slow hash, but not Argon2id or scrypt); out of our control on Supabase | Accept and record, or hash any app PIN ourselves with Argon2id |
| S13 | PBKDF2-SHA-256 600,000 rounds in the browser | Not applicable today | Nothing is derived from a secret in the browser (the cache key is random, `lib/vault.ts`) | Required as soon as a phone PIN unlocks local data |
| S14 | Slowing repeated wrong tries | Partly | Supabase per-IP limits (`config.jsonc:246-248`); our limits on changes (`api_guard.pre_request`); per-account lockout hook built but off (needs paid plan, `...002000_home_screens_and_sign_in.sql:396`) | Per-account delay; paid plan or own sign-in Edge Function |
| S15 | Reset by emailed code | Partly | Reset by emailed **link**, not code (`auth/PasswordScreens.tsx:27`); no email service chosen for the hosted project | Switch to a 6-digit emailed code (Supabase OTP); choose an SMTP service |
| S16 | Authenticator-app two-step | Met | TOTP, required for admins, teachers, Ministry and staff powers, enforced in the database (`rls.role_verified`, `...002500_owner_answers.sql:60`); tests `13`, API | None |
| S17 | Strict CSP with nonces and Trusted Types | Partly | Strict CSP with `script-src 'self'` and one hashed style (`app/vite.config.ts:53-66`); no nonces (not needed for a static site with no inline script), **no Trusted Types**; header only in Cloudflare `_headers` | Add `require-trusted-types-for 'script'` and a policy; also a `<meta>` CSP fallback |
| S18 | CSRF protection | Not applicable today | Token sent in a header, no cookies (`lib/supabase.ts:35-42`) | Revisit if cookies are used |
| S19 | Secure cookies | Not applicable today | No cookies; session in storage (localStorage, or sessionStorage on shared computers) | Revisit if cookies are used |
| S20 | Rate limits | Partly | Changes limited per person and per function (`...002500_owner_answers.sql:309-356`, tested); **reads not limited** | Read limits per person, especially bulk lists |
| S21 | Size limits | Partly | Text lengths (`private.clean_text`), file sizes per bucket, 1,000 rows a request (`config.jsonc:20`); no request body size limit of our own | Set a body size limit at the edge |
| S22 | Uploads checked: images re-encoded, PDFs with active content refused | Not met | Absence photos re-encoded in the browser only (`screens/attendance/FamilyAttendance.tsx:21-25`); server trusts the stated type; SVG allowed for crests; PDFs not inspected | Server-side check (Edge Function) that re-encodes images, refuses SVG, and refuses PDFs with JavaScript, launch actions or embedded files |
| S23 | Spreadsheet formula injection blocked | Not met | No import or export exists yet, so no guard exists | Shared guard for every CSV or spreadsheet before the people import is built |
| S24 | Fresh code before downloads and settings changes | Not met | Password change without re-check (`config.jsonc:270` `secure_password_change: false`); admin settings need `aal2` from sign-in, not a fresh code | Re-ask the code (or passkey) for password, email, sign-in method, exports and school settings |
| S25 | Append-only security log | Met | `audit_log` refuses UPDATE and DELETE (schema checks 18, 19); sign-ins, device sign-outs, counsellor note openings and audit searches logged | None |
| S26 | Alert on unusual numbers of records opened | Not met | Reads are not logged or counted | Count reads per person per hour; alert the admin and owner |
| S27 | Payments server-side, signed webhooks, idempotency | Not applicable today | Online payments are off; office payments are server-side with void reason and audit (`void_payment`, test `12`) | Build all three before any provider is switched on |
| S28 | Minimal pinned packages | Partly | 7 exact-pinned runtime packages (`app/package.json`), lock file, `npm audit` in CI, Dependabot config; `react` and `react-dom` listed though the phone build uses Preact; Edge Function uses `npm:@supabase/supabase-js@2` (not exact) | Pin the Edge Function import; review the list each release |

Note: S13, S18, S19 and S27 are Not applicable today. Each becomes required if a phone PIN, cookies or online payments are added.

## Honesty and testing

| # | Item | Status | Evidence | What is needed |
|---|---|---|---|---|
| T1 | Playwright check script over every screen | Partly | 18 spec files cover main journeys per role (`app/e2e/`); `catalogue.spec.ts` opens every screen but only saves pictures; academics screens are not in the a11y list | One script that visits every route in `App.tsx` for each role |
| T2 | At phone and computer size | Not met | One project, Pixel 7 (`playwright.config.ts`) | Add 390 and 1440 px |
| T3 | Day and Night | Not met | No `colorScheme` in any test | Run with `colorScheme: 'dark'` too |
| T4 | Right-to-left if applicable | Not applicable | English only (D19) | Only if a right-to-left language is added |
| T5 | Console errors | Partly | `pageerror` caught in `app/e2e/audit.spec.ts:35` only | Fail on console errors on every screen |
| T6 | Sideways scroll | Not met | No test | Compare `scrollWidth` with the viewport |
| T7 | Button sizes | Not met | No test | Measure every button and link |
| T8 | Text size | Not met | No test | Measure input and body text |
| T9 | Contrast | Partly | axe in Day mode, main screens (`a11y.spec.ts`) | Every screen, Night too |
| T10 | Open times | Not met | No test | Time from navigation to content, with a budget |
| T11 | Main journeys | Met | Sign-in per role, register, marks, homework, messages, bus, fees, academics, offline (`app/e2e/*.spec.ts`) | Keep growing |
| T12 | Unit tests | Met | 9 files, 83 tests, pass (`npm test`, run 14 Dec 2026) | More screens covered |
| T13 | API tests | Met | 34 real HTTP checks including forged tokens (`scripts/api-security-test.mjs`, `supabase/tests/results/api-tests.txt`) | Re-run each release; result file is from 8 Dec |
| T14 | Database tests | Met | 16 pgTAP files, 782 tests, 26 schema checks, all pass (14 Dec 2026) | None |
| T15 | At least 90% coverage of core server code | Partly | 115 of 116 server functions are called by name in a test (only `school_setup_problems` is not); line coverage of SQL and of the app is **not measured** (no coverage tool installed: `@vitest/coverage-v8` is missing, and there is no SQL coverage tool) | Install a coverage tool for the app; use `plpgsql_check` or `pg_stat_statements`-style counts for SQL; test `school_setup_problems` |
| T16 | Secret scan | Partly | CI greps the built app for two key names only | Run gitleaks (or similar) over the repo and history in CI |
| T17 | Syntax check | Met | `tsc` type check in CI and passed here; SQL checked by running every migration in CI | Add a check for the demo file's script parts (`node --check`) |
| T18 | Independent review and hosted test | Not met | Stated in `docs/stage-3/SECURITY-REVIEW.md` | Required by `BEFORE-REAL-DATA.md` |
| T19 | Edge Function tested | Not met | `send-push` "NOT TESTED END TO END" (`supabase/functions/send-push/index.ts:18`) | Deno test with a fake push service |

## Count check

| Group | Met | Partly | Not met | Not applicable |
|---|---|---|---|---|
| Design (D1 to D22) | 8 | 10 | 4 | 0 |
| Security (S1 to S28) | 6 | 11 | 7 | 4 (S13, S18, S19, S27: today) |
| Honesty and testing (T1 to T19) | 5 | 5 | 8 | 1 (T4) |
| **Total (69)** | **19** | **26** | **19** | **5** |
