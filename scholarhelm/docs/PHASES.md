# Modernisation plan: the build in numbered steps

Written Tuesday 15 December 2026, from the owner's "modernize this app" standard (`docs/SPEC.md`, last section), the gap list in `docs/GAP-ANALYSIS.md` and the owner's decisions in `docs/OWNER-DECISIONS.md`. Revised the same day to fix every item in the independent review, `docs/PLAN-REVIEW.md`. The last section, "Changes after review", says where each review item is handled.

**Owner questions.** Where the plan needs a choice only the owner can make, it says "Owner question Qn". Each one is in the "Open questions" list in `docs/OWNER-DECISIONS.md` with a suggested default. Until the owner answers, the plan uses that default, which is always free and never changes an earlier owner decision.

**How every step runs**
1. **Research first.** Before touching an outside service, read its official documentation and write down in the step's notes what was checked and what could not be checked. This applies to Supabase Auth (emailed codes, CAPTCHA, passkeys, sign-in limits), Supabase Edge Functions and Storage, Cloudflare Pages, Cloudflare Turnstile and Higgsfield.
2. **Builders**, one after another. Each part passes all its tests before the next part starts. No test is ever skipped, weakened or deleted to make a step pass.
3. **Two or three attackers** at the same time:
   - one tries to break security;
   - one tries to reach another family's or another school's data;
   - one asks "does it do what the owner asked, and is it easy to use?"
4. **One fixer.** It gets every finding in full. For each finding it reproduces it, fixes the cause, and adds a test that fails before the fix and passes after it.
5. **A release check**, run separately:
   - all tests, including the API tests (`scripts/api-security-test.mjs`) re-run against this release, not the saved run;
   - a table of the owner's requests and whether each is done;
   - a secret scan;
   - the step 1 check script at 375 px, 390 px and 1440 px, in Day and Night;
   - from the end of step 2, the translation check (every string has an English line).
6. I check the result myself, then commit, push and update the preview link.
7. **Every message to the owner** ends with "Preview: <link>" and includes screenshots of any new or changed screen.

Every step ends with `docs/CHANGES-<date>.md`.

**Server-enforced or app-only.** Supabase's free plan and a static host limit what the server can enforce. Every security rule in this plan is marked either **server** (an attacker calling Supabase directly is still stopped) or **app** (the app enforces it, but someone calling Supabase directly could get round it). Test names for app-only rules end in "(app)".

**Higgsfield credits.** The look is made with code and hand-drawn SVG, which cost nothing. Credits are spent only in step 2, only after the owner says yes (Owner question Q34; default: spend nothing, SVG only). If the owner says yes, the cap is **60 credits**. How much 60 credits buys is a GUESS: it is checked with Higgsfield's own cost estimate before any spend, and the figure is written into the step notes.

Steps 1 to 5 are in the order the owner will notice them. Security (step 3) comes before any real data, whatever the order of the others.

---

## Step 0: Show the owner this plan and get approval

**What it covers**
- A short plain-words summary of steps 1 to 5 for the owner: what they will see at the end of each step, and what it costs (nothing, unless they approve a spend).
- The new owner questions (Q28 to Q37 in `docs/OWNER-DECISIONS.md`), each with its suggested default, so they can answer any they care about now.
- A clear statement of what this plan cannot do on the free plan (see "What is not in this plan, and why").

**Acceptance**
- The owner's approval, or their changes, are recorded in `docs/OWNER-DECISIONS.md` with the date.
- No building starts before that.

**Demo script for the owner:** read the summary and reply "go", or say what to change.

---

## Step 1: Check script and test tools (the measuring tape)

**What it covers**
- **One Playwright check script**, `app/e2e/audit-all.spec.ts`. It opens every route in `app/src/App.tsx` for every role, including the academics screens.
- **Six Playwright projects**, so every check runs in each one and the report says, for example, "contrast AA (computer night)":
  - small phone, 375 px, Day and Night (the narrowest, so it finds sideways-scroll faults);
  - phone, 390 px, Day and Night;
  - computer, 1440 px, Day and Night.
  - If a second language is ever added, it gets its own projects too.
- **What the script checks on each screen:**
  - no console errors (any `console.error` or page error fails the screen);
  - no sideways scroll (`scrollWidth` is not wider than the screen);
  - every tap target at least 44 px;
  - input text at least 16 px;
  - contrast at least 4.5:1, using axe;
  - visible keyboard focus on every control;
  - every button and link has a name a screen reader can read (checked directly, because axe covers only some cases);
  - the "Demo data - not real" label is on screen (decision 5), so no later redesign can drop it;
  - how long the screen takes to open (see "Open time" below).
- **Keyboard-only journeys:** sign in and take the register using only Tab, Shift+Tab, Enter and Space; and a parent reads marks the same way.
- **Open time, defined so it is stable:** Chromium only; CPU slowed 4 times and "Fast 3G" network, both through the DevTools protocol; warm service worker; time from navigation start to a `data-ready` marker that each screen sets when its content is shown; median of three runs; limit 1.5 s. The number for every screen is written in the report even when it passes.
- **Coverage, measured honestly:**
  - app code: `@vitest/coverage-v8`, pinned to an exact version;
  - server code: the `plpgsql_check` profiler (it ships with the Supabase Postgres image) gives statement coverage per SQL function;
  - the rule "core server code at least 90% of statements covered" is reported each round. Until the profiler runs, the number is reported as "functions called by a test", never as "coverage".
