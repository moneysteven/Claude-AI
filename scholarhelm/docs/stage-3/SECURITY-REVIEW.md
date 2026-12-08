# Stage 3 security review (OWASP Top 10, 2021)

Date: 7 December 2026. Scope: the database, its read rules (Row Level Security), the 45 server functions built so far, file storage rules, and sign-in settings. There is no app screen yet, so browser-side risks (cross-site scripting, security headers, the service worker) are reviewed in Stage 4 and Stage 6.

**What "tested" means here.** Every claim marked **Tested** is checked by an automatic test that ran and passed on the real Supabase software (Postgres 17, the Supabase auth server, PostgREST, Storage), started locally on this computer with `supabase start`. It was **not** run against a hosted Supabase project, and nothing here has been checked by an independent security reviewer. Both must happen before real data (see `BEFORE-REAL-DATA.md`).

Test totals from the last run (all passing):

| Suite | Command | Result |
|---|---|---|
| Schema safety checks | `scripts/test-db.sh` | 26 passed, 0 failed |
| Database security tests (pgTAP, 7 files) | `scripts/test-db.sh` | 273 passed, 0 failed |
| API security tests (real HTTP, real sign-in and MFA) | `scripts/test-api.sh` | 26 passed, 0 failed |

Saved output: `supabase/tests/results/`.

## Problems the tests found, and what was done

These were real problems in my own Stage 2 and Stage 3 work. The tests caught them before any real data existed.

1. **Every function could be run by anyone, including signed-out visitors.** PostgreSQL lets everyone ("PUBLIC") run every new function unless told otherwise. My Stage 2 lock-down removed this per schema, but PostgreSQL's global default still applied. Signed-out visitors could not read data through these functions, because each function checks who is calling. But the safety net was missing. **Fixed** in migrations 1000 and 1900. **Tested:** schema check 3 now fails if any function in `private` can be run from the browser, or if a signed-out visitor can run anything except `app_status` and `current_privacy_notice`.
2. **Small groups in the Ministry view could be worked out by subtraction.** Grade 8 at the demo school had 1 pupil and was hidden. But grade 7 (13 pupils) and the school total (14) were shown, so 14 − 13 = 1. **Fixed** with secondary suppression: when only one grade in a group is hidden, the next smallest is hidden too. **Tested** (file 05), including the exact boundary: 9 pupils hidden, 10 shown. A related gap remains; see limitation 1.
3. **The sign-in settings were not switched on in the running auth server.** Self sign-up was open, tokens lasted 60 minutes, and authenticator-app MFA was off. The settings file was right, but the auth server had been started before it was edited. **Fixed** by restarting the stack. **Tested** by the API suite: sign-up refused, tokens last 15 minutes or less, real 6-digit authenticator codes accepted, wrong codes refused. **Lesson for your hosted project:** these settings live in the Supabase dashboard, not in the migrations. You must set them by hand; see `SET-UP-YOUR-SUPABASE-PROJECT.md`, step 4.

## A01 Broken access control

- Row Level Security is on for all 62 tables in `public`. The browser has read-only access, and only through rules. It has no insert, update or delete rights on any table. **Tested:** schema checks 1 and 2, and direct writes refused in every role file.
- Every change goes through a server function. Each one checks who is calling, their role, their school, and their link to the record (their child, their class, their route). **Tested** for all 45 functions, each with the right person and at least one wrong person.
- A whole-database sweep counts, for each of these people, the rows they can see in every table that carries a `school_id`:
  - a signed-out visitor;
  - a signed-in account with no school;
  - a parent, a teacher and an admin of the other school;
  - a national Ministry user.

  **Tested:** all see zero rows outside their school. The only exceptions are the public privacy notice and the Ministry user's own membership.
