# Immersive design, Checkpoint 1: one warm token layer and the immersive layer (Wednesday 30 December 2026)

Your prompt: "ScholarHelm JA — Immersive Design & Readability Polish". It is kept word for word in `SPEC.md`. This is **Checkpoint 1 only**. Checkpoint 2 is not started and waits for your "next". Decisions 341 and 342 in `OWNER-DECISIONS.md`. Pictures: `design/immersive-cp1/`.

Done in both places, as you asked: the real app and the preview file (`design/ScholarHelm-JA-demo.html`, new layer v42).

Nothing moved and nothing was taken away. The layout, the exact logo, the screens, the tabs, the sign-in steps, the words and the features are the same. The page titles stay at 22, as you confirmed (decision 340). Your prompt's Checkpoint 2 asks for bigger titles, so I will ask you about that before Checkpoint 2.

## What you will see

- **Warm colours everywhere.** By Day the background is warm sunlit ivory (#F7F3EA, fading to #F1E8D6), never flat white. By Night it is a deep green-black slate (#0E1210), never flat black. Text uses your warm inks (#1B1916, #5C5549, #8A8172 by Day; #F6F3EC by Night). Lines are a soft warm brown at 11%.
- **Frosted cards.** Every card is your warm frosted surface: see-through at 78%, softly blurred (saturate 180%, blur 24 px), with a thin bright top edge. If you turn on High contrast, Solid glass or Data saver, or turn on the iPhone's Reduce Transparency, the cards go solid. On a slow, low-memory phone the blur is lighter.
- **A soft living light behind each screen.** Each role has its own gentle glow behind the screen: parents a champagne sunrise with a hint of botanical emerald, students a morning sky with emerald, teachers warm linen with a deep-emerald and champagne glow, admins calm warm stone with gold and emerald. It drifts very slightly as you scroll. It is only shapes of light made in the page's style sheet (no video, no drawing engine, nothing heavy for the phone). On a computer it fills the whole width with no hard edge. It is hidden on the Map and with High contrast.
- **The hero cards are warm emerald glass, not black.** The big card at the top of Student, Teacher and Admin Home is now deep Jamaican emerald glass with a soft champagne glow in the corner, a fine champagne edge and a faint bright top line. All writing on it is easy to read (checked: at least 6.3 to 1). On this card the Watch and Support words are a lighter orange and red so they can be read on green. The solid coloured dots keep the exact grade colours.
- **Parent Home, the school day arc.** The groove is now glass. The part of the day already passed is solid brand emerald. Before, it was the registration colour; the registration colour still shows on the pill's dot and words. The champagne sun shows where the day is now, and its soft halo breathes gently.
- **Progress, the grade ring.** The ring sits on a lifted frosted disc. When the screen opens it draws itself in along its line in 0.8 seconds. The ring is still one solid grade colour (green, orange or red), with no gradient.
- **Welcome and Find your school.** Your exact logo floats gently as a crest medallion, with a soft sheen passing over it every 6 seconds.
- **The feel of a tap.** Everything you tap gives a little, to 98%, for 0.12 seconds, then springs back. There are now only two motion curves: a smooth one for everything and a springy one for coming back. Before, a tap went to 97.5% on Apple's curve (decision 339).
- **Reduce Motion** turns all of it off. That is the iPhone's own setting, or Settings > Reduce motion in the app. The light stops drifting, the ring appears complete at once, the sun stops breathing, the crest stops floating and shining, and cards no longer lift under a mouse.

Grade colours are exactly as you locked them: Good #168A5F, Watch #E07A16 and Support #D6362B by Day; #30D158, #FF9F0A and #FF453A by Night. The app already had these values. Brand emerald and champagne are never used as grade colours.

## Item 1: cleaning up the stacked style blocks (the preview)

Over the past weeks the preview gained 30 or so style layers (v11 to v41), each adding to the one before. Many re-set the same colours with `!important` so they could beat the earlier ones.

**What was combined into one layer:**

- Every colour, surface, line, motion and shadow setting (the "tokens") now lives in one file, `scripts/demo-parts/theme.css`, loaded last. The build (new step v42, `scripts/demo-v42-patches.py` with `scripts/demo_theme_strip.py`) removes every older layer's own copy of those tokens: 953 older settings in all, 97 of which had `!important`. theme.css sets each token once for Day and once for Night, with no `!important` at all. Before removing them, I checked that every token in Day and Night came out exactly as before. The only differences are two fixes: in High contrast, and in Night with Solid glass, some older `!important` colours had been beating the High contrast or solid colours. Now High contrast and Solid glass win, as they should.
- The cards' old "no blur" `!important` rules (v11, v13) and v19's own blur were replaced by the one frosted surface.
- Every older motion curve in the preview (in the style files and in the scripts v20, v24, v27, v29, v32, v36, v37) now uses the one `--ease` or `--spring`. Every 0.975 press now uses the one `--press-scale` (0.98).

**What remains (not combined in this checkpoint):** the older layers still contain ordinary layout and look rules that use `!important` on things other than tokens: sizes, spacing, borders and corners, and positions. That is 718 of them, down from 817. By file: v14 122, v13 118, v11 98, v12 53, v19 49, v26 45, v23 44, v36 27, v24 23, v27 17, v17 15, v28 12, bus 12, v31 10, v32 10, v41 9, v16 9, picker 9, map18 7, v29 6, v20 4, primary 4, v34 3, motion 3, live 2, glass 2, and 1 each in v39, v33, v25, home-today and calendar. The colours they use all come from the one token layer now, so changing a colour means changing one line in theme.css. Combining those layout rules too would mean rewriting most of the preview's screens rule by rule. That is risky for no visible gain, so I left it.

**The real app** already had one stylesheet (`app/src/styles.css`). Its tokens now come from one new token block (`--canvas`, `--surface`, `--ink` and so on, Day and Night), and the app's older colour names point at it.

## Tests

- New `e2e/immersive-cp1.spec.ts` (real app and preview) checks:
  - the new tokens in Day and Night: canvas, surface, ink and the page background;
  - the cards are the frosted surface;
  - the Teacher hero is the emerald gradient, not near-black;
  - the grade ring is one solid colour with no gradient, on the frosted disc;
  - Reduce Motion turns off the light's drift, the crest's float and sheen, and the ring's draw-in, both from the phone's setting and from the app's own setting.
- Expectations changed because your new prompt replaced the old rule, and only for that reason:
  - the tap press is 0.98, not 0.975 (`e2e/v24-motion.spec.ts`, `e2e/design-pass.spec.ts`);
  - the motion curve is the new one (`src/lib/motion.test.ts`, `e2e/v24-motion.spec.ts`, which now also allows the ring's draw-in along its line);
  - the canvas, ink and surface values (`src/lib/gradeColour.test.ts`, `src/lib/area.test.ts`);
  - the card's top edge is the new rim at 88% (`e2e/design-pass.spec.ts`);
  - cards may now be frosted, through the one surface blur only (`e2e/design.spec.ts`; before, only the bar and the Liquid Glass could blur).
- No test was skipped, weakened or deleted.

Results on this computer:
- Type check: clean.
- Unit tests: 339 of 339 passed.
- `checks:strings --strict`: 0 problems.
- `checks:tokens`: 0 colours outside the tokens.
- The build: passed.
- Browser tests, all on the phone size: 154 passed and 2 skipped (the two picture scripts). These were:
  - the new immersive spec;
  - design, design-pass, design-pass-preview, a11y, v20-zoom, v24-motion;
  - ck3-home, ck5-progress, ck7-safe-areas, roles;
  - the map specs (ck4-live-map, map-real, map-real-preview, v25-map);
  - every preview spec, journeys and ui.
- The "every screen at six sizes" check runs on GitHub, where it is the authority.

Two fixes to how the tests run, with no test skipped:
- **The six-size screen check waited too long.** It waits for the movement on each screen to settle. The new drifting light follows the scroll rather than the clock, so it never "finishes", and the check waited its full 3 seconds on every screen. That doubled the run from about 7 to 15 minutes per size. A movement that follows the scroll now counts as settled (`e2e/audit-probe.js`). Clock movements are checked as before.
- **The browser test job on GitHub now has 55 minutes instead of 40.** It already took about 38 of the 40 minutes before this checkpoint. With the new tests it ran out of time, with no failures.

## Pictures (`design/immersive-cp1/`)

- `before-*`: taken from the code before any change.
- `after-*`: the result.
- Each set covers Parent Home and Teacher Home, for the real app (`app`) and the preview (`preview`):
  - iPhone size (390 x 844) and computer size (1440 x 900), in Day (`light`) and Night (`dark`);
  - one with Reduce Motion on, for each (`phone-light-reduced-motion`).
- `compare-phone-light.png` and `compare-phone-dark.png`: before above after, at iPhone size.
- The picture script is `app/e2e/immersive-cp1-shots.spec.ts`. It runs only when asked: `IMMERSIVE_SHOTS=1 IMMERSIVE_TAG=after npx playwright test e2e/immersive-cp1-shots.spec.ts --project=phone`.
