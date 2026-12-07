# Stage 4 notes: app shell, sign-in, first-run steps, home screens

Date: 7 December 2026. Demo data only: the fake "Demo High School" and invented people.

## What works (tested)

**Sign-in**
- Email and password for adults. Students use school code, student number and password, so they need no email address.
- Plain-words errors for a wrong password, too many tries, and no signal.
- "Forgot your password?" sends a reset link. The reply never says whether the email exists.
- After a reset, the new-password screen shows a strength meter (10 characters minimum).

**Authenticator code (TOTP)**
- Required for school admins, the Ministry, and staff with extra powers.
- Offered to teachers and drivers, with "Not now".
- Anyone who has set it up must use it every time.
- Set-up shows a QR code, plus a key to type in.

**First run, in this order**
1. The privacy notice. It is shown again whenever the notice changes, and each reading is recorded.
2. Choose a role, for people with more than one.
3. A short guide for the role: 3 to 5 steps, with a skip option. It is shown once per role and can be read again in Help.

**The frame around every screen**
- A gold "Demo data - not real" bar. It hides only when live mode is on, and live mode stays off.
- An offline strip.
- Bottom tabs on phones (at most 5) and a side menu on computers.
- An alerts bell with an unread count.
- A "skip to content" link, and focus moves to each new page's title.

**Typing another role's address**
- This shows "Page not found". Tested: a student opening `/register`.
- The database rules are still the real protection.

**Inactivity sign-out**
- The time comes from the school's settings for that role: admin 15 minutes, staff 30 minutes, families 7 days. These are GUESS defaults.
- One minute before, it asks "Still there?".
- Activity in one tab keeps the other tabs signed in.

**Today, for each role**

| Role | What Today shows |
|---|---|
| Student | Today's lessons, homework due in the next 7 days, and notices. |
| Parent | For each child: today's register mark, term attendance in red when below the school's target, the bus stop or status, and a "Consent needed" prompt where consent is missing. Then the school's alerts, with "Mark all read". |
| Teacher | The form class register, taken or not, with a "Take the register" button. Then today's lessons, absence notes waiting, and unread messages. |
| School admin | An emergency broadcast button and an SOS banner. Then present %, absent, late, registers taken, the classes with no register, and the count waiting for each item: SOS, reported messages, absence notes, data requests and incidents. |
| Bus driver | Very large buttons: Start route, then Check children, End route and SOS. SOS and End route each ask for confirmation, and SOS sends the phone's location only when pressed. |
| Ministry | Totals only. Groups of fewer than 10 are hidden. Attendance by school, parish or region over chosen dates; schools with enrolment by grade. No names anywhere (tested). |

**Account pages**
- **Privacy:**
  - the notice;
  - for parents, consent for each child: choose purposes, give it or withdraw it;
  - asking to see, correct or delete a child's data, with the progress of each request;
  - the data protection officer's contact.
- **Where you're signed in:** each device, sign out one device, or sign out everywhere (tested).
- **Password and sign-in code:** change the password; set up the authenticator.
- **Display:** larger text, high contrast and data saver, saved on the device.
- **Also:** Help, About, Alerts and Switch role.

**Installable app (PWA)**
- It has a manifest and icons (a placeholder logo), and a service worker that keeps the app's own files.
- Data is not stored offline yet; that comes in Stage 6.

**Security headers**
- The build writes a `_headers` file for Cloudflare Pages: a strict content security policy that allows connections only to your Supabase project, no framing, no referrer, HSTS, and more.

## Test results

| Check | Result |
|---|---|
| Type check (strict) | Passed |
| Unit and component tests (`npm test`) | 17 passed |
| End-to-end, real browser, phone size (`npm run e2e`) | 8 passed. Every role signs in and sees its Today screen; admin and Ministry enter a generated 6-digit code; the driver starts a route and opens SOS; sign out everywhere; wrong password; a student is blocked from `/register`. |
| Database tests | 26 schema checks and 329 pgTAP tests passed. 56 of them are new, for this stage's functions, including the edges of the two widened read rules. |
| API tests | 26 passed |
| `npm audit` (what reaches phones) | 0 vulnerabilities |
| `npm audit` (including build tools) | 4 moderate, in build-time tools only; see SECURITY-REVIEW A06 |

Screenshots of each role are in `screenshots/` (phone size, demo data).

## What does not work yet

- **Every tab except Today** shows "Coming in the next update". This applies to Register, Attendance, Homework, Timetable, Notices, Messages, Bus, Roster, People, Alerts and Classes, and to the emergency broadcast screen. These are Stage 5.
- **Page size.** The first download is 171 KB compressed, which is too big for the 3-second slow-3G target. Stage 6 will:
  - trim the Supabase library to the parts used;
  - load only the active role's screens;
  - ship only the Latin font files.
- **Offline data:** Stage 6.
- **No per-account sign-in lockout.** This is not possible on Supabase's free plan; see SECURITY-REVIEW A07.
- **Parents' attendance target.** The server cannot read the school's target for parents, so the app reads it from the parent's own school settings. This works; I will tidy it in Stage 5.
- **Data-request alert link.** The admin's alert for a new data request links to `/admin/privacy`, which does not exist yet. It will point to the Alerts tab in Stage 5.
- **Inactivity sign-out.** It is enforced by the app, not by Supabase. Server-side session limits are a paid feature. Tokens expire after 15 minutes either way.

## Decisions for you (the owner)

1. **Authenticator code for teachers and drivers:** required, or offered with "Not now"? It is offered for now.
2. **Inactivity times:** admin 15 minutes, teachers and drivers 30 minutes, families 7 days (GUESS). Change them, or keep them?
3. **Consent purposes:** school records, attendance alerts and school bus check-ins (GUESS wording). Attorney to confirm.
4. **Lockout:** accept the free-plan protection (per-IP limit, strong passwords, authenticator), or plan a paid Supabase plan later?
5. **Dependabot alerts on GitHub:** switch them on? They are free.

## Things only you can provide

These are marked [Owner to fill in] in the app:
- the support contact;
- the data protection officer's name and contact;
- the logo, crest and colours (the current mark is a placeholder);
- retention periods (attorney to confirm);
- what is kept after consent is withdrawn (attorney to confirm).

## Files added in this stage

**Database**
- `supabase/migrations/20261207002000_home_screens_and_sign_in.sql`: the Today functions, recording the privacy notice and the guide, the sign-in and authenticator audit log, and the lockout hook (switched off).
- `supabase/tests/database/08_home_screens_and_sign_in.test.sql`

**Demo data**
- `supabase/seed/demo.sql` and `supabase/seed/remove-demo.sql`
- `scripts/load-demo.sh`: refuses to run when live mode is on.

**The app: `app/`**
- `src/auth`: sign-in and the first-run steps.
- `src/shell`: the frame.
- `src/screens`: the screens.
- `src/design`: shared components.
- `src/lib`: helpers.
- `e2e/`: browser tests.
