# Modernisation plan: the build in numbered steps

Written 15 December 2026, from the owner's "modernize this app" standard (`docs/SPEC.md`, last section), the gap list in `docs/GAP-ANALYSIS.md` and the owner's decisions in `docs/OWNER-DECISIONS.md`.

**How every step runs**
1. **Builders**, one after another. Each part passes all its tests before the next part starts.
2. **Two or three attackers** at the same time:
   - one tries to break security;
   - one tries to reach another family's or another school's data;
   - one asks "does it do what the owner asked, and is it easy to use?"
3. **One fixer.** It gets every finding in full. For each finding it reproduces it, fixes the cause, and adds a test that fails before the fix and passes after it.
4. **A release check**, run separately:
   - all tests;
   - a table of the owner's requests and whether each is done;
   - a secret scan;
   - screenshots at 390 px and 1440 px, in Day and Night.
5. I check the result myself, then commit, push and update the preview link.

Every step ends with `docs/CHANGES-<date>.md`.

**Higgsfield credits.** The look is made with code and hand-drawn SVG, which cost nothing. Credits are spent only in step 2, only with the owner's yes, with a cap of **60 credits** (about 4 short videos or 40 images; the account has 981). If the owner says no, step 2 uses SVG only.

Steps 1 to 5 are in the order the owner will notice them. Security (step 3) comes before any real data, whatever the order of the others.

---

## Step 1: Check script and test tools (the measuring tape)

**What it covers**
- **One Playwright check script**, `app/e2e/audit-all.spec.ts`. It opens every screen of every role:
  - at 390 px and 1440 px;
  - in Day and in Night;
  - and, if a second language is ever added, in that language too.
- **What the script checks on each screen:**
  - no console errors;
  - no sideways scroll;
  - every tap target at least 44 px;
  - input text at least 16 px;
  - contrast at least 4.5:1, using axe;
  - visible keyboard focus;
  - how long the screen takes to open, with a limit of 1.5 s on a mid-range phone profile.
- **Coverage measured:**
  - for the app code, with vitest coverage;
  - for the server code, by listing every server function and the tests that call it.
- **A real secret scan** (gitleaks, a free tool, pinned to an exact version).
- **A syntax check of changed files**, run on every round.
- The rule "core server code at least 90% covered" is reported each round.

**Acceptance tests (exact names)**
- `audit-all › every screen › phone day`
- `audit-all › every screen › phone night`
- `audit-all › every screen › computer day`
- `audit-all › every screen › computer night`
- `audit-all › no sideways scroll`
- `audit-all › tap targets 44px`
- `audit-all › input text 16px`
- `audit-all › contrast AA`
- `audit-all › open time under 1.5s`
- `coverage › server functions all called by a test` (`school_setup_problems` gets its test)
- `secret-scan › repository clean`

**Help pages:** none for families. A short `docs/CHECKS.md` for the owner on how to read the results.

**Demo script for the owner**
1. Open `docs/checks/latest.html`.
2. It shows a picture of every screen, phone and computer, Day and Night, each with a tick or a cross.

---

## Step 2: The new look (what the owner sees first)

**What it covers.** The owner said it "still looks like" a plain website, so this is a full redesign of how the app looks and feels. It keeps every feature and works through the design system, not one screen at a time.

- **Design tokens:** one file holds every colour, size, spacing and corner value, with Day and Night versions. The demo and the real app use the same tokens.
- **School identity:**
  - Each school's crest is shown in the top bar and on Home.
  - Each school gets an accent colour picked from its crest, then adjusted automatically so text on it always passes 4.5:1.
  - The school name shows on phones too.
- **A signature visual language, so it doesn't look generic:**
  - A Home header that changes with the time of day: a soft sunrise in the morning, daylight, then dusk. It's drawn in SVG, so it's tiny and free.
  - Gentle Jamaican landscape lines: Blue Mountains, coast, palm.
  - Hand-drawn SVG illustrations for empty screens, such as "No homework" and "All caught up".
