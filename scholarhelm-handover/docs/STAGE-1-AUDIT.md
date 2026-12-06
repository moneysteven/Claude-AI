# ScholarHelm JA: Stage 1 audit of the current demo

Audited: the live app at https://claude.ai/artifact/Qp3q9fkt4WGpUPNHfm6YsM (version published 3 November 2026, 8,834,682 bytes), the six single-role versions, and the tour page. Audit date: 6 December 2026. Nothing was changed or rebuilt.

**The most important finding first:** this is a single-page browser demo with no server. It cannot be made secure by fixing it. Anyone who opens it can change anything it stores, and every account is protected only by code that runs on the visitor's own phone. It must stay a clickable demo with fake data. The real product has to be a new project with a backend, as section 3 of your brief describes.

How each finding was checked:
- **Tested**: reproduced with an automated browser (Playwright) on the live source.
- **Code**: confirmed by reading the source (line numbers refer to `app.js`, the script inside the HTML).
- **Design**: true by how the app is built.

---

## A. Every screen, tab, button and form, by role

The full answer is in these files:
- `02-screens-buttons-forms.md`: readable guide by role (parent, student, teacher, dean, counsellor, driver, gate security, admin, plus shared parts and Settings).
- `APPENDIX-A-actions.md`: all 349 button and action types, each with the code line that runs.
- `APPENDIX-B-forms.md`: all 64 forms and their submit handlers.
- `APPENDIX-C-screen-text.md`: every heading, button, tile, row and label in all 171 screen functions.

Totals: 6 role cards (Dean and Counsellor sign in through Teacher, so 8 kinds of user), 27 tab views, 50 tools that open as panels, 349 action types, 64 forms.

## B. Roles and how each signs in

The full answer is in `01-roles-and-sign-in.md`. Summary of the hard-coded logins:

| Role | Sign-in | Hard-coded secret |
|---|---|---|
| Parent | Phone + 6-digit code shown on screen | None needed; any seeded number (e.g. 876-555-0101) |
| Student | School ID + PIN | PIN `1234` for every student |
| Teacher | `DHS-<class>` + PIN | `2468` for every teacher |
| Dean / Counsellor | `DHS-DEAN` / `DHS-GUIDE` + PIN + on-screen code | `2468` |
| Bus driver | Phone + on-screen code, or plate + PIN | `1357` for every driver |
| School admin | `ADM-DHS-01/02/03` + PIN + on-screen code | `9753` for every admin |
| Gate security | `GATE-DHS-01/02` + PIN | `1470` |
| Any role | Fake Apple / Google / Email picker | None; typing a demo email is enough |

## C. Where data is stored, and what is sample data

The full answer is in `04-data-and-storage.md`. In short:
- Almost everything lives in browser memory and resets on reload.
- 23 kinds of settings and security records live in the browser's local storage.
- Activity-log copies go to the claude.ai artifact database, which only the owner can write to.
- All people, phone numbers, emails, marks, attendance, fees and figures are invented. School names, map positions and roads are real public data.
- **Your 2027 rule says "never real schools" in demo data. The demo uses real school names, including families invented at real schools, so this must change in the rebuild.**

## D. Bugs, broken buttons, dead links, layout problems, unfinished parts

The full list is in `06-known-bugs-unfinished-placeholders.md` (20 bugs, 15 unfinished areas). The ones that matter most:
- **B1:** the demo student IDs change on 1 January 2027, so the documented logins break.
- **B2:** five of the six single-role versions are out of date.
- **B5:** teachers can see every student.
- **B6:** weekends are treated as Monday.
- **B7:** pinch-zoom is blocked.
- **B8:** the page is 8.8 MB.

**Tested in this audit:**
- The full app loads with no JavaScript errors.
- In the previous session the 37-script test suite passed, and the layout checks were clean apart from the booking grid. Those scripts were lost with that session's temporary folder.

## E. Security holes

Severity is rated as if the app held real children's data. Today it holds only fake data, so the real-world harm right now is low, but every item below would be serious in production.

