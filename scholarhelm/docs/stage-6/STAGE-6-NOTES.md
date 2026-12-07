# Stage 6 notes: offline, low data, accessibility, speed, tests

Date: 7 December 2026. Demo data only: the fake "Demo High School" and invented people.

## What works (tested)

### Smaller first download
| | Before (Stage 5) | Now |
|---|---|---|
| Main code, compressed | 172 KB | 72 KB |
| Everything for the sign-in page | about 230 KB (with font) | 86 KB |
| Font | Inter, 48 KB, plus other languages in the offline cache | The phone's own font, no download |

What changed:
- **Supabase library.** Only the two parts the app uses are shipped: sign-in, and the database API. Live updates, file storage and edge functions are left out, which saves about 27 KB.
- **Preact.** It replaces React's renderer in the phone build. It runs the same components and is 4 KB instead of 65 KB. Every browser test runs against this build; unit tests still use React.
- **Loaded only when needed:**
  - each role's Today screen, so a parent's phone never downloads the admin screens;
  - the first-run and authenticator screens;
  - the password screens.
- **Fonts.** The app uses the phone's own font. See decision 1.
- **Opening screen.** The page shows a green "ScholarHelm JA - Opening the app…" screen straight from the HTML, before any code arrives. This is allowed by the security policy through a fingerprint of that one style (tested with the policy enforced).
- **Connection.** The connection to Supabase starts while the code downloads.
- **Fewer repeat requests.** The demo-banner status is asked for once per page load, not once per screen.

### Speed (measured)
| Test | First paint | Ready to use |
|---|---|---|
| Lighthouse, standard phone test (1.6 Mbps, 150 ms delay, slow CPU) | 1.2 s | 1.7 s |
| Real browser, slow 3G (400 kbps, 400 ms delay, phone CPU slowed 4 times), **first visit** | 0.5 s | 2.8 s |
| Same, **every later visit**: the app's files are on the phone | 0.1 s | 0.2 s |
| Lighthouse's own slow-3G estimate (simulated, cautious) | 4.0 s | 4.8 s |

- **Lighthouse scores on the sign-in page: Performance 100, Accessibility 100, Best practices 100, SEO 100.**
- **Honest reading of the 3-second target on slow 3G:**
  - Met in a real browser on a local test server.
  - Lighthouse's cautious simulation says about 4.8 s for a first visit.
  - On the real internet, connecting to the server adds about one or two extra 400 ms round trips. So on a true slow-3G line, the **first ever visit** will take about 3 to 4 s (GUESS).
  - **Every later visit opens in well under 1 second, even with no signal.**
- Signed-in screens were not measured with Lighthouse, because it cannot sign in. They load their own small piece (about 2 to 6 KB) after sign-in.

### Offline
- **The app opens with no signal.** Its own files are kept on the phone.
- **Saved copies.** Each screen shows the last copy it loaded, clearly marked "Saved copy from 9:14 am. It may be out of date." with a "Try again" button. (Tested: a parent reloads the app with no signal and sees their children.)
- **Driver's roster.** It is kept too, so a driver who loses signal mid-route can reopen it and keep tapping children on and off. The taps are sent when the signal returns. (Tested.)
- **Rules for saved copies:**
  - at most 60, each for at most 7 days;
  - wiped on sign-out, including the automatic sign-out after inactivity (tested);
  - another person's copies are wiped when someone else signs in on the phone;
  - never kept: school-wide lists (People, Fees overview, Alerts), Ministry views and counsellor notes.
- **They are not encrypted on the phone.** See SECURITY-REVIEW and decision 2.

### Accessibility
- **Automated checks:** axe-core checks WCAG 2.2 A and AA on 34 screens across all six roles, at phone size. Any serious or critical problem fails the test. All pass.
- **Two real problems the checks found, now fixed:**
  - links inside text were told apart only by colour; all links are now underlined;
  - one button was announced as "Search" while it showed "Find".
