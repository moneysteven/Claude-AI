# Master fix, Checkpoint 3: motion (Saturday 2 January 2027)

The owner's master fix prompt, Checkpoint 3. Only motion and the controls the prompt names. No colours, layout,
wording or grade rules changed. Transform and opacity only, apart from the Appearance circle the owner asked for
(a clip-path circle inside a View Transition). Decisions 472 to 478. The work is in both places:

- **The real app:** `src/lib/theme.ts`, `build/themeCss.ts` (with `vite.config.ts`), `src/design/HoldButton.tsx`,
  `src/design/PullToRefresh.tsx`, `src/lib/useRpc.ts`, `src/screens/account/Settings.tsx`, the screens that now
  use the two new controls, and `src/styles.css`.
- **The preview:** `scripts/demo-parts/cp3.js`, `cp3.css` and `scripts/demo-cp3-patches.py`, the last layer
  after Checkpoint 2.

## Proof

### Measured in the browser (`app/e2e/cp3-motion-preview.spec.ts`, 8 tests, all pass)

The test records every animation as it actually reaches the browser (after the preview's own animation guard),
so it checks what runs, not what the code asks for.

| What the owner asked for | Measured |
|---|---|
| Press: scale 0.97 over 90 ms ease-out | `scale 1 → 0.97`, 90 ms, `ease-out`; computed `scale` while held: 0.97 |
| Spring back over 220 ms cubic-bezier(0.22, 1, 0.36, 1) | `scale 0.97 → 1`, 220 ms, that curve |
| Tab bar pill slides in 260 ms cubic-bezier(0.25, 1, 0.5, 1) | `transition: transform 0.26s cubic-bezier(0.25, 1, 0.5, 1)` |
| Tab views cross-fade and rise 8 px in 200 ms ease-out | `cp3-rise` (opacity 0 → 1, 8 px → 0), 0.2 s, `ease-out` |
| Sheets slide up 320 ms cubic-bezier(0.32, 0.72, 0, 1) | Your Family: `0.32s cubic-bezier(0.32, 0.72, 0, 1)` |
| Dimming and soft blur scrim, 200 ms | dim fades in over 0.2 s `ease-out`, `backdrop-filter: blur(6px)`; top bar and tab bar under it: `none` |
| Escape closes Your Family | opened by a tap or by Enter, closed by Escape both times; after the keyboard one the focus is back on the child pill |
| Theme as a circle from the tapped control, 480 ms cubic-bezier(0.4, 0, 0.2, 1) | `clip-path circle(0 → r)` on `::view-transition-new(root)`, 480 ms, that curve, centred within 1 px of the tap; still running 150 ms after the tap |
| 220 ms opacity fade fallback | without View Transitions: the old look fades 1 → 0 in 220 ms `ease-out`, no circle |
| Reduce Motion: crisp 150 ms fades | the theme fade is 150 ms; a new sheet arrives with a 0.15 s fade (`cp3-fade`) |
| Hold to confirm, 900 ms radial ring | Remove child: a quick tap does nothing and the hint lights up; at 450 ms the ring is filling; at 1.1 s the child is removed |
| Pull to refresh on Home | pulled 75 px: the pill shows, "Let go to refresh"; let go: refreshing, then it hides |
| Sign-in field shake 280 ms | `v46-shake 0.28s` |

### The real app

- `src/design/__tests__/motion-cp3.test.tsx`: Appearance (Auto by default, Dark and Light kept, the phone's
  change and the app's own change both heard, the 220 ms fade when there is no View Transition), the hold button
  (a quick tap does not confirm and nudges; 900 ms confirms; Space held confirms; disabled does nothing) and the
  screen refresh.
- `build/themeCss.test.ts`: every Night rule in `styles.css` also works when Dark is chosen in the app, and Light
  chosen in the app turns the phone's Night rules off (16 blocks each way).
- `src/lib/motion.test.ts` now lists the owner's named curves as the only ones allowed (decision 477).
- Unit tests: 70 files, 482 tests, all pass. `npm run build` passes (TypeScript strict).
- The real-app browser tests updated for the owner's new design: a pressed row and button are at 0.97
  (`v24-motion`, `design-pass`); Delete my account, Remove child, accepting an unlink request and Unlink guardian
  are now held (`ck7-delete-account`, `ck7-shots`, `qr-linking`, with a new `hold()` in `e2e/helpers.ts`).
  These need the test database and run in GitHub's checks.

### The preview suite

All 23 preview suites: 166 pass, 12 skipped by design (as before), after the gate pin change below. The preview's Delete my account test now holds
the last button and checks that a quick tap only shows the hint (`ck7-preview`).

### One test adjusted, and why

The gate pin tests (`gate-pin-preview.spec.ts` and the real app's `gate-pin.spec.ts`) tap "Use my location" twice
and then drag the map. With the quicker 220 ms spring-back, the test tool's own second click scrolled the sheet
(Playwright scrolls before it clicks; no code in the app scrolled, and a person's tap never does this), which
left the map off screen for the drag. The test now brings the map into view before dragging. It checks exactly
what it did before: dragging still moves the pin and clears the note.

## Pictures (`docs/design/master-cp3/`)

- `strip-theme-circle-iphone.png`, `strip-theme-circle-desktop.png`: the circle at 0, 15, 30, 50 and 75% of its
  480 ms and at the end. Before, the whole screen cross-faded over 0.5 s (and in fact jumped, see below).
- `strip-sheet-iphone-light.png`, `-iphone-dark.png`, `-android-light.png`: Your Family rising, at a tenth of
  real speed.
- `strip-hold-light.png`, `strip-hold-dark.png`: the sheet, a quick tap (the hint), held 300 ms, held 630 ms,
  removed. `strip-hold-before.png`: before, one tap removed the child.
- `strip-pull-iphone.png`: pulling, "Let go to refresh", refreshing.
- `strip-signin-iphone-light.png`, `-iphone-dark.png`, `-android-light.png`, `-desktop-light.png`: empty,
  focused, error (the field shakes for 280 ms), loading (the spinner) and success (the green tick). Single
  pictures are `signin-<state>-<device>.png`.
- `cp3-motion-iphone.webm`: a 24-second recording on an iPhone-sized screen: a wrong password, signing in, Your
  Family up and closed with Escape, two tab changes, Dark and Light as circles, and holding Remove child.

## What was wrong and is now fixed

1. **Escape did not close Your Family** in the preview. It now does, and gives the focus back.
2. **The preview's Day/Night change never animated.** An older layer replaced the transition with an instant one
   after any tap, and another dropped any clip on the page. Both now let the Appearance change through; the
   test checks the circle is still running 150 ms after the tap, so this cannot come back unnoticed.
3. **The real app had no Appearance setting**; it only followed the phone. The Night styles are now built so
   that Auto, Light and Dark all work from one set of rules (no copied CSS to keep in step).
4. Presses, sheets, tab screens and the shimmer used older timings (0.98, 0.42 s, 0.3 to 0.55 s, 1.6 s); they now
   use the owner's numbers above.

## Not changed

- The sign-in already had floating labels, the iOS pill switch for "Shared computer" and the button that turns
  into a spinner and then a green tick (31 December redesign). Only the shake is now 280 ms.
- Removing a bus tracker stays a normal confirm (not whole-school, and easy to add back).
- The Parent Home extras the prompt lists for every checkpoint (rays turning once every 120 s, the arc lighting
  tick by tick, the Helm character in the header and the rest) are not in this checkpoint; they come with the
  checkpoints that change those parts.

## After GitHub's long browser checks (Saturday 2 January 2027, 05:00 UTC)

GitHub ran the full browser suite on commit e8e67c49: 534 passed and 11 failed. These were the first full runs of
the real app since Checkpoint 1, because the earlier runs were cancelled when newer commits replaced them, so some
of the 11 came from Checkpoints 2 and 3. All are fixed in code, or in tests that checked a design the owner has
since replaced:

| Failed test | Cause | Fix |
|---|---|---|
| Family Home header controls are 44 px (alignment) | The Helm button in the family Home header was still 48 px | The Helm button there is 44 px, like the other header controls (decision 467) |
| Colour comes only from tokens | The skeleton colours, the hold ring and the fallback fade colour were written as raw colours | The skeleton colours are token lines; the ring uses the button's own colour; the fade reads the page token |
| Blur only in the allowed places | The sheet's blurred dim (decision 476) was not on the list of allowed blurs | Added to the list as exactly one rule (`dialog::backdrop`, 6 px); lines that only switch blur off are also allowed |
| Home pill "Kemar · Gr N" | Checkpoint 2 shows the first name only (decision 467) | The test now expects the first name; the full name is still read out |
| Home school pill "Demo Primary School" | Checkpoint 2 shows the longest form of the name that fits (decision 468) | The test accepts "Demo Primary School" or "Demo Primary", and checks that the full name is read out |
| Motion: only two curves | Checkpoint 3 uses the owner's named curves (decision 477) and a linear shimmer | The test allows exactly those curves; an animation with no curve still fails |
| Reduce Motion: nothing moving (2 tests) | Checkpoint 3's Reduce Motion uses a 150 ms fade | The test allows only opacity fades of 150 ms or less, then checks that nothing at all is moving 200 ms later |
| Preview gradebook letters 1.6 px high (2 tests) | GitHub's machine has different fonts, and the letter's line box was centred rather than its capitals | Each grade letter's box is now trimmed to its capitals, so it is centred in any font. Measured with four fonts: within 0.12 px (before: up to 0.85 px off on this machine, 1.6 px on GitHub) |
| Preview uniform list "Ready: 1 of" | A real bug: a closing sheet kept the name `#panel-body` for the 420 ms it slides away, so a tick made then updated the closing sheet, and the new sheet still said "0 of 9" | The closing sheet's body loses the name. A new test ticks straight after opening and proves it (it fails without the fix) |

### Second run (commit 9ea94a10, 05:25 UTC)

The pages-at-six-sizes check passed. The database check stopped before the browser tests started: one Helm
test asked for an absence note "tomorrow" and expected the fixed date 2 January 2027. It passed at 22:35 on
1 January, Jamaica time, and failed once the run was past midnight in Jamaica (tomorrow was then 3 January).
Helm was right; the test now works out tomorrow in Jamaica when it runs. Nothing in the app changed.

### Third run (commit dc514ac9, 06:55 UTC)

The pages-at-six-sizes check passed again. One of the 2,863 database checks failed: "the set-up code is never
written to the audit log" searched the whole log for any "abcde", and random ids in the log can contain those letters by
chance. It now searches for the code itself (ABCDE-23456, with or without the dash) in the note and in the old
and new data. It still fails if the code is ever written there. Nothing in the app changed.

### Fourth run (commit ec539cb2, 08:20 UTC): the browser tests at last

All 2,863 database checks passed, then 530 browser tests passed and 6 failed. Every one of the 11 earlier
failures is fixed except the Home school name, which still showed cut off (row 1 below). This run was at about
4 a.m. Jamaica time on a Saturday, which brought out three tests tied to the time or the date:

| Failed test | Cause | Fix |
|---|---|---|
| Home header: "Demo High School" cut off | The school pill chose its name only when the header row changed width; Helm AI's button arrives in the row a moment later and narrows the pill without changing the row | The pill also watches its own width, so it picks the shorter name again (app fix) |
| Helm message box grows to 6 lines | The box grew in a step run after the screen was drawn, so right after typing it showed the old height for a moment | It now grows before the screen is drawn: no one-frame jump (app fix) |
| Home pill shows the school building | Decision 469 changed that mark to the plain cap | The test checks the cap, and still that there is no letter or shield |
| Helm absence note "Saturday 2 January 2027" | That date was written into the test for "tomorrow" | The test works out tomorrow in Jamaica when it runs |
| Helm draft before send | The chip "Draft a message to the teacher" is offered only in the afternoon and evening | The test types the same question; it still checks the draft and that nothing is sent |
| Back button, parent | Waited 5 minutes for Kemar's pill on Home, and GitHub kept no picture | Cause not found yet. The test now stops after 30 seconds and writes down what the screen shows, so the next run tells us why |

### Fifth run (commit 2cb3d5aa, 09:55 UTC)

552 browser tests passed and 2 failed. The parent back-button test passed this time, so the 5-minute wait in the
fourth run did not happen again; the test still reports what the screen shows if it ever does.

| Failed test | Cause | Fix |
|---|---|---|
| Helm morning brief "Today: Friday 1 January 2027" | Date written into the test; Helm rightly said Saturday 2 January and that it is the weekend | The test works out today in Jamaica |
| Offline reload of Home, Progress and Timetable | The test visited Progress and Timetable online and waited for each to save its copy, but left Home straight after signing in; Home's day card had not finished loading, so offline that card had no saved copy | The test waits on Home the same way, and now also checks that no part of the screen fails offline (before, it only looked for the banner) |

### Sixth run (commit 8146ef9e, rerun at 13:00 UTC)

The first attempt never started: GitHub's machine could not start its mail-testing container. The rerun: all 2,863
database checks passed; 556 browser tests passed and 2 failed.

| Failed test | Cause | Fix |
|---|---|---|
| Parent back button on every inner screen | A real app problem. Home said "Too many requests". The limit of 120 changes a minute per person was counting screen reads too: the read functions save their own read count, so the database saw each read as a change. Opening about 20 screens quickly used up a parent's changes | New migration `20270102000100_reads_not_counted_as_changes.sql`: a call to a function that counts its own reads (limit 600 a minute) is no longer also counted as a change. Changes are still limited to 120 a minute, and unknown functions and table writes still count. New database test 55 |
| Parent opens the app offline (`offline.spec.ts`) | Same as the fifth run's offline test: it went offline before Home's day card had saved its copy | Waits for Home to finish loading first, and checks that no part of Home fails offline |

### Seventh run (commit b794f60b, 14:28 UTC)

"Database, API and browser tests" passed in full, including both fixes above. "Every screen at six sizes" had 58
passed and 2 failed, both the same one screen at one size: the admin's School knowledge page at phone size, Day.
The offline helper (service worker) was started by a separate small script, `registerSW.js`. On a slow load it
could run before the app had set up its Trusted Types security policy, and the browser then blocked it. The helper
is now registered from `src/main.tsx` straight after that policy is set up (`injectRegister: false` in
`vite.config.ts`), so the order is always right. Checked in a real browser: the helper registers and there are no
security errors; unit tests 482 passed.

### Eighth run (commit 53f0c472, 16:02 UTC)

"Database, API and browser tests" passed in full again, and so did the School knowledge screen from the seventh run.
"Every screen at six sizes" failed on a different single screen: the admin's Add student page at computer size, Day,
did not finish opening within 20 seconds, so all 10 checks for that size reported it as not checked. That screen
draws straight away and loads nothing that can hang, and the screen that fails changes from run to run. GitHub keeps
no pictures of the failure, so the check script now writes into the log what the screen showed (address, whether
the title was there, how many parts were still loading, and the screen's text) when a screen does not open. The
next failure, if there is one, will show its cause.