| # | Hole | Severity | How it can be abused | Status | Fix in the rebuild |
|---|---|---|---|---|---|
| E1 | **Anyone can become anyone by editing local storage.** The Face ID store (`sc-bio-acct`) holds the session-restore data; writing a fake entry and tapping it signs you in. | Critical | Open developer tools, paste one line, tap "Welcome back", and you are the principal. No PIN needed. | **Tested: signed in as Mrs. Paulette Henry, Principal** | Real sessions issued by Supabase Auth; passkeys verified on the server; nothing in the browser can grant a role. |
| E2 | **Two-step verification can be skipped.** "Trust this phone" is a timestamp in `sc-trust`. | Critical | Write a future date for `teacher:guide`, then sign in with the shared PIN: no code is asked. | **Tested: signed in as the counsellor without a code** | MFA enforced by the auth server (TOTP), with device trust kept on the server. |
| E3 | **Hard-coded shared PINs** for every teacher (2468), admin (9753), driver (1357), gate officer (1470) and student (1234), visible in the page source and printed on the sign-in screens. | Critical | Read the page source or the on-screen hint. | Code | Individual accounts, hashed passwords on the server, no demo logins in production builds. |
| E4 | **One-time codes are generated and shown in the browser.** | Critical | The "secret" code is in the banner and in memory. | Code | Codes sent by the server (email OTP is free with Supabase; SMS needs a paid provider). |
| E5 | **Roles and permissions are checked only in the browser.** Every check (`signedIn`, `accessOff`, `visibleKids`, `pinOk`) can be changed or skipped. | Critical | Edit the page or run commands in the console to call any function as any role. | Code | Row Level Security on every table; all writes through server functions that check role and ownership. |
| E6 | **All data is in the browser.** Every visitor gets the whole school's records (students, parents, phone numbers, marks, incidents, counselling notes) in the page. | Critical (with real data) | Read memory or the page source. | Design | Data stays on the server; each user receives only rows RLS allows. |
| E7 | **Anyone can edit or delete anyone's records.** Any role's buttons can be triggered from the console; there is no owner check. | Critical (with real data) | Change grades, attendance, incidents, fees. | Code | Server-side checks and an append-only change history. |
| E8 | **Lockout can be reset by the attacker.** Failed-attempt counters live in `sc-fails`. | High | Clear one key and keep guessing; also no limit across devices. | **Tested** | Rate limiting on the auth server and edge functions. |
| E9 | **Teachers see all students** (Students tab, profile picker). | High | Any teacher reads any child's profile. | Code (B5) | RLS: teachers see only students in classes assigned to them. |
| E10 | **Weak storage of reset PINs and backup passwords.** Reset PINs use a 32-bit FNV hash; backup passwords use unsalted SHA-256; both are in local storage. | High | Offline guessing; 4-digit PINs fall instantly. | Code | Passwords handled only by Supabase Auth (bcrypt), never stored in the browser. |
| E11 | **Activity log is not tamper-proof.** It lives in memory; the cloud copy is owner-only and accepts any write the owner's page sends. | High | Actions are unrecorded or can be faked. | Code | Append-only audit table written by database triggers; no update or delete grants. |
| E12 | **No real sign-out everywhere, devices list is fake.** | Medium | A stolen phone keeps access (in a real deployment). | Code | Server-side session revocation and a real device list. |
| E13 | **Automatic sign-out is client-side.** The timer runs in the page. | Medium | Disable the timer in the console. | Code | Short server session lifetimes, refresh-token rotation and re-auth for sensitive screens. |
| E14 | **Counselling notes and child-protection screens are "protected" by a client-side PIN prompt.** | High | Skip the prompt from the console; the notes are already in memory. | Code | Notes in a separate table readable only by the counsellor (and the principal if policy allows), every read logged, never exported. |
| E15 | **File uploads** (homework, absence notes, lost and found, S Automation) are kept as data URLs in memory; type and size are checked only in the browser. | Medium (High with real storage) | Upload anything; no virus or type checks on a server. | Code | Private Storage buckets, signed short-lived links, server-side type and size limits. |
| E16 | **Cross-site scripting.** The app escapes text with an `esc()` helper. 217 places insert names or titles into templates, most into texts that are escaped later. | Medium | A stored script could run in another user's browser once data is shared. | **Tested:** a script payload in the gate log, staff notice, lost and found, survey, activity log and search did **not** run (0 of 7). Not every path was tested. | React's automatic escaping, a strict Content Security Policy, and no `innerHTML` with user data. |
| E17 | **No input validation on the server** (there is no server). Client checks exist for some fields (TRN format, phone format, PIN rules). | High (production) | Bad or malicious data stored. | Design | Validation in database functions and edge functions (zod or SQL checks). |
| E18 | **No Content Security Policy or security headers of our own;** a third-party script loads from cdnjs. | Medium | Supply-chain risk if the CDN file changed (the version is pinned, but there is no integrity hash). | Code | Bundle dependencies; CSP and security headers on the host; Subresource Integrity if any CDN is kept. |
| E19 | **Personal data sent to the AI.** S Automation, the Study Assistant, translation and help send text to Claude through claude.ai. | Medium (privacy) | Children's data leaves the app. | Code | No paid AI in the rebuild (your rule 2); if AI returns later, strip personal data and get attorney sign-off. |
| E20 | **"Use my own details" stores the visitor's real name, phone and email** in local storage. | Low | Readable by anyone using that browser. | Code | Remove from the production build. |
| E21 | **No real rate limits** on messages, codes or uploads. | Medium | Message flooding in a real deployment. | Design | Rate limits in edge functions. |
| E22 | **Pinch-zoom disabled** (accessibility, not security). | Low | Users with low vision can't zoom. | Code | Remove `user-scalable=no`. |

