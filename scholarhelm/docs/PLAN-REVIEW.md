# Review of the build plan (`docs/PHASES.md`)

Written 15 December 2026 by an independent reviewer, as the owner's pasted standard asks ("Have a separate reviewer check the plan against my requests and the security rules below. Fix what it finds before building anything", `docs/SPEC.md:399`). Nothing in `PHASES.md` or the code was changed for this review.

Checked against: `docs/SPEC.md` (especially section 36 and the owner's look complaints at `SPEC.md:321`, `:329`, `:353`), `docs/OWNER-DECISIONS.md`, `docs/GAP-ANALYSIS.md`, `docs/THREAT-MODEL.md`, `docs/PERMISSIONS.md`, `docs/UI.md`, `docs/ARCHITECTURE.md`, `docs/API.md`, and spot checks of the code (`app/vite.config.ts`, `app/package.json`, `supabase/config.jsonc`, `supabase/migrations/`).

Severity:
- **Must fix:** the plan is wrong, cannot be built as written, breaks an owner decision, or leaves a gap uncovered. Fix in `PHASES.md` before any building starts.
- **Should fix:** the plan works but is weaker than the standard, vague, or likely to cause rework.
- **Note:** worth knowing; no change strictly needed.

---

## A. The look (step 2) and the owner's main complaint

**1. Must fix. Step 2 brings back colour, gradients and scenery that the owner rejected, and breaks decision 51 without asking.**
- Problem: the time-of-day sky header ("soft sunrise ... daylight, then dusk"), Jamaican landscape lines (mountains, coast, palm) and a per-school accent colour taken from the crest all add colour and gradients. On 14 December the owner said "too much color is going on ... let it not look AI" and asked for a "more neutral" look; decision 51 is "Neutral ... Colour only for status ... No gradients". Decision 52 (one green accent) is replaced by per-school accents with no owner question. Palm trees and mountains are also the kind of stock "Jamaica" imagery that easily reads as clip-art or AI-made, which is the exact complaint.
- Evidence: `PHASES.md:77`, `:80-81`; `OWNER-DECISIONS.md:89-90`; `SPEC.md:321`, `:329`.
- Fix: do not build these until the owner picks a direction (see item 2). In `PHASES.md` step 2, add a line "Changes decisions 51 and 52: owner to approve", and add both to the open questions in `OWNER-DECISIONS.md` with a default. Suggested default that respects decision 51: keep the neutral base; the school accent replaces the green **only** on the crest chip, the primary button and the active tab (one colour, no gradient); the time-of-day header is a single flat tint behind the greeting, switched off by default until the owner approves.

**2. Must fix. Step 2 is not concrete enough to fix "looks plain" and has no owner check, so it risks a 17th rejected remodel.**
- Problem: step 2 lists ideas, not a design. It names no reference apps (open question 2 is still unanswered, and V12's "Apple apps plus X" default is what the owner called "like shit"), no type scale, no spacing rhythm, no card or list anatomy, no rule on how much goes on one screen, and no before-and-after. Every acceptance test is mechanical (token lint, contrast, side bar at 1440 px), so step 2 can pass every test while the owner still hates it. There is no point where the owner says yes before all eight screens are redone.
- Evidence: `PHASES.md:72-120`; `OWNER-DECISIONS.md:129`; `SPEC.md:329` ("Everything is clustered ... clumped up together"), `:353` ("something more eye catching instead of that simple looking website"); `docs/design/V12-MAKEOVER.md:5-9`.
- Fix: split step 2 into 2a and 2b.
  - **2a (free, about one day):** three different directions for the same two screens (sign-in and parent Home at 390 px, Day and Night), drawn with real tokens in the demo file, each naming its references. For example: (A) "calm cards": Apple Fitness or Health summary, one large number per card, generous white space; (B) "bold banking": Revolut or Monzo style, a strong hero card in the school colour, then quiet lists; (C) "friendly learning": Duolingo or Headspace style, rounded shapes and one illustration per empty state. The owner picks one; it is recorded in `OWNER-DECISIONS.md`.
  - **2b:** roll the chosen direction out, with these written into the plan: a type scale (for example 34, 28, 22, 17, 15, 13 px with two weights per screen), an 8 px spacing grid with 20 px phone gutters (UI.md gap 4), card radius and elevation tokens, one icon set (the existing `lucide-react`), a Home rule such as "one hero card and at most four groups above the fold on a 390 px phone", and the motion list already in the plan.
  - Owner check after sign-in and Home are done, before the other six screens.
  - Add acceptance items: `design › owner approved direction recorded` (a row in `OWNER-DECISIONS.md`), `design › before and after pictures for every redesigned screen` (in the step 1 report page), `design › home above the fold has at most one hero and four groups`.

**3. Should fix. The Higgsfield numbers are unverified and the welcome video works against "fast on low data".**
- Problem: "60 credits ... about 4 short videos or 40 images" is stated as fact with no source. A 1.5 MB video on the first screen costs data for families on cheap Android phones and pre-paid data; if it is precached by the service worker, every install downloads it. AI people or scenery are also the most likely thing to look "AI".
- Evidence: `PHASES.md:21`, `:83-85`; `SPEC.md:353`, `:566`; `OWNER-DECISIONS.md:128`.
- Fix: mark the credit figures "GUESS" and say they will be checked with Higgsfield's own cost estimate before any spend. Say the video is never precached, loads only after the first screen is usable, and is skipped under reduce motion, Save-Data and the app's lite mode. Prefer abstract textures over people. Add `design › welcome video not precached and skipped in lite mode`.

**4. Should fix. Step 2 does not say the "Demo data - not real" label survives the redesign.**
- Problem: decision 5 requires the label on every screen. A new top bar and side bar could drop or hide it, and no test checks it.
- Evidence: `OWNER-DECISIONS.md:18`; `app/src/shell/DemoBanner.tsx:1`; `PHASES.md:111-120`.
- Fix: add to the step 1 audit: `audit-all › demo label on every screen`.

**5. Should fix. Crest and accent depend on work that comes later, and on a database field nobody has planned.**
- Problem: step 2 shows each school's crest and accent, but crest upload and the colour setting are built in step 4, and crest upload safety (no SVG) is in step 3. There is no `accent` field in the database today. The 4.5:1 test is a unit test of a browser function only, so an admin could send any colour straight to the server.
- Evidence: `PHASES.md:76-77`, `:113`, `:163`, `:215`; `GAP-ANALYSIS.md:30`.
- Fix: in step 2, add demo crests as PNG files for the three demo schools and a server function `set_school_brand(school, crest_path, accent)` that rejects any accent that fails 4.5:1 against white and black text. Add pgTAP `brand › server refuses low-contrast accent`. Step 4 then only adds the upload screen.

**6. Should fix. Some design gaps from UI.md are not in any step.**
- Problem: leftover glass blur and refraction (`UI.md:125`, battery cost on older Android phones), the 16 px versus 20 px gutter (`UI.md:119`), and "add stages to an older SBA" (`UI.md:126`) are not covered.
- Fix: add glass removal and the 20 px gutter to step 2 small fixes; add "add a stage to an existing SBA" to step 4 with `sba › teacher adds stage to existing sba`, or list it under "not in this plan" with a reason.

## B. Step 1 (the check script)

**7. Must fix. Step 1 cannot pass its own tests, because the fixes it would need come later.**
- Problem: the plan says each part must pass all its tests before the next starts. Step 1's `tap targets 44px` will fail on the 32 px Report button, which is only fixed in step 2. Night contrast and 1440 px have never been tested and may also fail. The owner's standard forbids skipping or weakening tests.
- Evidence: `PHASES.md:6`, `:55`, `:107`; `GAP-ANALYSIS.md:14`; `SPEC.md:498-499` (never skip, weaken or delete a test).
- Fix: either move the small fixes (Report button, any Night contrast fault the first run finds) into step 1, or say step 1 ends when the script runs and every failure is listed with the step that fixes it, and that those tests become blocking from step 2 onwards. Write which one in `PHASES.md`.

**8. Must fix. Phone width 375 px is missing.**
- Problem: the standard says 375 to 390 px. The plan checks 390 px only. The gap analysis asks for both.
- Evidence: `SPEC.md:434`; `GAP-ANALYSIS.md:11`; `PHASES.md:31`.
- Fix: run the audit at 375 px as well (it is the narrowest, so it finds the sideways-scroll faults). Add `audit-all › every screen › small phone day` and `... night`.

**9. Must fix. Keyboard-only use and screen-reader labels are in the standard and the gap list, but in no step.**
- Evidence: `SPEC.md:438-439` ("Everything works with only a keyboard. Screen-reader labels everywhere"); `GAP-ANALYSIS.md:18-19` (D8, D9 Partly).
- Fix: add to step 1 `journeys › sign in and take the register with keyboard only` and `journeys › parent reads marks with keyboard only`, plus `audit-all › every button and link has a name` (axe covers some, not all). List "a person tries VoiceOver and TalkBack" in step 5 as a human check, since it cannot be automated.

**10. Should fix. Some checks in step 1 have no test name.**
- Problem: "no console errors" and "visible keyboard focus" are listed as checks but have no exact test name, and the standard asks for exact names.
- Evidence: `PHASES.md:35`, `:40`, `:49-60`.
- Fix: add `audit-all › no console errors` and `audit-all › keyboard focus visible`. Also make phone, computer, Day and Night Playwright **projects** rather than test titles, so each check runs in all four and the report shows, for example, "contrast AA (computer night)".

**11. Should fix. "Open in under 1.5 s on a mid-range phone profile" is not defined well enough to be stable.**
- Problem: the result depends on CPU slow-down, network, warm or cold cache and the local database. Without a definition it will be flaky in CI or quietly loosened.
- Evidence: `PHASES.md:41`, `:58`.
- Fix: define it: Chromium only, CPU slowed 4 times and "Fast 3G" network through the DevTools protocol, time from navigation start to a `data-ready` marker each screen sets, median of three runs, warm service worker. Record the number per screen in the report even when it passes.

**12. Should fix. "90% of core server code covered" is not measurable with what the plan installs.**
- Problem: "listing every server function and the tests that call it" measures whether a function is called, not 90% of its code. Reporting that as "90% coverage" would break the honesty rule.
- Evidence: `PHASES.md:42-47`; `GAP-ANALYSIS.md:87` (T15); `API.md:184`.
- Fix: add `@vitest/coverage-v8` (pinned) for the app, and use the `plpgsql_check` extension's profiler (it ships with the Supabase Postgres image and reports statement coverage per function) for SQL. Name the test `coverage › core sql functions at least 90% of statements`. Until then, report the number as "functions called", not "coverage".

**13. Should fix. Two "lint" tests need a tool the project does not have.**
- Problem: `tokens are the only source of colour` and `no hard-coded strings in screens` are called lint checks, but there is no ESLint in `app/package.json`.
- Evidence: `PHASES.md:112`, `:229`; `app/package.json`.
- Fix: write both as small Node scripts in `app/scripts/` (search for `#hex`, `rgb(` and `hsl(` outside the tokens file; search JSX text nodes outside `t()`), so no new packages are needed. Say so in the plan.

**14. Note. gitleaks will flag the demo password and demo authenticator key.** These are in `README.md` and `supabase/seed/demo.sql` on purpose (`GAP-ANALYSIS.md:39`). Add a `.gitleaks.toml` allow-list naming exactly those two values, and scan the whole history, not just the working copy (`GAP-ANALYSIS.md:88`).

**15. Note. The report page `docs/checks/latest.html` will be large.** Several hundred screenshots in one HTML file, committed every round, will bloat the repository. Keep the pictures as a CI artifact or one published page, and commit only the tick-and-cross table.

## C. Step 3 (security): things that are wrong or cannot be built as written

**16. Must fix. A per-account lockout "built in the database (free)" cannot be enforced on Supabase's free plan.**
- Problem: password sign-in goes straight to Supabase Auth (`/auth/v1/token`), which anyone can call with the public key. The only database hook that sees failed passwords is the "Password verification attempt" hook, which needs the Teams or Enterprise plan; the repo's own migration says so. A check the app calls first can be skipped by an attacker calling Supabase directly.
- Evidence: `PHASES.md:147`, `:180`; `supabase/migrations/20261207002000_home_screens_and_sign_in.sql:385-396`; `THREAT-MODEL.md:29`.
- Fix: rewrite the item as: (a) turn on Supabase's CAPTCHA protection with Cloudflare Turnstile (free on both sides) for sign-in, reset and code checks, which slows guessing spread across many addresses; (b) keep the per-address limits; (c) keep the hook ready for a paid plan; (d) record in `OWNER-DECISIONS.md` that true per-account lockout needs a paid plan, with the price, as an owner question. Rename the test to `lockout › sign-in needs captcha` (API test that a token request without a valid Turnstile answer is refused). Do not use a hard account lock in any case: anyone who knows a parent's email could lock them out; use growing delays instead.

**17. Must fix. The phone PIN is not designed: where the hash lives, what the PIN actually unlocks, and how it works offline are all missing.**
- Problem: the plan says the PIN is "checked on the server and stored as a slow hash" and "never leaves the phone in plain form". These conflict: if the server checks it, something PIN-derived must be sent. Hashing a 6-digit PIN in the browser before sending does not help (a million guesses is quick), so the browser hash would simply become the PIN. Postgres on Supabase has bcrypt (`pgcrypto`) but no Argon2id or scrypt, so "slow hash" needs an Edge Function. The plan also does not say what the PIN protects (the Supabase refresh token in browser storage? the encrypted offline copies?), how it relates to Face ID (either, or both?), what happens with no signal, or how "5 wrong PINs" is counted if the phone is offline. A PIN that only hides the screen while the refresh token sits readable in storage is a UI lock, not a security control.
- Evidence: `PHASES.md:140-145`, `:177-179`; `GAP-ANALYSIS.md:48-50` (S11 to S13); `ARCHITECTURE.md:150-152`; `app/src/lib/vault.ts`.
- Fix: write the design into step 3 before building. A design that works on the free plan:
  1. Setting a PIN needs a fresh sign-in. The phone makes a non-extractable device key (WebCrypto, in IndexedDB) and registers its public key with a new Edge Function `pin`, reusing the `private.trusted_phones` table.
  2. The Edge Function stores the PIN as scrypt (Deno's built-in `node:crypto`, so no new package; for example N=2^16, r=8, p=1) or Argon2id, plus a random 256-bit wrapping key. Neither is readable from the browser.
  3. The phone encrypts its Supabase refresh token and the offline-copy key with that wrapping key, then forgets the wrapping key.
  4. Unlock: the phone sends the PIN over HTTPS (like a password) with a signature from the device key. If both are right, the function returns the wrapping key; the phone decrypts the refresh token and continues. Face ID or fingerprint is a passkey sign-in, which is an alternative to the PIN, not an extra step.
  5. Wrong PINs are counted on the server per device. On the fifth, the function deletes the wrapping key and signs out that session, so the phone needs the password.
  6. Offline: the app cannot unlock until it has signal. Say so on the screen. (If offline unlock is wanted, it needs PBKDF2-SHA-256 with 600,000 rounds in the browser, and it protects only the offline copies; a 6-digit PIN cannot stop an offline attack on its own, so this should stay off.)
  - Rename `pin › pin hash never sent in plain` (which cannot be tested as worded) to `pin › stored only as a slow hash on the server`, `pin › wrong device key refused`, `pin › refresh token unreadable without pin` and `pin › fifth wrong pin ends the session on the server`.

**18. Must fix. "CSP with nonces in a meta tag, so it works on any host" is technically wrong.**
- Problem: a nonce must be new for every page load. A static host (Cloudflare Pages) serves the same HTML file to everyone, so a nonce written at build time is a fixed string and protects nothing. A `<meta>` CSP also cannot carry `frame-ancestors`, `report-to` or `sandbox`, so moving the policy out of the header weakens it. The gap analysis already notes nonces are not needed because the app has no inline script.
- Evidence: `PHASES.md:167-169`, `:192`; `GAP-ANALYSIS.md:54`; `app/vite.config.ts:53-66`; `THREAT-MODEL.md:32`.
- Fix: keep the header in `_headers` as the main policy (it already uses `script-src 'self'` and a hash). **Add** a `<meta>` copy as a fallback for other hosts, without `frame-ancestors`. Add `require-trusted-types-for 'script'; trusted-types default` and a tiny default policy that refuses HTML strings. Only if the owner wants real nonces later, inject them per request with a Cloudflare Pages Function (free tier, 100,000 requests a day). Rename `csp › no inline script without nonce` to `csp › no inline script or style outside the hash list` and add `csp › header and meta policies match`. Note that Trusted Types is enforced only in Chromium-based browsers, so the test runs in Chromium.

**19. Must fix. Logging every record opened, and the mass-opening alert, cannot be built the way the plan implies.**
- Problem: most reads are plain table reads through PostgREST (`GET`). Postgres has no triggers on `SELECT`, and PostgREST runs `GET` in a read-only transaction, so the existing `api_guard.pre_request` cannot write a log row on a read (that is why it counts changes only). Even if the screens log through a function, an attacker can read the tables directly and leave no trace. "60 students in 10 minutes" is also undefined: a teacher opening one register of 35 pupils twice would trip it, and the admin's People list shows the whole school at once.
- Evidence: `PHASES.md:157-159`, `:186-187`; `API.md:10`; `THREAT-MODEL.md:36`; `PERMISSIONS.md:134`.
- Fix: define "opening a record" as opening one student's detail (marks, attendance, incidents or profile for that student). Serve those through `open_student_record(student)` called by `POST` (so it can write), which logs the opening and counts per person, and **remove direct `SELECT` on the detail tables** for browser roles so the function is the only way in (lists keep their own functions with row caps). Then the 60-in-10-minutes rule is meaningful. Send the alert to the school admin **and** the platform owner (the admin could be the one scraping; `GAP-ANALYSIS.md:63` says "admin and owner"). Add `audit › direct table read of marks refused`.

**20. Must fix. Read rate limits (S20) and a request size limit (S21) are in no step.**
- Evidence: `GAP-ANALYSIS.md:57-58` (S20, S21 Partly); `THREAT-MODEL.md:36`, `:53`; `PHASES.md` step 3 has neither.
- Fix: in step 3, count reads per person inside the list and record functions from item 19 (they run in a writable transaction), with a cap such as 600 a minute, and test `rate › bulk reads limited`. For body size, set a Cloudflare limit only if traffic goes through Cloudflare; otherwise check sizes inside each function and use Supabase's own limits, and say so. Test `size › oversized request refused`.

**21. Must fix. Server uploads checks need a real design; Supabase Storage cannot inspect or re-encode a file as it is uploaded.**
- Problem: uploads go straight into Storage; there is no server step before the file is saved, and Supabase's image transformations are a paid feature. The plan does not say where the check runs.
- Evidence: `PHASES.md:160-165`, `:188-190`; `GAP-ANALYSIS.md:59`; `THREAT-MODEL.md:34`; `supabase/migrations/20261207001800_ministry_storage_jobs.sql:132`, `:156-175`.
- Fix: write in the plan: uploads go to a private "inbox" bucket nobody can read. A free Edge Function (called by the app after upload, or by a database webhook on `storage.objects`) checks the file's first bytes (not the stated type), decodes and re-encodes images to JPEG or PNG with a pinned WASM image library, caps size (for example 2 megapixels and 2 MB, since the free Edge Function has a 2-second CPU limit), and parses PDFs with a pinned PDF library to refuse `/JavaScript`, `/JS`, `/Launch`, `/OpenAction`, `/AA`, `/EmbeddedFile`, `/RichMedia` and `/XFA`, including inside compressed object streams (a plain text search misses these). Only then is the file copied to the real bucket. Add `upload › wrong magic bytes refused`, `upload › pdf with embedded file refused`, `upload › direct upload to real bucket refused` (pgTAP storage policy) and `upload › oversized image refused`.

**22. Must fix. "Fresh code before sensitive actions" has no mechanism and no server check, and two of its tests refer to things that do not exist yet.**
- Problem: the plan does not say what the fresh code is for each role or how the server knows it is fresh. Teachers and admins can re-enter the authenticator code; families have no authenticator, and Supabase's emailed re-check needs an email service, which the hosted project does not have (decision 62). The exports and downloads the test names (`reauth › export needs fresh code`, `csv › formula cells neutralised`) are not built in any step: the gap analysis says no export exists, and the import comes in step 4.
- Evidence: `PHASES.md:149-152`, `:182-183`, `:191`, `:214`; `GAP-ANALYSIS.md:60`, `:61`; `OWNER-DECISIONS.md:105`; `supabase/config.jsonc:270`.
- Fix: write the list of actions (password, email, PIN, sign-in methods, school settings, people import, any export) and, for each role, the proof: staff re-enter the authenticator code; families re-enter the password or use the passkey. Each server function checks the sign-in time in the token's `amr` claim is under 5 minutes old and refuses with `reauth_required` otherwise; test that in pgTAP (`reauth › settings function refuses stale sign-in`). Turn on `secure_password_change` once an email service exists, and say so. Either add a named export to the plan (for example "class marks as CSV" for teachers, "people list as CSV" for admins) or move the export and formula tests to step 4 next to the import.

**23. Must fix. Shorter family sessions and a 5-minute app lock change owner decisions without asking.**
- Problem: "families' 7-day session shortened to 3 days" changes decision 22, which the owner made on 7 December. "App locks after 5 minutes away" is a new rule for every role, and would make teachers unlock many times during a lesson. Also, Supabase's own inactivity timeout is a paid feature (commented out in `config.jsonc`), so on the free plan these limits are enforced by the app, not the server, which the plan should say.
- Evidence: `PHASES.md:153-156`, `:184`; `OWNER-DECISIONS.md:40`; `supabase/config.jsonc:340-342`; `app/src/shell/IdleWatcher.tsx`.
- Fix: put both in `OWNER-DECISIONS.md` as open questions with defaults (suggested: keep 7 days for families but require PIN or Face ID after 5 minutes away on phones only; no lock on computers beyond decision 22). Say in the threat model that, on the free plan, the refresh token stays valid on the server and only the app enforces the time.

**24. Must fix. Password rules can only be enforced in the app; the plan's tests suggest otherwise.**
- Problem: Supabase's free plan can enforce the 15-character minimum, but not a common-password list (the leaked-password check is a paid feature) or "not your name or school". Someone can set a password by calling Supabase directly and skip the app check. The plan's tests (`auth › common password refused`, `auth › own name in password refused`) do not say they are app-only, and the school name and school code are not tested at all.
- Evidence: `PHASES.md:135-139`, `:173-176`; `GAP-ANALYSIS.md:43-45` (S6 to S8); `supabase/config.jsonc:215`.
- Fix: set `minimum_password_length` to 15 in `config.jsonc` and the hosted dashboard, with `auth › server refuses 14-character password` (API test). Mark the common-list and name checks as app checks in the test names and the threat model. Add `auth › school name or code in password refused`. Record that bcrypt (Supabase's own) is accepted in place of Argon2id for account passwords (S12), as the gap analysis suggests.

**25. Should fix. Formula-injection rules are incomplete and would break Jamaican phone numbers.**
- Problem: the plan lists `= + - @` only; the threat model also lists tab and carriage return. Refusing any cell starting with `+` on import would refuse every `+1876` phone number.
- Evidence: `PHASES.md:166`, `:226`; `THREAT-MODEL.md:35`; `GAP-ANALYSIS.md:31`.
- Fix: neutralise `= + - @`, tab and carriage return on export by adding a leading `'`. On import, check each column by its own format (phone numbers must match `+1876` followed by seven digits) and refuse formula-looking cells only in free-text columns. Test `admin › import accepts +1876 phone numbers`.

**26. Should fix. Several threat-model gaps have no step.**
- Evidence and fix:
  - Per-account limit on code tries (`THREAT-MODEL.md:30`): covered by Turnstile in item 16; say so.
  - Invite code length and expiry not confirmed (`THREAT-MODEL.md:31`): add `invite › code is at least 8 characters and expires in 7 days` to step 4.
  - Driver "remembered phone" secret in plain storage (`THREAT-MODEL.md:28`): step 4 hides the driver role; also clear that storage key on start-up.
  - Edge Function import not pinned and `react`/`react-dom` listed as runtime packages (S28, `THREAT-MODEL.md:43`, `GAP-ANALYSIS.md:65`): add to step 3 with `packages › every import pinned to an exact version`.
  - `send-push` never tested end to end (T19, `GAP-ANALYSIS.md:91`, `THREAT-MODEL.md:44`): add a Deno test with a fake push service, or list it as out of scope while lock-screen alerts are off.
  - Hosted logs not reviewed (S3, `GAP-ANALYSIS.md:40`): add to step 5.

## D. Step 4 (missing features)

**27. Must fix. "Invite a parent" and "import people" need a way to create sign-in accounts, which the plan does not have.**
- Problem: the app has no public sign-up, and the guardian invite links a child to an **existing** account. Creating a new parent, student or staff account needs the Supabase service key, so it must be an Edge Function (the Stage 2 "staff invites" and "CSV import" functions were never built). The plan's demo ("sign in as that parent with the code") and `admin › invite parent sends code` assume both a new account and a way to send the code. There is no email service (decision 62) and SMS is off (decision 59); invites today go out as a WhatsApp link the staff member sends.
- Evidence: `PHASES.md:212-214`, `:224-226`, `:237-240`; `ARCHITECTURE.md:160`, `:250`; `API.md:60-61`, `:180`; `OWNER-DECISIONS.md:103`, `:105`.
- Fix: add an Edge Function `create_accounts` (admin with fresh code; rate limited; audited) that makes accounts with no password and a one-time set-up code, delivered by the existing WhatsApp link or printed slip. The parent opens the link, enters the code, sets a 15-character password, and is linked. Say how students get their first password (for example a printed slip per class). Rename the test `admin › invite parent creates code and WhatsApp link` and add `invite › new parent sets password with code`.

**28. Should fix. "Hidden roles unreachable" is only true in the screens.**
- Problem: hiding is wording only today: a driver or Ministry account can still sign in, and their server functions still answer. Removing menu items does not make them unreachable.
- Evidence: `UI.md:110`; `PHASES.md:218`, `:230`; `OWNER-DECISIONS.md:32`.
- Fix: add a server switch (for example `private.role_enabled('driver')` returning false) checked by every driver and Ministry function, and test it in pgTAP: `roles › driver functions refused while hidden`.

**29. Should fix. Translation completeness is a "every round" check in the standard, but `t()` arrives only in step 4.**
- Evidence: `SPEC.md:513`; `PHASES.md:217`, `:228-229`.
- Fix: either move the `t()` work to just after step 2 (screens are being touched then anyway, so it costs less), or state that the per-round translation check starts at step 4.

## E. How every step runs, and the plan as a whole

**30. Should fix. Some working rules from the owner's standard are missing from "How every step runs".**
- Evidence and fix:
  - Research official documentation before touching an outside service, and say what could not be checked (`SPEC.md:416`). Add it for Supabase Auth (email codes, CAPTCHA, passkeys), Cloudflare Pages, Turnstile and Higgsfield.
  - Show the owner this plan in plain words, with questions, before building (`SPEC.md:537`). Add it as step 0.
  - End every message with "Preview: <link>" and send screenshots of new screens (`SPEC.md:523`).
  - Re-run the API tests each release (`GAP-ANALYSIS.md:85`); the saved run is from 8 December.

**31. Should fix. "Password first on computers" (D22) is not covered.**
- Problem: step 3 says computer sign-in is "already built", but the gap analysis notes the screen is the same on every device.
- Evidence: `PHASES.md:146`; `GAP-ANALYSIS.md:32`.
- Fix: add "on a computer, the password field shows first; on a phone, Face ID or PIN first" and `auth › computer shows password first`.

**32. Should fix. "What is not in this plan" is missing items.**
- Problem: the instructions require every Not met or Partly item to be in a step or listed here with a reason. Missing: D9 screen-reader trial (needs a person), S12 bcrypt accepted for passwords, S13 PBKDF2 (only if offline PIN unlock is ever turned on), S18 and S19 (no cookies), and per-account lockout on the free plan (item 16).
- Evidence: `PHASES.md:270-273`; `GAP-ANALYSIS.md:19`, `:49-50`, `:55-56`.
- Fix: list each with its reason.

**33. Should fix. Missing acceptance tests for things the plan does promise.**
- Step 2: `ui › school name shown on phones`, `pwa › manifest has no portrait lock`, `design › empty screens show illustration`.
- Step 3: `reauth › school settings needs fresh code`, `reauth › email change needs fresh code`, `session › family signed out after the agreed time`, `pin › setting a pin needs fresh sign-in`, `reset › wrong code five times needs a new code`.
- Step 4: `undo › each undo written to the audit log`.
- Step 5: `release › api tests re-run this release`.

**34. Note. Step 5's hosted test needs care on the free plan.** A free Supabase project pauses after a week unused (`ARCHITECTURE.md:219`), pgTAP must be enabled there, and dashboard settings are not in git (`ARCHITECTURE.md:220`). Add a short script that compares the hosted Auth settings with `config.jsonc` and fails on any difference, as `release › hosted auth settings match config`.

**35. Note. Owner rules checked and kept.** The plan has no em dashes, uses British spelling and "15 December 2026" style dates, keeps four roles, keeps the bus map-only, keeps online fees off with the right future rules, uses only free tools unless the owner approves (gitleaks, Turnstile, Edge Functions, Cloudflare Pages are all free), puts security before real data (`PHASES.md:23`), and uses the "designed to support the Data Protection Act 2020, pending attorney review" wording (`PHASES.md:258`). Gap items D1 to D7, D10 to D21 (apart from those above), S1, S2, S4, S5, S9, S10, S15, S16, S23, S25, S27, T1 to T19 (apart from those above) are covered or correctly out of scope.

---

## Verdict

The plan has the right shape (check script first, look second, security before real data, attackers and a fixer every round) and covers most of the gap list, but it should not be built as written. Step 2, the part the owner cares about most, lists ideas instead of a design, has no point where the owner says yes, and quietly brings back the colour, gradients and scenery they rejected on 14 December, so it risks another rejected remodel; it needs a cheap three-direction choice first and concrete rules after. Step 3 contains five items that are technically wrong or cannot be enforced on Supabase's free plan plus a static host (per-account lockout, nonces in a meta tag, logging reads, server-side upload checks, and an undesigned PIN), and two steps change owner decisions (session length, single green accent) without asking. Step 4's invite and import need an account-creation path that does not exist. Fix the must-fix items (1, 2, 7, 8, 9, 16 to 24, 27) in `PHASES.md` and add the new owner questions to `OWNER-DECISIONS.md`, then building can start.
