# Polish prompt v3, Stages 4 and 5: make everything work, security, all tests

8 December 2026. "Before" means commit `5f4e917`, the app just before this polish round began. "After" means the app now.

> **Update after the v4 prompt:** the Apple and Google buttons are shown again, as your v4 sign-in flow requires. Tapping one says it is not set up yet until it is switched on. See `V4-STAGE-0-BEFORE-RECORD.md`.

## Stage 4: make everything work (real app)

### How it was checked

A new check, `app/e2e/audit.spec.ts`, runs only when asked (`AUDIT=<file> npx playwright test audit`). It signs in as each demo role and opens every screen it can reach. It follows every in-app link, lists every button, and fails if a link leads to "Page not found" or the page throws an error.

The roles checked were student, parent, teacher, guidance (demo.teacher5), dean (demo.teacher6), school admin, driver and Ministry.

| Role | Screens opened | Links to nowhere | Page errors |
|---|---|---|---|
| Student | 14 | 0 | 0 |
| Parent | 16 | 0 | 0 |
| Teacher | 18 | 0 | 0 |
| Guidance | 16 | 0 | 0 |
| Dean | 16 | 0 | 0 |
| School admin | 20 | 0 | 0 |
| Driver | 10 | 0 | 0 |
| Ministry Reports | 11 | 0 | 0 |

- The only greyed-out buttons are ones waiting for a form to be filled in, such as "Send report" before anything is typed, "Save marks" before a mark changes, and "Send now" before a message is written. That is on purpose.
- A code search found no button in the app screens with nothing attached. The only ones are on the developer-only design page, which is not in the built app.

### Dead or not-yet-working buttons, and what was done

| Button | Before | After |
|---|---|---|
| Continue with Apple | Shown. Tapping it explained that it was not set up. | **Hidden.** It needs a paid Apple Developer account. It is wired to Supabase sign-in and appears if `VITE_APPLE_SIGN_IN=on`. [Owner to fill in: Apple sign-in, yes or no] |
| Continue with Google | Shown. Tapping it explained that it was not set up. | **Hidden until switched on.** Google sign-in is free. It is now wired to Supabase sign-in and appears when `VITE_GOOGLE_SIGN_IN=on`, once the owner has created a Google Cloud sign-in key and added it in Supabase. New accounts still cannot be created this way, because sign-up is off (`enable_signup: false`). Linking a Google sign-in to an existing account is to be tested when it is switched on (GUESS that Supabase links accounts with the same confirmed email). |
| Text Me a Code | Explains that text messages are switched off. | No change. It is off until an SMS provider is chosen, as already decided. [Owner to fill in: SMS provider] |
| Listen (read aloud) | Not in the real app. | Nothing to fix. |
| AI features (S Automation, Study Assistant, Lesson Plans, Question Papers, report comments) | Not in the real app. | Nothing to fix. They stay out until a provider is chosen. [Owner to fill in: AI provider and budget; attorney to confirm sending student data to an AI service] |
| Activity saving | Already in Supabase in the real app. | No change. |
| Pay by card | The real app already says "Pay at the bursary". | No change. [Owner to fill in: payment provider] |
| Gate security | No such role. | Marked "Not available yet" (see the admin note). |

The demo file's dead and Claude-only buttons are listed in `DEMO-FILE-NOTES.md`.

## Stage 4: security (real app)

- **Nothing weakened.** No database rule, server function or security test was changed in this polish round.
- **Every role check happens on the server.**
  - Database tests: **539 of 539 passed**. These include parent tests that refuse another child's record, attendance, incidents, absence notes and consent, and that refuse the school-wide fee overview to parents.
  - API tests against the running server: **34 of 34 passed**.
- **A parent's phone never receives other families' data.** Every read goes through the database's own rules, which the tests above check. There is no school-wide list in the browser hidden only by a click rule.
- **Offline copy:** already encrypted (AES-GCM, key kept on the phone and not exportable) and wiped on sign-out (`lib/offlineCache.ts`, 14 tests). No change.
- **Secrets:** the built app contains only the project URL and the public anon key (checked: role "anon"). There is no service key, secret key or JWT secret.
- **Dependencies:** `npm audit --omit=dev`: **0 vulnerabilities in what ships to phones.** The full `npm audit` lists 4 moderate warnings in `glob` and `minimatch`, which are build tools only and never reach a phone.
- **Outside scripts:** the real app loads no outside scripts. pdf.js, SheetJS and qrcode-generator are only in the demo file.
- **The "All data is encrypted" wording** is not in the real app.

### Other fixes found while measuring

- The sign-in logo was a 57 KB picture shown at 96 px. It is now a 12 KB copy sized for phones (`brand/logo-192.webp`), loaded early. It is also now stored on the phone, so the logo shows with no signal.
- An unused 74 KB icon (`brand/icon-180.png`) was being stored on every phone. It has been removed. The original is in the handover `brand` folder.
- The More screen now downloads only when it is opened.

## Stage 5: all tests (real results)

| Test | Result |
|---|---|
| Type check | Passed |
| Unit tests | 63 of 63 passed |
| End-to-end, including accessibility (axe) and cross-role access | 43 passed, 30 skipped, 0 failed. The skipped ones are the wider-screen and offline-only copies, plus the two review tools that run only when asked. |
| Every-screen check (new) | 8 of 8 roles passed |
| Database security tests (pgTAP) | 539 of 539 passed |
| API security tests | 34 of 34 passed |

## Stage 5: size and speed, before and after

| Measure | Before (`5f4e917`) | After |
|---|---|---|
| First download (JS and CSS, gzip) | 77.9 KB | 79.4 KB (+1.5 KB) |
| All JS and CSS (gzip) | 151.5 KB | 158.1 KB |
| Kept on the phone for offline use | 471.6 KB | 501.9 KB |
| Lighthouse Performance, sign-in page (3 runs) | 99, 100, 100 | 99, 100, 100 |
| Lighthouse Accessibility, Best practices, SEO | 100, 100, 100 | 100, 100, 100 |
| Largest paint (3 runs) | 1.4, 1.5, 1.7 s | 1.6, 1.7, 1.5 s |
| Layout shift | 0.007 to 0.009 | 0.008 |

**Honest reading:**
- The first download is 1.5 KB bigger (about 2%). That is the sign-in screen and look you asked to have back: the role picker, the logo header and the pastel background.
- The offline store is 30 KB bigger. 12 KB of that is the logo, which was not stored before. The rest is the new screens' code.
- The Lighthouse scores are the same.
- Lighthouse cannot sign in, so only the sign-in page was measured, as in Stage 6.

## What you need to decide

- Apple sign-in, yes or no. It needs a paid Apple Developer account.
- Google sign-in: create the free Google Cloud key when you want it switched on.
- SMS provider, AI provider, payment provider, gate security, as listed before.