## F. Placeholders, fake features and invented numbers

The full list is in `06-known-bugs-unfinished-placeholders.md` section 6.3 and `04-data-and-storage.md` section 4.3.
- Every person, phone number, email, mark, attendance figure, fee status and visitor is invented.
- "Behind the scenes" security commitments (encryption, backups, hosting, testing) are listed in the app but do not exist.
- No lorem ipsum was found.

## G. Design problems that make it look AI-made

1. **Glass and blur everywhere**: glass navigation bar, floating glass tab bar, blurred sheets.
2. **Animated "aurora" gradient blobs** behind every screen.
3. **Emoji in the interface:** 🧩, 🔥, 🎉, ☀️, ⚠️ and 🔒.
4. **Copying iOS** rather than having its own identity: SF-style system fonts, iOS segmented controls, an iPhone-style notification banner for every action, and phone frames on desktop.
5. **Too much on each home screen.** The principal's Overview has a briefing, Today, shortcuts, figures, 20 tool rows, the activity log, a setup checklist and 7 School life rows. The teacher's has 8 tiles, 13 teaching tools and 8 School life rows.
6. **Vague marketing wording** in places: "A Smarter School Journey for Jamaica", "S Automation", "Brain Break", hero greetings.
7. **Small text:** many footnotes and details are 12 to 14 px, below the 16 px body size your brief asks for.
8. **Inconsistent buttons:** filled, tinted, gray, plain, link buttons, chips and tiles are all used for similar actions.
9. **Illustrated hero landscape** on home screens: decorative and heavy.
10. **Empty and error states are uneven.** Some lists have an empty message; there are no skeleton loaders, and errors are mostly banners that disappear.
11. **Colour as the only signal** in a few places, such as map routes and some dots. The Today strip pairs colour with words, which is good.
12. **Brand colours** are not used consistently. The app's tint is iOS blue (#007aff), while the brand is Jamaican green, gold and black (#009b3a, #fed100, #000000; gold #f2c230 in the poster). Your brief says to keep the existing brand, so the rebuild should use green, gold and black, with navy or neutral for text.

## H. Missing features compared with section 7 of the brief