- **Two small check scripts, no new packages:** `app/scripts/check-tokens.mjs` (no `#hex`, `rgb(` or `hsl(` outside the tokens file) and `app/scripts/check-strings.mjs` (no JSX text outside `t()`; it starts reporting in step 2 and blocks from the end of step 2). The project has no ESLint, so these are plain Node scripts.
- **A real secret scan:** gitleaks, a free tool, pinned to an exact version, over the whole git history, not just the working copy. A `.gitleaks.toml` allow-list names exactly two values: the demo password and the demo authenticator key, which are public on purpose (`README.md`, `supabase/seed/demo.sql`).
- **A syntax check of changed files** on every round, including `node --check` on the demo file's script parts.
- **The report:** `docs/checks/latest.md` is the tick-and-cross table and the open times, committed each round. The screenshots are kept as a CI artifact (and on the preview link), not committed, so the repository does not grow by hundreds of pictures a round.
- **Small fixes, so step 1 can pass its own tests.** Step 1 ends only when every check passes in all six projects. Every fault the first run finds is fixed here with the smallest change (no redesign). Already known:
  - the message Report button grows from 32 px to 44 px (`screens/messages/Messages.tsx:242`);
  - any Night-mode contrast fault, 375 px sideways-scroll fault, missing focus outline or unnamed button the first run finds.
  - Each fix is listed in the report with the screen it was on.

**Acceptance tests (exact names)**
- `audit-all › every screen › small phone day`
- `audit-all › every screen › small phone night`
- `audit-all › every screen › phone day`
- `audit-all › every screen › phone night`
- `audit-all › every screen › computer day`
- `audit-all › every screen › computer night`
- `audit-all › no console errors`
- `audit-all › no sideways scroll`
- `audit-all › tap targets 44px`
- `audit-all › input text 16px`
- `audit-all › contrast AA`
- `audit-all › keyboard focus visible`
- `audit-all › every button and link has a name`
- `audit-all › demo label on every screen`
- `audit-all › open time under 1.5s`
- `journeys › sign in and take the register with keyboard only`
- `journeys › parent reads marks with keyboard only`
- `ui › report button 44px`
- `coverage › app code measured` (vitest coverage runs and the number is in the report)
- `coverage › core sql functions at least 90% of statements` (`school_setup_problems` gets its test)
- `secret-scan › repository and history clean`

The `audit-all` tests run in each of the six projects.

**Help pages:** none for families. A short `docs/CHECKS.md` for the owner on how to read the results.

**Demo script for the owner**
1. Open `docs/checks/latest.md` (or the report on the preview link).
2. It shows every screen, small phone, phone and computer, Day and Night, each with a tick or a cross and its open time.

---

## Step 2: The new look (what the owner sees first)

The owner said it "still looks like" a plain website, and on 14 December that there was "too much color" and it should not "look AI". So this step first lets them choose a direction cheaply (2a), then rolls it out with written rules (2b), with their check part-way through.

**Decisions 51 and 52 stay unless the owner changes them.** The default is neutral (white or true black, greys, thin lines, colour only for status, no gradients) with one green accent for main actions. Anything that would change decision 51 or 52 is shown to the owner as an option and is used only if they say yes:
- a school colour taken from the crest (changes decision 52): Owner question Q29;
- a time-of-day tint behind the Home greeting, and Jamaican landscape lines (changes decision 51): Owner question Q30.

### Step 2a: Choose a direction (free, about one day)

**What it covers**
- Three different directions for the same two screens, **Home** (parent) and **Timetable**, at 390 px, in Day and Night. They are drawn with the real design tokens as a static page on the preview link, not in the app.
- All three keep decisions 51 and 52 (neutral, one green accent, no gradients), so the choice is about layout, type, shape and density, not colour. Each names its reference apps:
  - **A. Calm cards** (the default): like Apple Health and Apple Fitness summaries. One large number per card, generous white space, quiet lists.
  - **B. Bold summary**: like Revolut and Monzo. One strong hero card at the top (ink on white in Day, white on black in Night, with the green accent), then plain lists.
  - **C. Friendly learning**: like Duolingo and Headspace. Rounder shapes, bigger friendly headings, one hand-drawn SVG illustration per empty state.
- One extra picture of Home in direction A, clearly labelled "Optional, changes your colour decisions", showing a school colour from the demo crest and the time-of-day tint. It is there only so the owner can answer Q29 and Q30 by looking.
- The owner picks one direction (Owner question Q28; default: A). Their choice is recorded in `docs/OWNER-DECISIONS.md` with the date.

**Acceptance**
- `design › owner approved direction recorded` (a dated row in `OWNER-DECISIONS.md`).

### Step 2b: Roll out the chosen direction

**What it covers**
- **Written design rules** (in `docs/UI.md`, used by every screen):
  - **Type scale:** 34, 28, 22, 17, 15 and 13 px; body text 17 px; at most two weights on a screen (regular and semibold). The phone's own font (decision 29).
  - **Spacing:** an 8 px grid (4 px allowed inside small controls); 20 px side gutters on phones, 32 px on computers; 32 px between sections, 16 px inside a card.
  - **Cards and lists:** two corner radius tokens (12 px for rows and controls, 20 px for cards) and two elevation tokens (flat with a thin line, and raised for sheets). List rows at least 52 px tall.
  - **Density:** on a 390 px phone, Home shows at most one hero card and four groups above the fold. At most one main (green) button per screen. At most three numbers in one card.
  - **Icons:** one set only, the existing `lucide-react` line icons. No emoji (decision 54).
- **Design tokens:** one file holds every colour, size, spacing, radius and elevation value, with Day and Night versions. The demo and the real app use the same tokens. Leftover glass blur and refraction are removed (they cost battery on older Android phones).
- **School identity:**
  - Each school's crest is shown in the top bar and on Home. The three demo schools get demo crests as PNG files.
  - The school name shows on phones too, not only from 640 px.
  - A server function `set_school_brand(school, crest_path)` stores the crest. If the owner says yes to a school colour (Q29), it also takes an `accent` and **the server** refuses any colour that fails 4.5:1 against both white and black text. The colour is then used only on the crest chip, the main button and the active tab: one flat colour, no gradient.
  - The upload screen for crests comes in step 4; the upload safety checks come in step 3.
- **Hand-drawn SVG illustrations** for empty screens, such as "No homework" and "All caught up". Simple line drawings in the neutral palette, not stock scenery.
- **Optional extras, off unless the owner says yes:**
  - time-of-day tint and landscape lines (Q30): a single flat tint behind the greeting, no gradient, switched off by default;
  - Higgsfield (Q34, cap 60 credits): abstract textures rather than people or scenery. A welcome loop of 3 to 5 seconds, under 1.5 MB, on the sign-in screen, which is **never precached** by the service worker, loads only after the first screen is usable, and is replaced by a still picture under reduce motion, the phone's Save-Data setting, and the app's lite mode.
