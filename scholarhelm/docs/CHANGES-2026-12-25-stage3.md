# Changes, Friday 25 December 2026: Stage 3, motion and micro-interactions

The owner's master prompt of 25 December 2026 (word for word in `SPEC.md`), Stage 3 only: "MOTION AND MICRO-INTERACTIONS. Make motion feel smooth and expensive, never busy." The owner's go-ahead ("start", 25 December 2026) is recorded in `SPEC.md`; the decisions are 134 to 144 in `OWNER-DECISIONS.md`. Stage 4 has not been started.

The look of Stage 2 is unchanged: the flat page, one green accent, neutral badges and the real logo. The layout, navigation, sign-in flow and the V20 open-from-card and close-into-card movement are kept.

Frame pictures, 390 px wide at device scale 2: `design/v24/` (list at the end).

## The ten rules, and where each is done

| Rule | Preview (`docs/design/ScholarHelm-JA-demo.html`) | Real app (`app/`) |
|---|---|---|
| 1. Two curves only | `--ease` and `--spring` in `scripts/demo-parts/v24.css`. A build step, `scripts/demo-v24-patches.py`, rewrites every older transition and animation in the owner's file and the earlier layers to one of the two (248 curves; overshooting curves become `--spring`, all others `--ease`), and 9 curves written in scripts. A small wrapper makes animations started from code use the two curves too | `--ease` and `--spring` in `src/styles.css`; the older names (`--sh-ease`, `--sh-ios`, `--sh-spring`) now point at them. Tailwind's own curves are switched off and its transition utilities use `--ease`. `zoomNav.ts` uses `--ease` (it had `cubic-bezier(.22,.9,.24,1)`). Constants in `src/lib/motion.ts` |
| 2. Screen changes | A new screen's parts fade and rise 8 px over 0.3 s; going back they settle down 8 px. V20 open-from-card and close-into-card kept | `.sh-page` fades and rises 8 px over 0.3 s; going back (`data-dir="back"`) it settles down 8 px. V20 kept |
| 3. Stagger | Parts and list rows arrive 50 ms apart, at most 6 staggered; the delays are cleared when the entrance ends | The same (0 to 250 ms); the shell sets `data-entered` 0.6 s later and every delay goes |
| 4. Press | Rows fade in a grey layer (`#d1d1d6` Day, `#3a3a3c` Night), no shrinking; buttons 0.97 in 0.12 s and back with `--spring`. 64 older press looks (shrinks, colour changes) are taken out by the build step | `.sh-row` grey layer on list rows (`ListRow`, the rows that open in Marks, Progress, the primary overview, slips, early warnings); buttons and cards 0.97 in 0.12 s, back with `--spring` |
| 5. Numbers, rings, bars | Attendance and marks count up once over 0.6 s on `--ease` and end on the exact number; rings are uncovered by a turning mask (transform), bars grow by `scaleX`; once per screen per visit | `useCountUp` and `CountUp` in `src/design/bold.tsx` (the hero number, marks per subject, the primary progress attendance); `Ring` is uncovered by a turning mask; bars grow by `scaleX`; once per screen per visit |
| 6. Sheets | Slide up with `--ease`, the dim fades in (a layer, not a colour change); swipe down to close; the "Directory problems" sheet fits the screen | Confirm boxes are bottom sheets on phones (centred on a computer), slide up with `--ease`, the dim fades in, swipe down from the handle or title bar closes them |
| 7. Transform and opacity only | 71 transitions of other properties are taken out by the build step (background, colour, border colour, corner radius, bottom, shadow, grid rows, margin, stroke, width); the switch's green, the sheet dim, chips and the pulses use layers that fade; V20's ghost no longer animates its corner radius, the screen behind no longer blurs, the card you come back to no longer glows | The same approach: the segmented control's thumb slides (transform), the switch's green fades in, the tab bar's pill fades and pops, the top bar's hairline fades in, rows that open in place push what follows by transform (not the height), the V20 glow is a small spring |
| 8. Safe areas | Bottom sheets, the picker sheet, the passkey sheet and the tab bar use `env(safe-area-inset-*)` | The top bar clears the notch; the tab bar's sides; bottom sheets clear the home bar; the bus sheet already did |
| 9. Reduce Motion | The phone's setting or Settings > Reduce Motion; reacts at once (a `matchMedia` change listener and a watch on the setting); running animations jump to the end, loops stop | The same, in `src/lib/motion.ts` (`installMotion`), with the CSS rules for both |
| 10. In the background | A `visibilitychange` handler sets a class that pauses CSS animations and stops transitions, and pauses animations started from code; the bus simulation keeps its clock but does not animate while hidden | The same (`sh-hidden` class) |

The V20 reveal stays a `clip-path` (the prompt allows it if it performs). Measured in headless Chromium on the build machine, which has no graphics card: frames during open and close had a median of 16.7 ms at normal speed and at 4 times CPU slow-down, in both the preview and the real app. The few long frames at 4 times slow-down (up to 200 ms in the preview, 83 ms in the app) come when the new screen is built at the tap, not during the movement. A real phone with a graphics card should do better; this was not measured on a phone.

## The two fixes from the Stage 2 check