- **Optional Higgsfield (owner's yes needed, cap 60 credits):**
  - One welcome loop of 3 to 5 seconds, under 1.5 MB, on the sign-in screen. Phones set to reduce motion or save data get a still picture.
  - Up to 4 header pictures, one per role.
- **Motion with meaning:**
  - Cards lift when pressed.
  - Numbers count up.
  - Progress rings and bars draw themselves in.
  - Sheets spring open.
  - The tab bar slides smoothly.
  - All of it switches off under reduce motion.
- **Screens redesigned in this order:**
  1. sign-in and role picker;
  2. Home (all four roles);
  3. Timetable;
  4. Grades and report;
  5. SBA, What to study and merit points;
  6. Messages;
  7. Bus map;
  8. School admin overview.
- **Computer layout (1440 px):**
  - a side bar instead of the bottom tabs;
  - two-column Home;
  - wider tables for teachers and admins.
- **Small fixes:**
  - The message Report button grows to 44 px.
  - The Apple, Google and "Text me a code" buttons are hidden until they're switched on.
  - Portrait lock is removed.

**Acceptance tests**
- `design › tokens are the only source of colour` (a lint check: no raw hex outside the tokens file)
- `design › school accent keeps 4.5:1` (unit test over 50 random crest colours)
- `design › crest shown in top bar`
- `design › computer layout uses side bar at 1440px`
- `design › reduce motion turns animations off`
- `design › header art matches time of day`
- `ui › report button 44px`
- `ui › unavailable sign-in buttons hidden`
- every Step 1 audit test still passes.

**Help pages:** "Your school's colours and crest" (for school admins).

**Demo script for the owner**
1. Open the preview link and sign in as Parent.
2. See the morning header and your school's crest and colour.
3. Switch the phone to dark mode.
4. Open on a computer and see the side bar layout.

---

## Step 3: Locks and keys (security before real data)

**What it covers**
- **Passwords:**
  - at least 15 characters;
  - common passwords refused (a built-in list of the 10,000 most common);
  - the person's own name and the school's name refused;
  - a Show/Hide button and a Caps Lock warning.
- **Phone sign-in:**
  - a 6-digit PIN unlocks the app on a trusted phone, together with Face ID or fingerprint (already built, as passkeys);
  - easy PINs such as 123456 and 111111 are refused;
  - the PIN is checked on the server and stored as a slow hash;
  - the PIN never leaves the phone in plain form;
  - 5 wrong PINs means signing in again with the password.
- **Computer sign-in:** a typed password, plus an authenticator code for teachers and admins (already built).
- **Wrong tries:** a per-account slow-down and lock, built in the database (free), on top of the existing per-address limits.
- **Resets:** a 6-digit code by email instead of a link.
- **Fresh code before sensitive actions:**
  - changing your password, PIN or email;
  - changing school settings;
  - downloads and exports.
- **Stolen phone:**
  - the app locks after 5 minutes away;
  - "Sign out everywhere" in Settings;
  - families' 7-day session shortened to 3 days of inactivity.
- **Records watch:**
  - every time someone opens a student record is logged in the append-only security log;
  - an alert goes to the school admin when one account opens an unusual number of records (default: more than 60 students in 10 minutes).
- **Uploads:**
  - checked on the server;
  - images are re-encoded;
  - SVG crests are refused (PNG or JPEG only);
  - PDFs with scripts or embedded files are refused;
  - size limits.
- **Spreadsheet safety:** any export or import cell starting with `= + - @` is made safe.
- **Web protections:**
  - the Content Security Policy is moved into the app itself (a meta tag plus nonces), so it works on any host;
  - Trusted Types switched on.
- **Homework files:** only the class can open them, not the whole school.

**Acceptance tests**
- `auth › password under 15 refused`
- `auth › common password refused`
- `auth › own name in password refused`
- `auth › caps lock warning shown`
- `pin › easy pins refused`
- `pin › five wrong pins needs password`
- `pin › pin hash never sent in plain`
- `lockout › account locks after repeated wrong passwords`
- `reset › emailed code resets password`
- `reauth › password change needs fresh code`
- `reauth › export needs fresh code`
- `session › app locks after 5 minutes away`
- `session › sign out everywhere`
- `audit › record opens logged`
- `audit › mass opening alerts admin`
- `upload › svg crest refused`
- `upload › pdf with javascript refused`
- `upload › image re-encoded`
- `csv › formula cells neutralised`
- `csp › no inline script without nonce`
- `csp › trusted types enforced`
- `rls › homework file only for the class` (pgTAP)

**Help pages:**
- "Setting your PIN and Face ID"
- "Forgot your password"
- "If your phone is lost or stolen"

**Demo script for the owner**
1. Try the password "password1234567". It's refused.
2. Set a PIN, close the app and open it again: the app asks for Face ID, then unlocks.
3. Type a wrong PIN 5 times: it asks for your password.

---

## Step 4: Things the owner asked for that are still missing

**What it covers**
- Teachers can undo a merit point, a study list or an SBA stage given by mistake. The change is logged.
- **Admin set-up screens:**
  - invite a parent;
  - import students and staff from a spreadsheet, with Step 3's spreadsheet safety;
  - school settings, with the crest and colour.
- The parish and school picker in the real app, like the demo (open question 9).
- All screen text goes through one `t()` function, with a check that no line is missing. English only for now; Spanish or Patois can be added later without touching screens.
- Old Ministry, driver and gate screens are removed from the menus and code paths that families can reach. The data stays.

**Acceptance tests**
- `merits › teacher removes own mistake`
- `study › teacher deletes list`
- `sba › teacher unticks stage`
- `admin › invite parent sends code`
- `admin › import people from csv`
- `admin › import refuses formula cells`
- `picker › parish then school`
- `i18n › every string has an English line`
- `i18n › no hard-coded strings in screens` (lint)
- `roles › hidden roles unreachable`

**Help pages:**
- "Inviting parents"
- "Importing your students"
- "Undoing a mistake"

**Demo script for the owner**
1. Sign in as School admin.
2. Import the sample spreadsheet.
3. Invite a parent.
4. Sign in as that parent with the code.

---

## Step 5: Independent review and launch readiness

**What it covers**
- A full attack round across the whole app. Findings are fixed and tested again.
- A test against a hosted Supabase project, which needs the owner's free account.
- An updated `BEFORE-REAL-DATA.md` checklist.
- A list of what needs the owner's own accounts:
  - hosting and a web address;
  - an email service for codes;
  - the Apple and Google sign-in keys;
  - the GPS trackers for buses;
  - a payment provider, if fees ever go online;
  - an attorney review under the Data Protection Act 2020.
- An outside human security review is still recommended. The app is described as "designed to support the Data Protection Act 2020, pending attorney review", never "compliant".

**Acceptance tests**
- `release › all suites pass`
- `release › completeness table has no open must-haves`
- `release › secret scan clean`
- `release › hosted project passes rls suite`

**Demo script for the owner:** open the preview link and go through the five-minute tour in `docs/stage-7/ROLLOUT-PLAN.md`.

---

## What is not in this plan, and why
- **Online fee payment:** off, by decision (pay at the bursary). If it's turned on later, prices are worked out on the server, it unlocks only on the provider's signed message, and each payment is processed once.
- **Right-to-left languages:** not applicable while the app is English only. The `t()` function in Step 4 keeps the door open.
- **Live bus tracking:** waits for GPS trackers on the buses.