- **Motion with meaning:** cards lift when pressed; numbers count up; progress rings and bars draw themselves in; sheets spring open; the tab bar slides smoothly. All of it switches off under reduce motion (decision 57: short and calm).
- **Screen text through `t()`:** every screen redesigned here routes its words through one `t()` function as it is touched, so the translation check can run every round from the end of this step (English only for now).
- **Screens redesigned in this order:**
  1. Home (all four roles), then **owner check**: the owner sees Home in the chosen direction, with before and after pictures, and says yes or what to change before any other screen is redone;
  2. sign-in and role picker;
  3. Timetable;
  4. Grades and report;
  5. SBA, What to study and merit points;
  6. Messages;
  7. Bus map;
  8. School admin overview.
- **Computer layout (1440 px):** a side bar instead of the bottom tabs; two-column Home; wider tables for teachers and admins.
- **Small fixes:**
  - the Apple, Google and "Text me a code" buttons are hidden until they are switched on;
  - portrait lock is removed from the app manifest;
  - 20 px phone gutters everywhere (some screens use 16 px today).

**Acceptance tests**
- `design › owner approved home before other screens` (a dated row in `OWNER-DECISIONS.md`)
- `design › before and after pictures for every redesigned screen` (in the step 1 report)
- `design › home above the fold has at most one hero and four groups` (at 375 px and 390 px)
- `design › tokens are the only source of colour` (`app/scripts/check-tokens.mjs`)
- `design › blur only in the frosted bar and the Liquid Glass` (Checkpoint 2; was "no glass blur left")
- `design › crest shown in top bar`
- `design › computer layout uses side bar at 1440px`
- `design › reduce motion turns animations off`
- `design › empty screens show illustration`
- `design › welcome video not precached and skipped in lite mode` (only if Q34 is yes)
- `design › header tint matches time of day` (only if Q30 is yes)
- `brand › server refuses low-contrast accent` (pgTAP; only if Q29 is yes)
- `design › school accent keeps 4.5:1` (unit test over 50 random crest colours; only if Q29 is yes)
- `ui › school name shown on phones`
- `ui › unavailable sign-in buttons hidden`
- `pwa › manifest has no portrait lock`
- `i18n › every string has an English line`
- `i18n › no hard-coded strings in screens` (`app/scripts/check-strings.mjs`)
- every step 1 test still passes, including `audit-all › demo label on every screen`.

**Help pages:** "Your school's crest" (for school admins; "and colours" only if Q29 is yes).

**Demo script for the owner**
1. Step 2a: open the preview link, look at the three directions on Home and Timetable, and pick one.
2. After Home is done: look at the before and after pictures and say yes or what to change.
3. At the end: sign in as Parent, see your school's crest, switch the phone to dark mode, then open on a computer and see the side bar layout.

---

## Step 3: Locks and keys (security before real data)

Each item says whether it is **server** or **app** enforced. Before building, the design below is checked against Supabase's and Cloudflare's own documentation, and anything that turns out different is written into the step notes and shown to the owner.

**What it covers**

- **Passwords:**
  - at least 15 characters: **server** (`minimum_password_length` set to 15 in `supabase/config.jsonc` and in the hosted dashboard) and app;
  - common passwords refused (a built-in list of the 10,000 most common): **app** only, because Supabase's leaked-password check is a paid feature;
  - the person's own name, the school's name and the school's code refused: **app** only;
  - a Show/Hide button and a Caps Lock warning;
  - `docs/THREAT-MODEL.md` is updated to say which of these are app-only;
  - Supabase stores account passwords with bcrypt. This is accepted in place of Argon2id for account passwords (see "What is not in this plan").