- **(a) Teacher's Register:** after "Send to Every Parent's Phone" the next tab tap was briefly blocked. Cause: a template chip puts the cursor in the message box, which hides the tab bar while the keyboard is up (the owner's design); after sending, the screen was redrawn but the "typing" state stayed. Now sending takes the cursor out of the box and the redraw clears the state when no box has the cursor. The tab bar still hides while the keyboard is up; tapping off the box brings it back.
- **(b) Admin's "Directory problems":** the sheet was 2,125 px tall with Cancel far below the screen, so it stayed over the tab bar. Now it is never taller than the screen, its list scrolls inside it, Cancel stays at the bottom over a soft fade, and a swipe down closes it.

## Tests (all run on 25 December 2026, on this machine)

Real app:
- `npx tsc -p tsconfig.app.json --noEmit`: no errors.
- `npx vitest run`: 25 files, 170 tests passed.
- New `src/lib/motion.test.ts` (11 tests, in the run above): the tokens are exactly the two curves; no other `cubic-bezier` anywhere in `src/`; no keyword curve on any transition or animation; transitions move only transform and opacity; keyframes change only transform and opacity; Tailwind's utilities use `--ease`; the curve maths starts at 0, ends at exactly 1, never goes back, and the spring overshoots.
- New `e2e/v24-motion.spec.ts` (8 tests): every animation recorded while signing in, visiting every tab, opening a screen out of a card and back, and opening a sheet uses only transform and opacity (clip-path only for V20) on the two curves; the stagger delays are 0 and 50 ms and at most 250 ms, and none is left after the entrance; going back sets the reverse; the attendance number counts through other numbers, never passes the final number, ends on it, and does not count again on a second visit; a sheet sits on the bottom edge, slides in, springs back after a short drag and closes after a long one (nobody is signed out); Reduce Motion from the phone turned on while the app is open, and from Settings turned on then off: nothing running, everything at full opacity, the number at its final value, movement back when turned off; with the app hidden the loops are paused and the class is set, and they run again when it is back; a pressed row goes grey and does not shrink, a pressed button is at 0.97.
- `e2e/v20-zoom.spec.ts` (9 tests): passed.
- Full phone project as CI runs it (`npx playwright test --project=phone --trace off`): 157 passed, 106 skipped (the picture runs that need a switch such as `V24_SHOTS=1`, and the other skips the project already had), 0 failed, in 11.8 minutes.
- `node scripts/check-tokens.mjs`: 0 colours outside the tokens. `check-strings`: 0. `check-syntax`: 0 faults.
- No existing test asserted the old curves, so none had to be changed.

Preview (rebuilt with `python3 scripts/build-polished-demo.py`, 280 patches):
- Every test account, Day and Night, 390 px, at Manning's High (Westmoreland, high: parent, student, teacher, admin) and Constant Spring Primary & Junior High (St. Andrew, primary: parent, teacher, admin): 1,102 screens, 1,000 taps. No console errors, no sideways scroll, no "Demo High". Every animation seen (328 kinds) uses only transform and opacity (clip-path only for V20) on the two curves. The only problems reported were 8 "tab could not be tapped" on the teacher's Register right after a template chip put the cursor in the message box (the keyboard-up state described in fix (a)); a second run of the teacher account at Manning's High, Day and Night, that closes the keyboard first, as a person would, reported 0 problems (216 screens, 204 taps).
- Motion checks (20, all passed): stagger delays 0 to 250 ms during the entrance and none after; going back uses the reverse; the hero number counts up once and ends on its value; rings swept and bars drawn by transform; the "Directory problems" sheet fits (top 24 px, bottom 844 px, Cancel at 826 px), closes by a swipe down and springs back after a short drag; full-screen panels close by dragging their bar; a pressed row is grey `#d1d1d6` and does not shrink; a pressed button is at 0.97 and returns on `--spring`; Reduce Motion from the phone, from Settings, and turned on and off while open: nothing moving, full opacity; hidden: loops paused, running again after; fix (a): the next tab tap works straight after sending.
- Every curve in the built file was listed: none other than the two (`linear` appears only in gradients).

CI after the push (commit `299e3d0`): all three jobs passed (App: types, unit tests, build, package audit; Database, API and browser tests; Every screen at six sizes, Day and Night).

## Not done, and why

- No measurement on a real phone (none here); the performance numbers are from headless Chromium.
- Colour changes that used to fade now change at once, because the prompt allows only transform and opacity to move: text colour on tabs and segments, hover colours on a computer, and in the preview the bus sheet's position and the page corner behind an open sheet.
- A ring whose value changes later, while the screen is open, jumps to the new value (it draws once only).

## Pictures (`design/v24/`)

Preview: `demo-screen-change-000ms.png` to `-450ms.png` (6 frames), `demo-sheet-open-000ms.png` to `-420ms.png` (5), `demo-press-row-day.png`, `demo-press-row-night.png`, `demo-press-button-day.png`, `demo-press-button-night.png`, `demo-count-up-000ms.png`, `-150ms`, `-300ms`, `-700ms`.

Real app: `app-screen-change-000ms.png` to `-600ms.png` (6), `app-sheet-open-000ms.png` to `-420ms.png` (5), `app-press-row.png`, `app-press-button.png`, `app-count-up-000ms.png`, `-150ms`, `-300ms`, `-700ms`. Made by `e2e/v24-shots.spec.ts` with `V24_SHOTS=1`. The count-up pictures are taken with the page's frame clock slowed 8 times, so each shows the count at that moment of its own 0.6 s.