- **What was already in place:** keyboard and screen-reader basics (skip link, focus moving to each page title, labelled controls, 48-pixel touch targets), "Larger text" and "High contrast" settings, and respect for "reduce motion".
- **Not done:** a person who uses a screen reader (TalkBack on Android) should still try the main tasks. Automated checks catch only part of the problems. See owner item 1.

### End-to-end tests, per role
These are 34 browser tests at phone size, against the same build that would go live:

| Role or area | What is tested |
|---|---|
| Every role | Signs in, sees Today, and is refused other roles' pages. |
| Attendance | The teacher takes the register, the parent is alerted and sends a note, the teacher approves it. |
| Learning | The teacher adds marks, homework and notices; the student and parent see them. |
| Messages | Parent and teacher messaging, during school hours. |
| Bus | The driver checks a child on, including with no signal and after reopening the app; the parent sees it. |
| Office | Incident, Alerts review, emergency broadcast, a fee payment, People, and what the parent sees. |
| Offline | Reopening the app with no signal; sign-out wipes saved copies. |
| Accessibility | The axe checks above. |

## Test results

| Check | Result |
|---|---|
| Type check (strict) | Passed |
| Unit tests | 43 passed |
| Browser tests (`npx playwright test`) | 34 passed. 8 screenshot tests are skipped unless asked for. |
| Database tests | 26 schema checks and 431 pgTAP tests passed (unchanged in this stage) |
| API tests | 26 passed |
| Security policy enforced, sign-in and Today | No policy errors |
| `npm audit` (what reaches phones) | 0 vulnerabilities |
| `npm audit` (including build tools) | 4 moderate, in build-time tools only, unchanged |

## What does not work yet

- **Forms are not saved offline.** These are absence notes, messages, homework and marks. They need a signal. Only the driver's taps wait to send.
- **Lock-screen notifications.** There are none yet; alerts appear inside the app. Free web push needs a key pair that only you should create; the steps come in the Stage 7 launch checklist.
- **The offline cache downloads every screen.** On install, the app also downloads every screen for later (about 440 KB, once), so it can open offline. On a very tight data plan that is a cost; the alternative is that screens not yet opened do not work offline.
- **The Lighthouse slow-3G simulation** is above 3 seconds for a first visit, as explained above.

## Decisions for you (the owner)

1. **Font:** keep the phone's own font, which is free to download, or bring back Inter (48 KB more on the first visit)?
2. **Saved copies on the phone:** keep them for every role, or switch them off for some roles (for example staff)? Attorney to confirm.
3. **Preact instead of React:** the same code, much smaller. If a future library needs real React, it can be switched back with one setting (`SCHOLARHELM_REACT=1`), at a cost of about 60 KB.
4. Earlier decisions are still open: see the Stage 4 and Stage 5 notes.

## Things only you can provide

1. **Testing with a screen reader:** a parent or teacher who uses TalkBack, before launch.
2. **A real phone test** on a slow connection in Jamaica, on a typical low-cost Android phone (GUESS: the most common phones in your schools).

## Files changed in this stage

**App**
- `app/src/lib/supabase.ts`: the slim client.
- `app/src/lib/offlineCache.ts` and `offlineCache.test.ts`: saved copies.
- `app/src/lib/useRpc.ts`, `app/src/auth/AuthProvider.tsx`, `app/src/design/states.tsx`, `app/src/screens/bus/Roster.tsx`: use the saved copies.
- `app/src/screens/Today.tsx`, `app/src/auth/Gate.tsx`, `app/src/App.tsx`: screens loaded only when needed.
- `app/vite.config.ts`: Preact, the opening-screen style and its fingerprint, the Supabase connection head start.
- `app/index.html` and `app/public/robots.txt`.
- `app/src/styles.css`: the phone's own font, and underlined links.

**Tests**
- `app/e2e/a11y.spec.ts`
- `app/e2e/offline.spec.ts`
- `app/e2e/bus.spec.ts`: adds reopening the roster with no signal.

**Docs**
- `docs/stage-3/SECURITY-REVIEW.md`: Stage 6 updates.
- `docs/stage-4/screenshots/`: refreshed with the phone's own font.