| Feature in the brief | Status now |
|---|---|
| Register in under 15 seconds (tap absent or late) | **Present** (local only) |
| Late and absent alerts: in-app, web push, wa.me click-to-chat link; SMS off by default | In-app only, simulated. **Missing:** web push, wa.me link, SMS hook marked off |
| Absence notes approved by the teacher | **Missing approval step** (auto-excused) |
| Attendance percentage with a configurable at-risk level | Hard-coded 85% (PATH). **Missing:** setting |
| Grades 1 to 13, PEP, CSEC, CAPE, SBA; configurable scale | Grades 7 to 13 at Demo High, K to 6 at primary schools, SBA tracker. **Missing:** configurable scale, PEP specifics |
| Three terms with configurable dates | Term names exist for billing only. **Missing:** configurable term dates |
| Printable PDF report cards with crest | **Missing** (on-screen only) |
| Timetable per student and teacher | Present (generated) |
| Homework: post, view, mark done, due dates | Present (hand-in rather than "mark done") |
| Notices and calendar with read receipts | Calendar present; receipts only for staff notices. **Missing:** parent read receipts |
| Messaging: parent and teacher only, school hours, moderation, report button, no student free-form | **Missing:** hours, moderation, report button; students can currently send free-form messages to the school |
| Bus: live progress, next stop, ETA, boarded and dropped-off | Present as a simulation. **Missing:** real GPS via Supabase Realtime |
| Driver app: big buttons, start, stop reached, check on and off, delay, SOS | Present (simulated). "Stop reached" is automatic, not a button |
| Location only while a route is active | Not applicable yet (no real location) |
| Fees: owed, paid, receipt number, recorded by | Partial (paid or unpaid, method and date). **Missing:** balances, receipt numbers per fee, "recorded by" |
| Lunch and canteen balance (off by default) | **Missing** (only PATH lunch collected) |
| Incident log; parent sees only what is shared | Present ("Tell the parent now" switch) |
| Counsellor confidential notes; every open logged; never exported | Present on the client (see E14) |
| Emergency broadcast to parents, staff and drivers with templates and a "seen" record | Parents only, templates present. **Missing:** staff and driver audience, seen record |
| Offline: register, driver check-ins, timetable and notices, safe conflict handling | Simulated. **Missing:** service worker, real queue, conflict handling |
| Lite mode | Present (low-data mode); undermined by the 8.8 MB page |
| WCAG 2.2 AA | **Not verified.** Pinch-zoom blocked; small text; some colour-only signals |
| Onboarding (3 to 5 steps) and help page | Present (4-step tour, ? help, AI help chat) |
| Ministry or regional aggregate view (hide groups under 10) | **Missing** (parish comparison exists for the principal only) |
| School nurse (optional) | **Missing** |
| Demo mode banner and production switch | A "Demo" pill exists. **Missing:** production switch, BEFORE-REAL-DATA gate |

## Summary: top 10 problems

1. **No backend.** All data and all security live in the browser (E5, E6, E7). Nothing can be trusted.
2. **Impersonation through local storage** (E1, tested): anyone can sign in as the principal.
3. **Two-step and lockout can be bypassed** (E2, E8, tested).
4. **Shared, hard-coded PINs and on-screen codes** (E3, E4).
5. **Teachers can see every student** (E9 / B5); counselling notes are protected only by a client-side prompt (E14).
6. **No tamper-proof audit trail, no real sessions or device sign-out** (E11, E12, E13).
7. **Real school names in demo data**, contrary to your rule; children's data would be sent to an AI service (E19).
8. **Performance and accessibility:** 8.8 MB page, pinch-zoom blocked, small text (B7, B8).
9. **Looks AI-made:** glass, gradients, emoji, iOS imitation, crowded home screens, brand colours not used (section G).
10. **Missing launch features:** PDF report cards, Ministry view, real offline mode, teacher approval of absence notes, configurable grading, terms and thresholds, messaging safeguards, and the BEFORE-REAL-DATA gate (section H).

## Plan to fix them

The current demo stays as a clickable demo with fake data. Stage 2 onwards builds a new project, following your brief's architecture:

1. **Stage 2:**
   - Architecture: React, Vite, TypeScript, Tailwind and a PWA, on the Supabase free tier, hosted free on Cloudflare Pages or Netlify.
   - Database schema with `school_id` on every row.
   - Role and permission matrix, and the list of server functions.
   - A design guide in the existing green, gold and black brand: one type family (Inter), 16 px body text, an 8-point spacing scale, Lucide icons, no glass, gradients or emoji.
2. **Stage 3:**
   - SQL migrations, RLS on every table, and server functions for every write.
   - An append-only audit log, soft delete with 30-day recovery, and rate limits.
   - Automated tests proving cross-role access fails (fixes E1 to E14 and E17).
3. **Stage 4:**
   - Real sign-in: email OTP or password for parents and students; password plus TOTP for staff, and required for admins.
   - Sessions, timeouts and a device list.
   - Onboarding, and a simple home screen per role.
4. **Stage 5:** the features in section H, in the order your brief gives.
5. **Stage 6:**
   - A service worker with an offline queue and conflict handling, and lite mode.
   - WCAG 2.2 AA checks, performance budgets with Lighthouse, and end-to-end tests.
6. **Stage 7:**
   - Demo seed data with invented schools only, and a README.
   - BEFORE-REAL-DATA.md, the production switch, the launch checklist and the rollout plan.

**What needs you (do not invent):** pilot school and contact; attorney; data protection officer; grading scales and attendance threshold; SMS and payment providers and budget; support contact; Ministry contact; whether to keep the current logo and colours.

**Waiting for your "go" before Stage 2.**
