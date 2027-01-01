# Smooth scrolling and going back (Thursday 31 December 2026)

Your words:

- "there should be a back button on all pages to go back and allow mobille users to be able to swipe just like iphone to go back"
- "i need everytime i want to scrool i scrool and there is no lag or bug"

Both are done, in the app and in the preview. Pictures and a short recording: `design/scroll-back/` (listed at the end).

## 1. Scrolling is smooth now

We measured scrolling on a slow phone (an iPhone-sized screen with the processor slowed down four times) and counted the frames the screen failed to draw in time. More than 5 in 100 missed frames feels like a stutter.

| Screen | Before: missed frames | After: missed frames |
|---|---|---|
| App, School admin, People (the longest list) | 26.4 in 100 | 0.2 in 100 |
| App, School admin, Today | 12.7 | 0 |
| App, School admin, Settings | 8.9 | 0.1 |
| App, Student, Today | 15.8 | 0 |
| App, Student, Me | 16.6 | 0 |
| App, Parent, Settings | not measured | 0.2 |
| App, Teacher, Today and Settings | not measured | 0 and 0.4 |
| Preview, Parent, Settings | 23.8 | 0.6 |
| Preview, Student, Settings | 23.0 | 0.1 |
| Preview, Student, Me | 19.1 | 0 |
| Preview, Student, Timetable | 8.8 | 0.8 |
| Preview, Teacher, Settings | 22.6 | 0.1 |
| Preview, Teacher, Office | 11.7 | 0 |
| Preview, School admin, People | 18.1 | 0.3 |
| Preview, School admin, Settings | 22.3 | 0.5 |

Every screen is now under the 5 in 100 target, and the slowest frames (the 95th in 100) take 16.8 thousandths of a second or less, which is one screen refresh. The full numbers are in `design/scroll-back/frame-numbers.md` and in the picture `design/scroll-back/frame-numbers.png`.

What was fixed:

1. **The soft light behind the screens no longer follows the scroll.** It used to slide a little as you scrolled, which made the phone redraw the whole light on every scrolled frame. This was the main cause of the stutter. Now it drifts very slowly on its own (one slow sway every 64 seconds) and stays still with Reduce Motion or Lite mode. It looks the same.
2. **Cards no longer blur what is behind them.** Behind a card there is only the soft light, which is already smooth, so a card looks the same with or without the blur, but the blur cost frames while scrolling (the School admin's People list is one card 8,700 points tall). The bars at the top, the tab bar and the sheets keep their frosted glass.
3. **Nothing holds up a scroll.** In the preview, a few finger listeners could make the page wait before it scrolled; now none do. The swipe back starts only in a thin strip at the left edge (see below), and the sheet you drag down takes its own finger.
4. **No redraw in the middle of a scroll.** In the preview, the timetable redrew itself every minute and the parent's Home every 30 seconds, even while you were scrolling, which cut the glide short. Now they wait until the page has been still for a third of a second.
5. **The top bar stays put again in the preview** while the page scrolls (a page setting had turned it off).
6. **The @Helm button in the preview** had two parts of the preview moving it back and forth; now one part places it, once.
7. **Back puts you where you were.** In the preview, going back to a screen now scrolls it to where you left it (the app already did this).

## 2. A back button on every page

Every screen that is not one of the tabs at the bottom has the round back button at the top left (40 points across, a 44 point area to tap). We checked every such screen for all four roles (parent, student, teacher, school admin): every page each role may open, the Settings pages, the pages opened from lists (a class, a child's fees, a message, a bus), and the full-screen tools in the preview (the Board Pack and the others). A test now opens each one, checks the button is there, taps it, and checks you are back on the exact screen you came from.

Two small things were wrong and are fixed:

- **The Privacy Policy**, opened from Privacy or Settings, went back to the sign-in screen instead of the page you opened it from. It now goes back to that page.
- **Add child** opens straight into the full-screen camera. Its round close button at the top left (as on the iPhone camera) is its back; opened from a link, it used to be able to leave the app, and now it goes to My Children.
- **In the preview**, the parent's Messages opened from Notes went back to Home; it now goes back to Notes.

## 3. Swipe back, like on an iPhone

On a phone, on every screen with the back button, put your finger at the very left edge and slide it right:

- the screen follows your finger, and the screen you came from peeks out underneath, a little to the left and slightly dim, sliding into place as you go;
- let go past about a third of the way across, or with a quick flick, and you are back;
- let go early and the screen springs back.

It never happens while a sheet or pop-up is open, on the map, in a box you type in, or on a row that scrolls sideways. Moving your finger up or down from the edge still scrolls the page. Tapping at the very edge still taps what is there. With Reduce Motion on, nothing follows your finger, but a full swipe still takes you back. The sign-in steps that have a back button can be swiped back too.

On an iPhone in Safari, Safari has its own edge swipe. If Safari takes the finger first, ours steps aside, so you never go back twice. In the store app on the iPhone, the system's own swipe is off (Apple's default, which we keep), so ours is the only one.

The preview has the same swipe, from the same thin strip at the left edge.

## 4. Android's own back

Android phones have a back button or a back swipe from the side. In the store app it now does what you would expect, in this order:

1. if a sheet or pop-up is open, it closes;
2. on an inner screen, it goes back one screen;
3. on another tab, it goes to Home (or Today);
4. on Home, it leaves the app, as every Android app does.

In a web browser the browser's own back is used, as before. Nothing new was installed: the free Capacitor App part was already in the app.

Also in this change: on Forgot password and Set up your account, the box you reach with the keyboard now shows a clear emerald ring (a check of all screens found it missing there).

## Choices made for you (please say if you want them different)

- **How far to swipe.** A little over a third of the screen, or a quick flick, as on an iPhone.
- **The edge strip is 20 points wide.** Wider would catch more swipes but also more taps meant for the page.
- **The light's sway** takes 64 seconds each way and moves only a few points, so you will hardly notice it moving; it just feels alive.
- **Cards keep their warm glass colour** (the same see-through warm surface) without the live blur. Side by side you would be hard pressed to tell the difference.
- **Add child's camera** keeps its round close button (an "x", as on the iPhone camera) rather than an arrow; it takes you back.

## What changed in the files

- App: `app/src/shell/edgeSwipe.ts` (new: the swipe back), `app/src/shell/androidBack.ts` (new: Android's back), `app/src/shell/AppShell.tsx`, `app/src/shell/zoomNav.ts` (keeps how the last screen looked, for the peek), `app/src/auth/AuthLayout.tsx`, `app/src/screens/legal/PrivacyPolicy.tsx`, `app/src/screens/children/AddChild.tsx`, `app/src/main.tsx`, `app/src/styles.css` (the light, the cards, the strip, long lists).
- Preview: layer v47 (`scripts/demo-v47-patches.py`, `scripts/demo-parts/v47.js`, `scripts/demo-parts/v47.css`), registered in `scripts/build-polished-demo.py`, and small fixes in `scripts/demo-parts/theme.css`, `v21admin.js`, `v24.js`, `v27.js`, `v37.js`, `v43.js`, `v45.js`; `docs/design/ScholarHelm-JA-demo.html` rebuilt.
- Tests (new): `app/e2e/back-swipe.spec.ts` (app), `app/e2e/back-swipe-preview.spec.ts` (preview), `app/src/shell/edgeSwipe.test.ts` and `app/src/shell/androidBack.test.ts`. One existing test, `app/e2e/immersive-cp1.spec.ts`, checked the old blur on cards and the old scroll-linked light; it now checks the new design (no blur on cards, a slow light that never follows the scroll).

## Tests

- Type check, the text checks (0 findings), the colour checks (0) and the syntax check are clean; the app builds.
- Unit tests: 381 of 381 pass (including the new swipe and Android back checks, and the rule that only smooth movements and the two house curves are used).
- The new checks pass: `back-swipe.spec.ts` (every inner screen for the 4 roles has the back button and it returns to the exact screen before; the swipe follows the finger, goes back on a long swipe or flick, springs back on a short one, never scrolls sideways by mistake, never fires with a sheet open, and with Reduce Motion) and `back-swipe-preview.spec.ts` (the same in the preview, plus back keeps your place, passive touch, one scroller, a still light, no card blur).
- The full phone test run: 401 passed, 211 skipped (as before: other sizes, or no robot-check key), 18 failed and 5 did not run on the first go. None were caused by this change: the shared test database was full of rows left by earlier runs (extra devices, a doubled welfare note, an old conversation) and one check could not find the database tool in that window. After reloading the demo school, all 48 tests in those 7 files pass. Two of them (the safe-area check and the pressed-button check on Settings) also failed on the first try in the online checks, and that one was mine: a first version drew only the rows near the screen in long lists and guessed the height of the rest, so a long list of signed-in devices could shift at its end. That rule is gone (People scrolls even more smoothly without it, 0.2 missed frames in 100), and both checks pass after the other tests, in the same order as the full run.

## Pictures

In `design/scroll-back/`:

- `frame-numbers.png` and `frame-numbers.md`: missed frames before and after, screen by screen.
- `swipe-back-iphone.webm`: the swipe back in the app on an iPhone-sized screen (a short swipe springs back, a longer one goes back to Notes).
- `swipe-back-mid.png`: the middle of a swipe: Notices follows the finger, Notes peeks out underneath.
- `back-button-parent.png`, `back-button-student.png`, `back-button-teacher.png`, `back-button-school-admin.png`: the back button on an inner page for each role.