- **Computer sign-in:** on a computer the password field shows first; on a phone, Face ID or the PIN comes first. Teachers and admins still enter an authenticator code at every sign-in (decision 21).
- **Wrong tries (no hard lock):** true per-account lockout cannot be enforced on Supabase's free plan, because password sign-in goes straight to Supabase Auth and the only hook that sees failed passwords needs a paid plan (Owner question Q32). So, on the free plan:
  - **server:** Supabase's CAPTCHA protection with Cloudflare Turnstile (free) on sign-in and password reset requests. This slows guessing spread across many addresses, and also covers the per-account limit on code tries in the threat model. It needs a free Turnstile key from the owner's Cloudflare account (Owner question Q35); until then it is on in local tests (with Cloudflare's published test keys) and off on the hosted project, and the step notes say so;
  - **server:** the existing per-address limits stay;
  - **server:** our own code checks (PIN, set-up codes) count wrong tries per account and add growing delays (for example 1, 2, 4, 8 seconds and so on, up to 15 minutes), and need a new code after five wrong tries;
  - **app:** growing delays after wrong passwords;
  - never a hard account lock, because anyone who knows a parent's email could lock them out;
  - the paid-plan hook stays in the code, ready, but off.
- **Phone PIN (phones only).** Design, written before building:
  1. Setting a PIN needs a fresh sign-in (password, plus authenticator code for staff). The phone makes a device key that cannot be copied out (WebCrypto, kept in IndexedDB) and registers its public key with a new Edge Function `pin`, reusing the `private.trusted_phones` table.
  2. The Edge Function stores the PIN as a scrypt hash (Deno's built-in `node:crypto`, so no new package; for example N=2^16, r=8, p=1) together with a random 256-bit wrapping key. Neither can be read from the browser.
  3. The phone encrypts its Supabase refresh token and the offline-copy key with that wrapping key, then forgets the wrapping key.
  4. To unlock, the phone sends the PIN over HTTPS (like a password) with a signature from the device key. If both are right, the function returns the wrapping key; the phone decrypts the refresh token and carries on.
  5. Wrong PINs are counted on the server, per phone. On the fifth, the function deletes the wrapping key and signs out that session, so the phone needs the password.
  6. Easy PINs such as 123456 and 111111 are refused.
  - **What the PIN protects:** it only reopens a session that was already fully signed in on that phone (including the authenticator code for staff). It protects the refresh token and the offline copies on that phone. It does not replace the password or the authenticator code, and it does nothing on computers.
  - **Face ID or fingerprint:** a passkey sign-in (already built), which is an alternative to the PIN, not an extra step.
  - **No signal:** the app cannot unlock with the PIN until it has signal, and says so on the lock screen. Offline unlock is off (Owner question Q37; default off), because a 6-digit PIN cannot stop an offline attack on its own.
- **Resets:**
  - **server:** a 6-digit emailed code instead of a link (Supabase's code option). This needs an email service (Owner question Q33). It is built and tested locally with the local mail catcher, and stays off on the hosted project until a service is chosen;
  - with no email service, a school admin gives the person a new one-time set-up code in person (the step 4 `create_accounts` function), and that is the reset.
- **Fresh code before sensitive actions.** The proof by role: staff re-enter their authenticator code; families re-enter their password or use their passkey.
  - **server:** our own functions for school settings, people import, any future export, setting a PIN and sign-in method changes check that the latest sign-in time in the token's `amr` claim is under 5 minutes old, and refuse with `reauth_required` otherwise;
  - **app:** password and email changes go straight to Supabase Auth. The app asks for a fresh code first, but the server-side check (`secure_password_change` and secure email change) sends an emailed code, so it is switched on only once an email service exists (Q33). The step notes say so.
  - No export exists today. None is added in this plan unless the owner asks (Owner question Q36); the fresh-code check and the spreadsheet guard are built so any export must use them.
- **Stolen phone and session length:**
  - "Sign out everywhere" in Settings: **server**;
  - session length stays as decision 22 (families 7 days) unless the owner changes it (Owner question Q31). Default: on phones only, the app asks for the PIN or Face ID after 5 minutes away; no extra lock on computers beyond decision 22;
  - on the free plan these time limits are **app** enforced: Supabase's own inactivity timeout is a paid feature, so the refresh token stays valid on the server until it is used or signed out. `docs/THREAT-MODEL.md` is updated to say so;
  - the old driver "remembered phone" secret is cleared from storage on start-up.
- **Records watch (server):**
  - "Opening a record" means opening one student's detail: marks, attendance, incidents or profile for that student;
  - those are served only through `open_student_record(student)`, called by `POST` (so it can write), which logs each opening in the append-only security log and counts per person;
  - direct `SELECT` on the detail tables is removed for browser roles, so the function is the only way in. Lists keep their own functions with row caps. The app's screens and offline copies move to these functions in the same step;
  - an alert goes to the school admin **and** the platform owner when one account opens more than 60 different students' records in 10 minutes (GUESS, change after the pilot). The admin is told too, in case the admin is the one doing it.
- **Read and size limits (server):**
  - reads are counted per person inside the list and record functions, with a cap of 600 a minute (GUESS);
  - request sizes are checked inside each function (text lengths with `private.clean_text`, row caps, file sizes). The app talks to Supabase directly, not through Cloudflare, so there is no edge body limit; Supabase's own limits apply to Auth and Storage, and the step notes say so.
- **Uploads (server):**
  - uploads go to a private "inbox" bucket nobody can read;
  - a free Edge Function (called by the app after upload, or by a database webhook on `storage.objects`) checks the file's first bytes, not the stated type;
  - images are decoded and re-encoded to JPEG or PNG with a pinned WASM image library, with a cap of 2 megapixels and 2 MB (the free Edge Function has a 2-second CPU limit);
  - SVG is refused everywhere, including crests (PNG or JPEG only);
  - PDFs are parsed with a pinned PDF library and refused if they contain `/JavaScript`, `/JS`, `/Launch`, `/OpenAction`, `/AA`, `/EmbeddedFile`, `/RichMedia` or `/XFA`, including inside compressed object streams (a plain text search misses those);
  - only then is the file copied to the real bucket. Browsers cannot upload to the real buckets directly.
- **Homework files:** only the class can open them, not the whole school (server).
- **Web protections:**
  - the Content Security Policy stays a header in `_headers` (Cloudflare Pages) as the main policy, with `script-src 'self'` and the existing hash;
  - a `<meta>` copy is added as a fallback for other hosts (without `frame-ancestors`, which a meta tag cannot carry);
  - Trusted Types: `require-trusted-types-for 'script'; trusted-types default`, with a tiny default policy that refuses HTML strings. It is enforced only in Chromium-based browsers, so its test runs in Chromium;
  - no nonces: a static host serves the same file to everyone, so a build-time nonce would protect nothing, and the app has no inline script. Real per-request nonces would need a Cloudflare Pages Function, only if the owner wants them later.
- **Packages:** the Edge Function imports are pinned to exact versions; `react` and `react-dom` are removed from the runtime list if the build does not use them (it uses Preact).
- **Lock-screen alerts:** `send-push` gets a Deno test with a fake push service, so it is tested end to end before it is ever switched on.

**Acceptance tests**
- `auth › server refuses 14-character password` (API test)
- `auth › password under 15 refused (app)`
- `auth › common password refused (app)`
- `auth › own name in password refused (app)`
- `auth › school name or code in password refused (app)`
- `auth › caps lock warning shown`
- `auth › computer shows password first`
- `lockout › sign-in needs captcha` (API test: a token request without a valid Turnstile answer is refused)
- `lockout › growing delay after wrong codes`
- `pin › easy pins refused`
- `pin › setting a pin needs fresh sign-in`
- `pin › stored only as a slow hash on the server`
- `pin › wrong device key refused`
- `pin › refresh token unreadable without pin`
- `pin › fifth wrong pin ends the session on the server`
- `pin › no signal shows a clear message`
- `reset › emailed code resets password` (local, with the mail catcher)
- `reset › wrong code five times needs a new code`
- `reauth › settings function refuses stale sign-in` (pgTAP)
- `reauth › school settings needs fresh code`
- `reauth › password change asks for fresh code (app)`
- `reauth › email change asks for fresh code (app)`
- `session › sign out everywhere`
- `session › phone asks for pin after 5 minutes away (app)` (or the time the owner picks in Q31)
- `session › family signed out after the agreed time (app)`
- `session › old driver phone secret cleared`
- `audit › record opens logged`
- `audit › direct table read of marks refused`
- `audit › mass opening alerts admin and owner`
- `rate › bulk reads limited`
- `size › oversized request refused`
- `upload › wrong magic bytes refused`
- `upload › svg crest refused`
- `upload › pdf with javascript refused`
- `upload › pdf with embedded file refused`
- `upload › image re-encoded`
- `upload › oversized image refused`
- `upload › direct upload to real bucket refused` (pgTAP storage policy)
- `csp › no inline script or style outside the hash list`
- `csp › header and meta policies match`
- `csp › trusted types enforced` (Chromium)
- `packages › every import pinned to an exact version`
- `push › send-push delivers to a fake push service` (Deno)
- `rls › homework file only for the class` (pgTAP)

**Help pages:**
- "Setting your PIN and Face ID" (including "the PIN needs signal")
- "Forgot your password" (ask your school admin for a new set-up code, until an email service is chosen)
- "If your phone is lost or stolen"

**Demo script for the owner**
1. Try the password "password1234567". It's refused.
2. Set a PIN, close the app and open it again: it asks for Face ID or the PIN, then unlocks.
3. Type a wrong PIN 5 times: it asks for your password.
4. Turn on aeroplane mode and open the app: it says it needs signal to unlock.

---

## Step 4: Things the owner asked for that are still missing

**Status (Wednesday 16 December 2026): built and tested**, apart from what is listed under "Not done" in `docs/CHANGES-2026-12-16.md` (XLSX files are not read, a parent row cannot name a child added in the same file, the 658 area code waits for the owner, and there is no gate security role in the database to switch off). The owner still deploys `create_accounts` and `set-up` (see that file).

**What it covers**
- **Undo mistakes:** teachers can undo a merit point, a study list or an SBA stage given by mistake. Every undo is written to the audit log.
- **Add a stage to an existing SBA**, up to 8 (decision 38).
- **Creating accounts.** There is no public sign-up, and creating a new parent, student or staff account needs the Supabase service key, which never goes in the browser (decision 10). So:
  - a new Edge Function `create_accounts` holds the service key in server settings. Only a school admin with a fresh code can call it; it is rate limited and every call is audited;
  - it makes accounts with no password and a one-time set-up code of at least 8 characters that expires in 7 days and is stored only as a hash;
  - there is no email or SMS service (decisions 59 and 62; Owner question Q33), so the code is shown once on the admin's screen to hand over in person, or printed on a slip. The admin can also send the existing WhatsApp link, which opens the set-up page; the link alone is not enough without the code;
  - the person opens the set-up page, enters the code, sets a 15-character password, and is linked to their school (and, for a parent, their children). Staff then set up their authenticator code at first sign-in;
  - students get a printed slip per class with each student's set-up code;
  - the same function gives a new set-up code when someone forgets their password, until an email service exists.
- **Admin set-up screens:**
  - invite a parent;
  - import students and staff from a spreadsheet, through `create_accounts`;
  - school settings, with the crest upload (and colour, only if Q29 is yes), using the step 2 server function and the step 3 upload checks.
- **Spreadsheet safety (server, in the import function):**
  - each column is checked against its own format. Phone numbers must be `+1876` followed by seven digits, the format the database already uses (schema check 17). (Jamaica's second area code, 658, is to be confirmed with the owner before the pilot.) So `+1876` numbers are accepted, not refused as formulas;
  - only free-text columns refuse cells that look like formulas (starting with `=`, `+`, `-`, `@`, tab or carriage return);
  - the shared export guard (adds a leading `'` to any cell starting with `= + - @`, tab or carriage return) is built and unit-tested now, so any future export (Q36) uses it.
- The parish and school picker in the real app, like the demo (open question 9).
- **Hidden roles switched off on the server:** a switch such as `private.role_enabled('driver')` returns false, and every driver and Ministry function checks it, so those accounts get nothing even if they sign in. Old Ministry, driver and gate screens are removed from menus and code paths. The data stays.
- **Translation:** the `t()` work started in step 2 is finished for any screens not redesigned there. English only for now; Spanish or Patois can be added later without touching screens.

**Acceptance tests**
- `merits › teacher removes own mistake`
- `study › teacher deletes list`
- `sba › teacher unticks stage`
- `sba › teacher adds stage to existing sba`
- `undo › each undo written to the audit log`
- `admin › invite parent shows one-time code to admin`
- `invite › new parent sets password with code`
- `invite › code is at least 8 characters and expires in 7 days`
- `invite › wrong code five times needs a new code`
- `invite › create accounts needs fresh code` (pgTAP or API)
- `admin › import people from csv`
- `admin › import accepts +1876 phone numbers`
- `admin › import refuses formula cells in free-text columns`
- `csv › export guard neutralises formula cells` (unit test)
- `picker › parish then school`
- `roles › driver functions refused while hidden` (pgTAP)
- `roles › ministry functions refused while hidden` (pgTAP)
- `i18n › every string has an English line`
- `i18n › no hard-coded strings in screens`

**Help pages:**
- "Inviting parents" (handing over the set-up code)
- "Importing your students"
- "Undoing a mistake"

**Demo script for the owner**
1. Sign in as School admin.
2. Import the sample spreadsheet.
3. Invite a parent: the set-up code shows on screen.
4. On another phone, open the set-up page, type the code, set a password and see that parent's child.

### Step 4b: every necessary feature (owner, Tuesday 15 December 2026: "add every nessesary feature")

**Status (Wednesday 16 December 2026): built and tested.** The report card has a print view only; a download waits for Q36. Details and test counts: `docs/CHANGES-2026-12-16.md`.

These are the features a school app needs that the demo shows but the real app does not have yet. Each is built in the approved look, with server rules and tests, in the same way as step 4.
- **School calendar:** term dates, holidays, exams, sports day and other events, set by the school admin. It is shown as an iPhone-style month view with a dot on days that have something; tapping a day opens its events. Parents and students see their own school's calendar.
- **Permission slips:** a teacher or admin sends a trip or activity form to a class. Each parent taps Yes or No (with an optional note) for each child. The teacher sees who has answered and who is still waiting, and can send one reminder.
- **Parent and teacher meetings:** the teacher opens time slots and each parent books one. Each slot can only be booked once (server). Both sides see the booking, and either can cancel it.
- **Weekly summary for parents:** every Friday, one card per child with attendance for the week, homework done and due, new marks and merits, and anything that needs the parent. A teacher can also send "how your child is doing" to a parent with one button.
- **Term report card:** the end-of-term report for each child, with subjects, marks, grades, teacher comments and attendance, which parents can view. A print view is included; a PDF download was added in step 4c (owner, 16 December 2026: "whats not done yet do them").
- **Homework hand-in:** a student marks homework as done (and attaches a photo or PDF through the step 3 upload checks). The teacher sees who has handed in.
- **Search:** for staff, find a student or class by name.
- **Primary schools:** check that every feature above works for primary schools (parents, teachers and admin only, with the school's own class names such as "1 Blue").

**Acceptance tests**
- `calendar › admin adds event and families see it`
- `calendar › dot on days with events`
- `consent › parent answers for own child only` (pgTAP)
- `consent › teacher sees who has not answered`
- `meetings › slot booked only once` (pgTAP)
- `meetings › parent books and cancels`
- `summary › weekly card per child`
- `summary › teacher sends progress to parent`
- `report › parent sees released term report only` (pgTAP)
- `handin › student marks done and teacher sees it`
- `handin › attachment goes through upload checks`
- `search › staff find student by name; families cannot` (pgTAP)
- `primary › new features work for primary schools`

### Step 4c: signed permission slips and the rest of the "not done" list (owner, Wednesday 16 December 2026)

Owner: "okay for the permission slips after they click yes or no there needs to be a section for them to sign digitally and whats not done yet do them". Status and test counts: `docs/CHANGES-2026-12-16.md`, "Step 4c".

1. **Signed permission slips.** After Yes or No, a Sign section (draw, typed full name, "I am the parent or guardian of ..."); nothing counts until signed; typed name alone with a keyboard or screen reader; stored on the server with the time and the account; the teacher's list shows each signature; change before the answer-by date only by signing again.

2. **Green calendar dots.** The dot on days with something uses the brand green token (`accent`), as the owner first asked ("a little green dot"); white on the chosen day.
3. **Excel (.xlsx) files in the people import.** Read on the admin's computer with one small pinned zip library (fflate 0.8.3, MIT) and our own reading of the sheet XML and the shared text list. Limits: file 2 MB, unpacked 8 MB an entry and 20 MB in all (stops as soon as it passes), 2,000 zip entries, 50 sheets, 1,000 rows, 50 columns; a DOCTYPE or ENTITY is refused; a formula cell refuses the whole file; cells starting with = + - @, tab or carriage return are still refused by the server in free-text columns; the same fresh sign-in check before accounts are made.
4. **Parents and their children in one import file.** A parent row's Children column can name a student in the same file. The whole file is checked first; students are made first, then parents; if any account cannot be made, every account made in that call is undone (`accounts_undo`), so an import is all or nothing. The import screen's wording says so.
5. **Term report as a PDF.** "Download PDF" beside "Print" for parents and for staff who teach the child (or the admin); a fresh sign-in first (the existing "Confirm it's you"), released reports only, every download in the audit log. The PDF is written by a small PDF writer in the app (`app/src/lib/pdf.ts`, no package): real text in the fonts every PDF reader has, A4, more pages when needed, "Demo data - not real" on demo reports, and who downloaded it and when. Students read and print only. The print view stays.
6. **Sending set-up codes.** "Share by WhatsApp" on each code and each import slip: a free wa.me link with the first name, the code, the set-up address and the last day, nothing else about the person. Email through Resend from the `send-setup-code` Edge Function, only to the address the account signs in with, off until the owner sets `RESEND_API_KEY` and `SETUP_EMAIL_FROM`; while off the button is hidden and the screen says codes are handed over in person, by WhatsApp or on a printed slip. No SMS. The code is never logged.
7. **Jamaica's 658 area code.** Accepted alongside 876 in the people import, invites and the codes table (`private.jamaica_phone`, migration `20261216001500`).
8. **Tests for `pin_remove` and `unlock_remove`**, the two server functions no test ran: this sign-in only, all phones, another person's untouched, keys wiped, audit-logged, signed out refused. PL/pgSQL statement coverage 92.5% (2,197 of 2,376), no function left unrun.
9. **The demo's permission slips are signed too.** `scripts/demo-parts/v15.js` and `v15.css` (built into `docs/design/ScholarHelm-JA-demo.html` by `scripts/build-polished-demo.py`): after "I Give Permission" or "I Don't Give Permission" the same Sign section opens (draw with Clear, full name, the parent or guardian line, "Sign and Send"); the signed slip shows the drawing or "Signed with the typed name (no drawing)". Every demo account opens without errors at 390px, Day and Night.

**Acceptance tests (step 4c)**
- `slips › answer needs a signature` (pgTAP, API)
- `slips › drawn signature checked on the server` (pgTAP)
- `slips › typed name alone counts as the signature` (pgTAP)
- `slips › signatures seen only by the family and the class's staff` (pgTAP)
- `slips › change before the deadline only by signing again` (pgTAP)
- `slips › signing is in the audit log` (pgTAP)
- `slips › oversized signature refused` (API)
- `slips › signed answer stored with the signer's account` (API)
- `slips › another family cannot read the signature` (API)
- `slips › teacher view shows the signature, name and time` (API)
- `slips › signature points are whole numbers inside the box` (unit)
- `consent › parent answers for own child (screen)`: now draws a signature with a finger, types the name and ticks the line (Playwright)
- `consent › teacher sees who has not answered`: now also sees the signature, name and time (Playwright)
- `slips › keyboard only: typed name signs` (Playwright)
- `admin › import reads an xlsx file` (unit)
- `admin › xlsx formula cells refused` (unit)
- `admin › xlsx zip bomb refused` (unit)
- `admin › import people from xlsx`: a formula file refused before anything is sent, then a clean file previewed and imported (Playwright)
- `import › parent row names a child in the same file` (pgTAP)
- `import › parent linked to the child from the same file and the child already at the school` (pgTAP)
- `import › undo removes the links` (pgTAP)
- `import › parents and children in one file` (API)
- `import › all or nothing: one failed account undoes the import` (API, with a fault planted for the test)
- `admin › import parents and their children in one file` (Playwright)
- `report › download needs a fresh sign-in` (pgTAP)
- `report › only released reports download (not a draft, not even for staff)` (pgTAP)
- `report › parent downloads the released report` (pgTAP, API)
- `report › another family cannot download it` (pgTAP, API)
- `report › each download is in the audit log` (pgTAP, API)
- `report › the PDF has real text, not a picture` (unit)
- `report › parent downloads the term report as a PDF` (Playwright)
- `report › a student reads and prints but has no download` (Playwright)
- `codes › WhatsApp message has the first name and code, no surname or email` (unit)
- `codes › a student message names the school code, not the student number` (unit)
- `codes › email is off until the owner sets the Resend key` (API, Deno)
- `codes › email answers email_off while it is off` (API)
- `codes › the email can go only to the address the account signs in with` (API)
- `codes › a wrong code cannot be emailed` (API)
- `codes › students have no email: refused` (API)
- `codes › another school's admin cannot email the code` (API)
- `codes › the code is never written to the audit log` (API)
- `codes › share the set-up code by WhatsApp; email hidden while off` (Playwright)
- `phone › import accepts +1 658 numbers` (pgTAP)
- `phone › a 658 number without +1 is accepted` (pgTAP)
- `phone › 658 numbers are stored as +1658 and seven digits` (pgTAP)
- `phone › other area codes are still refused` (pgTAP)
- `phone › invite a parent with a 658 mobile` (Playwright)
- `pin_remove › removes the PIN of this sign-in only`, `› all phones removes the rest`, `› another person's PIN is untouched`, `› the removed PIN keeps no key`, `› each removal is in the audit log` (pgTAP)
- `unlock_remove › turns off Face ID unlock for this sign-in only`, `› all phones turns off the rest`, `› another person's unlock is untouched`, `› the removed unlock keeps no key`, `› each removal is in the audit log` (pgTAP)
- `calendar › dots are the brand green (Day)` and `(Night)`: the dot uses the brand green token, at least 3:1 against the card (Playwright)

---

## Step 5: Independent review and launch readiness

**What it covers**
- A full attack round across the whole app. Findings are fixed and tested again.
- A test against a hosted Supabase project, which needs the owner's free account. On the free plan:
  - the project pauses after a week unused, so it is woken first;
  - pgTAP is enabled there;
  - dashboard settings are not in git, so a short script compares the hosted Auth settings with `supabase/config.jsonc` and fails on any difference.
- A review of the hosted logs for secrets or personal data.
- The API tests re-run against this release.
- **Human checks** that cannot be automated: a person tries the main journeys with VoiceOver (iPhone) and TalkBack (Android), and the findings are fixed.
- An updated `BEFORE-REAL-DATA.md` checklist.
- A list of what needs the owner's own accounts:
  - hosting and a web address;
  - an email service for codes (Q33);
  - a free Cloudflare Turnstile key (Q35);
  - the Apple and Google sign-in keys;
  - the GPS trackers for buses;
  - a payment provider, if fees ever go online;
  - a paid Supabase plan, if wanted for per-account lockout and server-side session timers (Q32);
  - an attorney review under the Data Protection Act 2020.
- An outside human security review is still recommended. The app is described as "designed to support the Data Protection Act 2020, pending attorney review", never "compliant".

**Acceptance tests**
- `release › all suites pass`
- `release › api tests re-run this release`
- `release › completeness table has no open must-haves`
- `release › secret scan clean`
- `release › hosted project passes rls suite`
- `release › hosted auth settings match config`
- `release › hosted logs reviewed` (a dated note in the step's changes file)
- `release › screen reader trial done` (a dated note naming the phones used)

**Demo script for the owner:** open the preview link and go through the five-minute tour in `docs/stage-7/ROLLOUT-PLAN.md`.

---

## What is not in this plan, and why
- **Online fee payment:** off, by decision (pay at the bursary). If it is turned on later, prices are worked out on the server, it unlocks only on the provider's signed message, and each payment is processed once (S27).
- **Right-to-left languages:** not applicable while the app is English only. The `t()` function keeps the door open.
- **Live bus tracking:** waits for GPS trackers on the buses.
- **True per-account lockout on password sign-in:** needs a paid Supabase plan (Q32). The free plan gets Turnstile, per-address limits and growing delays instead (step 3).
- **Argon2id or scrypt for account passwords (S12):** Supabase Auth stores passwords with bcrypt, which is a slow hash and outside our control. Accepted. Our own secret (the phone PIN) is hashed with scrypt in an Edge Function.
- **PBKDF2 in the browser (S13):** only needed if offline PIN unlock is ever switched on (Q37). It stays off.
- **CSRF protection and secure cookies (S18, S19):** not applicable, because the app uses no cookies (the token is sent in a header). Revisit if cookies are ever used.
- **Automated screen-reader testing (D9):** cannot be fully automated; step 1 checks every control has a name, and step 5 has a person try VoiceOver and TalkBack.
- **Server-enforced password and email change checks, and server-enforced session timers:** need an email service (Q33) or a paid plan (Q32). App-enforced until then, and marked "(app)".
- **Downloads and exports:** none built unless the owner asks (Q36). The guard and fresh-code check are ready.

---

## Changes after review

Where each item in `docs/PLAN-REVIEW.md` is handled.

| Review item | Severity | Where it is handled |
|---|---|---|
| 1. Colour, gradients and scenery break decisions 51 and 52 | Must fix | Step 2 intro (defaults keep 51 and 52); step 2a optional picture; step 2b optional extras off by default; Q29, Q30 |
| 2. Step 2 not concrete, no owner check | Must fix | Step 2a (three directions on Home and Timetable with named reference apps; Q28); step 2b written rules (type scale, spacing, cards, density, icons); owner check after Home; new design tests |
| 3. Higgsfield numbers unverified; video and low data | Should fix | Higgsfield paragraph at the top (GUESS, checked with Higgsfield's estimate first); step 2b optional extras (never precached, after first screen, skipped under reduce motion, Save-Data and lite mode, abstract textures); Q34 |
| 4. Demo label must survive the redesign | Should fix | Step 1 check list and `audit-all › demo label on every screen`; repeated in step 2b tests |
| 5. Crest and accent depend on later work and a missing field | Should fix | Step 2b school identity (demo PNG crests, `set_school_brand`, server contrast check, `brand › server refuses low-contrast accent`); step 4 adds only the upload screen |
| 6. Glass, 20 px gutter, add a stage to an older SBA | Should fix | Step 2b tokens (glass removed) and small fixes (20 px gutters); step 4 "Add a stage to an existing SBA" and its test |
| 7. Step 1 cannot pass its own tests | Must fix | Step 1 "Small fixes, so step 1 can pass its own tests" (Report button and any fault the first run finds); `ui › report button 44px` moved to step 1 |
| 8. 375 px missing | Must fix | Step 1 six projects; `small phone day` and `small phone night` tests |
| 9. Keyboard-only and screen-reader labels | Must fix | Step 1 keyboard journeys and `every button and link has a name`; step 5 VoiceOver and TalkBack trial |
| 10. Checks without test names; projects | Should fix | Step 1 `no console errors`, `keyboard focus visible`; six Playwright projects |
| 11. Open time not defined | Should fix | Step 1 "Open time, defined so it is stable" |
| 12. 90% coverage not measurable | Should fix | Step 1 coverage (`@vitest/coverage-v8`, `plpgsql_check` profiler, honest "functions called" wording until then) |
| 13. Lint tests without a lint tool | Should fix | Step 1 two Node check scripts in `app/scripts/` |
| 14. gitleaks and the demo secrets | Note | Step 1 secret scan (allow-list of exactly two values, whole history) |
| 15. Large report page | Note | Step 1 report (table committed, screenshots as CI artifact) |
| 16. Per-account lockout not possible on the free plan | Must fix | Step 3 "Wrong tries" (Turnstile, per-address limits, growing delays, no hard lock, hook kept off); `lockout › sign-in needs captcha`; Q32, Q35; "What is not in this plan" |
| 17. PIN not designed | Must fix | Step 3 "Phone PIN" (six-part design, what it protects, Face ID, no signal); renamed PIN tests; Q37 |
| 18. Nonces in a meta tag | Must fix | Step 3 "Web protections" (header main, meta fallback, Trusted Types, no nonces); renamed CSP tests |
| 19. Logging every record opened | Must fix | Step 3 "Records watch" (`open_student_record` by POST, direct SELECT removed, alert to admin and owner); `audit › direct table read of marks refused` |
| 20. Read and size limits | Must fix | Step 3 "Read and size limits"; `rate › bulk reads limited`, `size › oversized request refused` |
| 21. Server upload checks | Must fix | Step 3 "Uploads" (inbox bucket, Edge Function, magic bytes, re-encode, PDF parsing, size caps); four new upload tests |
| 22. Fresh code has no mechanism | Must fix | Step 3 "Fresh code before sensitive actions" (proof per role, `amr` check, app-only for password and email); export tests moved to step 4 as the export guard; Q33, Q36 |
| 23. Session length and app lock change decision 22 | Must fix | Step 3 "Stolen phone and session length" (decision 22 kept, app-enforced, threat model updated); Q31 |
| 24. Password rules only in the app | Must fix | Step 3 "Passwords" (server 15-character minimum, app-only marked, school name and code, bcrypt accepted); `auth › server refuses 14-character password` |
| 25. Formula rules and `+1876` numbers | Should fix | Step 4 "Spreadsheet safety" (per-column formats, free-text only, tab and carriage return, export guard); `admin › import accepts +1876 phone numbers` |
| 26. Threat-model gaps without a step | Should fix | Code tries: step 3 Turnstile and growing delays. Invite codes: step 4 and its test. Driver secret: step 3 `session › old driver phone secret cleared`. Pinned imports: step 3 "Packages". `send-push`: step 3 Deno test. Hosted logs: step 5 |
| 27. Invites and import need account creation | Must fix | Step 4 "Creating accounts" (`create_accounts` Edge Function with the service key, codes shown to the admin, printed slips for students); renamed and new invite tests; Q33 |
| 28. Hidden roles only hidden in screens | Should fix | Step 4 "Hidden roles switched off on the server"; `roles › driver functions refused while hidden` |
| 29. Translation check starts too late | Should fix | Step 2b "Screen text through `t()`" and its tests; the release check runs it from the end of step 2 |
| 30. Missing working rules | Should fix | "How every step runs" (research first, API tests each release, Preview link and screenshots); step 0 |
| 31. Password first on computers | Should fix | Step 3 "Computer sign-in"; `auth › computer shows password first` |
| 32. "Not in this plan" missing items | Should fix | "What is not in this plan, and why" (lockout, S12, S13, S18, S19, D9, app-only checks, exports) |
| 33. Missing acceptance tests | Should fix | Step 2b (`ui › school name shown on phones`, `pwa › manifest has no portrait lock`, `design › empty screens show illustration`); step 3 (`reauth › school settings needs fresh code`, `reauth › email change asks for fresh code (app)`, `session › family signed out after the agreed time (app)`, `pin › setting a pin needs fresh sign-in`, `reset › wrong code five times needs a new code`); step 4 (`undo › each undo written to the audit log`); step 5 (`release › api tests re-run this release`) |
| 34. Hosted test on the free plan | Note | Step 5 (wake the project, enable pgTAP, `release › hosted auth settings match config`) |
| 35. Owner rules checked and kept | Note | Kept: no em dashes, British spelling, dates like "Tuesday 15 December 2026", four roles, map-only bus, fees off, free tools unless approved, security before real data, Data Protection Act wording |