- Tampered ids (another class, another child, another school, another route) are refused with HTTP 403. **Tested** in files 02, 03, 04, 06 and 07.
- Admin powers, and every staff capability (counsellor, behaviour lead, fees clerk, principal), need a session confirmed with MFA (`aal2`). **Tested:** admin, counsellor, behaviour lead and Ministry user without MFA are all refused.
- A deactivated account loses access on its next request. **Tested.**
- Drivers get a minimal roster: first name, stop, one emergency phone, and the last boarding event. **Tested** column by column. Students have no address or health columns at all. **Tested.**

## A02 Cryptographic failures

- Passwords are stored and checked by Supabase Auth; the app never sees them.
- Counsellor notes are encrypted in the database with `pgp_sym_encrypt`, using a key kept in Supabase Vault. **Tested:** the note's words do not appear in the stored row or in the audit log. **Limitation:** anyone with owner access to the Supabase project can read the Vault key. This protects against leaked database copies and browser access, not against the project owner.
- Guardian invite codes are stored only as hashes. The browser is not given the hash column. **Tested:** schema check, column grants.
- Traffic encryption (HTTPS) is provided by Supabase and the host. This is **not tested** here, because the local stack uses plain HTTP on this computer only.

## A03 Injection

- All server functions use parameters, never text pasted into SQL. The one place that builds SQL from a name (`soft_delete` / `restore`) accepts only a fixed list of 10 table names and quotes the name safely. **Tested:** `soft_delete('audit_log', …)` is refused.
- Every `security definer` function fixes `search_path = ''` and uses fully qualified names, so a planted function cannot take over. **Tested:** schema check.
- Text inputs are trimmed and length-checked by `private.clean_text`. Empty or overlong text is refused with HTTP 400. **Tested.**
- File uploads: buckets are private, with size and type limits, and the path must start with the uploader's school. Cross-site scripting through displayed text is a Stage 4 concern: React escapes text by default, and the app will not render HTML from users.

## A04 Insecure design

The design comes from Stage 2's role matrix, with these protections:
- Least privilege per role.
- Rate limits on actions that could be abused:

  | Action | Limit |
  |---|---|
  | Messages | 20 an hour |
  | Absence notes | 10 a day |
  | Data requests | 5 a day |
  | Emergency broadcasts | 5 an hour per school |
  | Bus positions | 1 per 10 seconds |

  **Tested:** broadcast, bus position. The others share the same code.
- The SOS alarm is never rate limited.
- Messaging is closed until the school sets its hours. **Tested.**
- Offline taps sent twice are stored once. **Tested:** register, rider event, stop.
- Edits based on an old version come back as conflicts instead of overwriting. **Tested:** register, marks.

The numbers above are my GUESSES. They are listed for your decision in `STAGE-3-NOTES.md`.

## A05 Security misconfiguration

- Finding 1 above (functions open to PUBLIC) was a misconfiguration. Fixed and tested.
- Finding 3 above (auth settings) was a misconfiguration. It is fixed locally. It must be repeated by hand on your hosted project.
- The production switch (`live_mode`) cannot be turned on while any of these is true:
  - one of the 7 go-live checks is unconfirmed;
  - a demo school remains;
  - a demo account remains.

  **Tested:** schema checks 17 and 18.
- Security headers (Content-Security-Policy and others) belong to the hosting set-up in Stage 4.

- Stage 6 update: the security policy (CSP) now allows one inline style, the opening screen's few lines in `index.html`, by its SHA-256 fingerprint only. No other inline style or script is allowed.
  - **Tested:** the built page was loaded and signed in with the policy enforced, and there were no policy errors.
  - The fingerprint is computed at build time from the same text, so the two cannot drift apart.

## A06 Vulnerable and outdated components

- Stage 4 update (7 Dec 2026): `npm audit --omit=dev` (what reaches people's phones) finds **0 vulnerabilities**.
- The full `npm audit` finds 4 moderate issues, all in build-time tools (`glob` and `minimatch`, pulled in by `workbox-build` inside `vite-plugin-pwa`). They run only on the computer that builds the app, never in the browser. Accepted for now; recheck at each stage with `cd app && npm run audit`.
- GitHub's free Dependabot alerts: [Owner to decide: switch on? Repository Settings, then Code security, then Dependabot alerts, then Enable].
- Stage 6 update (7 Dec 2026), changes to what reaches phones:
  - The full Supabase library is replaced by its two parts the app uses, `@supabase/auth-js` and `@supabase/postgrest-js` (same version, 2.120.0).
  - React's renderer is replaced in the phone build by `preact` 10.29.8, through its React compatibility layer. Unit tests still run on React.
  - The Inter font package is removed.
  - `npm audit --omit=dev` still finds 0 vulnerabilities. The full audit is unchanged: 4 moderate, build tools only.
- Local testing used Supabase CLI 3.5.0 and Postgres 17.12. Your hosted project is kept up to date by Supabase.

## A07 Identification and authentication failures

**Tested** by the API suite, through real HTTP calls:
- public sign-up is off; accounts come only from school invitations;
- passwords must be at least 10 characters, with letters and digits;
- forged tokens are refused, both with a wrong signature and unsigned ("alg none") claiming to be the server;
- access tokens last 15 minutes;
- a new sign-in starts without MFA until the 6-digit code is entered;
- after sign-out, the old refresh token is refused;
- a person can list their signed-in devices and sign one out (tested in file 07).

**Stage 4 decision on lockout:** a per-account lockout (5 failed sign-ins in 15 minutes) needs Supabase's Password Verification Attempt hook, which is only on the Team and Enterprise plans, not the free plan. The hook is built (`private.hook_password_verification_attempt`) and switched off. On the free plan, protection is: Supabase's per-IP sign-in rate limit, a 10-character minimum password with a strength meter, the authenticator code (required for admins, the Ministry and teachers at every sign-in; for drivers once per phone, remembered 30 days; owner decision of 7 Dec 2026, round 2), and the sign-in log in the audit table. The browser cannot enforce a lockout safely, so I did not fake one. **Owner decision (round 2):** accepted for the pilot, plus our own rate limits on every server function (see the round-2 notes below). **A paid Supabase plan is needed before rollout beyond the pilot schools.**

Supabase's leaked-password check is, as far as I know, only on paid plans. It is not used. Attorney or owner to confirm whether that is acceptable.

## A08 Software and data integrity failures

- The database is built only from the migration files in git. The same files run locally and on your project.
- The audit log is append-only: a trigger refuses edits and deletes, even from the database owner. **Tested.**
- Every change records:
  - who made it;
  - the old and new values (with secret columns removed);
  - the device;
  - the reason, where one is required.

  **Tested:** register correction, grade change.

## A09 Security logging and monitoring failures

- Logged and **Tested:**
  - changes to every table except high-volume ones (bus positions, notifications, rate-limit counters);
  - every opening of counsellor notes;
  - every audit-log search;
  - signing out a device.
- Not yet:
  - alerts to a person when something suspicious happens. GUESS for Stage 5: an admin dashboard tile.
  - automatic audit-log retention. It is manual for now. The retention period is an owner and attorney decision.
- Free-tier Supabase keeps its own platform logs only for a short time.

## A10 Server-side request forgery

The server makes no requests to addresses supplied by users. No Edge Functions exist yet. When they are added (Stage 4 onwards), they will only call fixed addresses.

- Stage 6 update, saved copies on the phone:
  - For offline use, the app keeps the last answers from the server in the phone's browser storage (`localStorage`). There are at most 60, each for at most 7 days. They belong to the person signed in, are wiped on sign-out (including the automatic sign-out after inactivity), and other people's copies are wiped when someone signs in.
  - School-wide lists (People, Fees overview, Alerts), the Ministry views and counsellor notes are never kept.
  - Owner decision update (7 Dec 2026): **the copies are now encrypted**, with AES-GCM 256 and a non-extractable key made by the browser's Web Crypto, kept in IndexedDB.
    - Storage names are one-way fingerprints.
    - Sign-out deletes the copies and the key.
    - Tested: no names or ids are readable in storage; a changed copy is refused; after sign-out, a copy taken earlier cannot be read.
  - What this does not cover:
    - someone using the unlocked, signed-in app, who sees what the app shows;
    - malicious code running inside the app itself (the CSP and the absence of third-party scripts are the defence there);
    - the driver's unsent taps (pupil id, event, time), which are kept unencrypted until sent.
  - "Shared computer, don't save" keeps the sign-in in the tab only (sessionStorage) and saves no copies (tested).
  - Attorney to confirm these rules.

## Known limitations (to fix or accept before real data)

1. **Ministry figures by different groupings.**
   - The problem: the Ministry can choose to group by school, by parish or by region. If a parish has one small, hidden school and other schools that are shown, the parish total minus the shown schools reveals the hidden one.
   - The options: only allow one grouping level per Ministry user, or hide across groupings. Decision needed; see the notes.
2. **The project owner can decrypt counsellor notes** (see A02).
3. **No per-account sign-in lockout on the free plan** (see A07). Accepted for the pilot only. Per-IP rate limit, strong passwords, authenticator codes and our own per-person limits on changes instead. **A paid Supabase plan is needed before rollout beyond the pilot schools.**
4. **Auth settings on the hosted project are manual** (see A05).
5. **Only 45 of the 101 planned server functions exist.** The rest arrive with their features: invitations and account creation in Stage 4; homework, notices, calendar, fees and school set-up in Stage 5. Each gets tests in the same way.
6. **Tested locally, not on a hosted project.** HTTPS, the hosted dashboard settings and the hosted network were not tested.
7. **Absence-note photos (switched off for every school; owner decision of 7 Dec 2026).** Uploads are refused unless photos are on (tested). They can only be switched on after the attorney's sign-off is recorded, and then only by that school's admin, school by school (tested). **Also:** absence-note photos are protected by their link to the note. The path check means one school cannot reach another's files. But inside a school, the file rule is wider than the note rule. To tighten in Stage 5.
8. **The linter (`supabase db lint`) reports 15 "marked STABLE (or IMMUTABLE) but calls a VOLATILE function" warnings.** They come from the error helper `private.fail` being called inside read-only functions. They are harmless (raising an error is allowed there), but they are listed here for the reviewer. It also notes that `start_trip` does not use its `p_client_event_id`. That is safe: a repeated start returns the same trip (tested in file 07). The linter's one "error", on the nightly purge job, is a false alarm. The job was run and tested (file 06).
9. **No independent review or penetration test yet.** This is required by the "Before real data" gate.

## Owner decisions of 7 December 2026: security notes

- **Live bus map.**
  - Parents see their own child's bus only, only while the trip is active (read rule and server function, both tested).
  - The map pictures come from `tile.openstreetmap.org`, the one outside address added to the security policy (`img-src` only; no scripts).
  - Those requests reveal the map area being viewed and the phone's internet address to OpenStreetMap. They send the app's address only (`referrerPolicy="origin"`), never the page, the child or the person. Attorney to confirm.
  - For more than light use, OpenStreetMap's tile rules require another provider. [Owner to fill in: map tile provider for scale]
- **Marks release.** Students and parents can read marks only for released assessments (read rule, tested). The release is audited.
- **Grading scale and incident types.** These are school settings tables. Only the school admin changes them, through server functions; every change is in the audit log.
- **Voiding payments.** The admin only, with a reason. The reason goes in the audit log, and the principal is notified (tested).
- **Bug fixed.** The driver's position and the "broadcast seen" receipt were never sent, because the database library sends a request only when its result is used. Both now send, and are tested. No other call in the app had this pattern (checked by search).


## Owner answers of 7 December 2026 (round 2): security notes

What is described here is tested on the local copy with demo data, unless it says otherwise. That does not make the app secure; an independent review is still required before real data.

- **Authenticator code required for admins, the Ministry and teachers.** Enforced by the database, not just the screens: a teacher's sign-in without the code reads no pupil records and cannot change anything (tested in pgTAP file 13 and the API suite, through real HTTP).
- **Drivers: once per phone, remembered 30 days.**
  - After the code, the phone gets a random 256-bit secret. The server keeps only its SHA-256 fingerprint, never the secret (tested).
  - At the next sign-in on that phone, the app sends the secret; the server ties that one sign-in to the remembered phone. A made-up, expired, forgotten or someone else's secret is refused (tested). Tries are limited to 10 an hour.
  - At most 5 phones per driver. Remembering a phone is audited.
  - **Weakness:** the secret is kept in the phone's browser storage, not encrypted. Someone who copies it from an unlocked phone, and also knows the password, could sign in as the driver for up to 30 days. "Sign out everywhere" and "Forget remembered phones" end that. Not used on a computer ticked "Shared computer". Attorney or reviewer to confirm this is acceptable.
- **Our own rate limits.** Every request that changes something passes a check in the database first (PostgREST's pre-request hook, `api_guard.pre_request`): at most 120 changes a minute per person (or per internet address before sign-in; GUESS, to adjust after the pilot), plus tighter limits on some functions, e.g. SOS 5 per 10 minutes, voiding 20 a day. Tested in pgTAP and by 125 real HTTP calls. Read-only requests are not limited by us; the free plan's own protection applies.
- **Sign-out times.** Admins 15 minutes, teachers 30, drivers 30 (never while their route is running; with no signal the driver is kept signed in), students 24 hours, families 7 days. Set by the server per school.
- **Lock-screen alerts (web push): built, switched off.** The browser holds only the public key. The private key goes in Supabase's Edge Function secrets only. The alert text is generic ("You have a new alert"), never names or details. The webhook needs a shared secret. Not tested end to end (needs real keys and a hosted project). Attorney to confirm the wording.
- **WhatsApp links.** These only open WhatsApp on the person's own phone with text they can read and change; nothing is sent by the app, and no WhatsApp service or account is used. Once sent, the message is under WhatsApp's terms, not ours. Attorney to confirm staff may use it for school notices.
- **Dependabot.** Configuration added (`.github/dependabot.yml`). The alerts themselves must be switched on by the repository owner in GitHub settings (this session could not do it).

## Stage 7 (deployment, backups): security notes

- **Automatic checks on GitHub** (`.github/workflows/scholarhelm.yml`).
  - They use no secrets, and have read-only access to the code.
  - They start a throwaway local Supabase inside GitHub's machine, with demo data only.
  - They fail the build if a secret key name (`service_role` or `sb_secret_`) appears anywhere in the built app.
  - They run the package audit, the database, API and browser tests, and the accessibility checks.
  - Not run on GitHub yet from this session: the first push of the workflow file starts them. The same steps were run here and passed.
- **Deployment checker** (`scripts/check-deployment.mjs`).
  - It checks from the outside: headers, `http` to `https`, links to screens, no secret or non-public key in the code, that a stranger reads nothing from 11 tables, server functions refused, and public sign-up off.
  - Tested against Cloudflare's local runner. A deliberately broken copy failed as it should.
  - It does not replace a security review.
- **Backups** (`scripts/backup.sh`).
  - They are made on the owner's computer and encrypted with AES-256-CBC, using a passphrase stretched 600,000 times (openssl PBKDF2). The file is never readable without the passphrase (tested).
  - **Weakness:** `openssl enc` does not detect deliberate tampering with the file. A changed file usually fails to restore, but not always. Keep backups where only you can change them.
  - Backups are excluded from git.
  - Restore works only into an empty project, and refuses otherwise (tested).
  - Attorney to confirm where backups may be kept and for how long.
- **Lost authenticator phone.** The owner's SQL steps (`docs/stage-7/ROLLOUT-PLAN.md`) remove the code, forget remembered driver phones, sign the person out everywhere, and record it in the audit log. Tested locally in a rollback.
- **Cloudflare Pages access.** The GitHub connection should be limited to this one repository (`DEPLOY.md`, step 2.3). The website holds only public values.
