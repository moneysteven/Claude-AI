# Checkpoint 2: Apple fonts, locked tokens, solid grading colours, Liquid Glass dock (Saturday 26 December 2026)

The owner said "start" for the final locked design prompt (`SPEC.md`). Then they sent the four reference images (`design/reference/`) and said "Go ahead with Checkpoint 2." Only Checkpoint 2 was done. Checkpoint 3 (Parent Home and the School Day Arc) waits for "next". The owner also sent two Westmoreland pins. They are kept for Checkpoint 6 and have not been applied yet.

Every change is in both the real app and the preview.

## What changed

### Fonts
- Only the Apple system fonts are used. The display stack is `-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", sans-serif`; the text stack puts "SF Pro Text" first.
- Inter, Roboto, Segoe UI, Helvetica Neue, Arial, system-ui, ui-rounded and the monospace stacks are gone from every screen. There is no serif anywhere.
- Headlines are weight 700, with tracking of `clamp(-2.6px, -0.042em, -1.2px)`, so it scales with size.
- Numbers use tabular figures: the `.sh-num` class and `.sh-mono` in the app, and the whole page plus each number style in the preview.
- Report PDFs keep the built-in PDF font, Helvetica (decision 168).

### Design tokens (light and dark, as locked)
- **Day:** ivory #FAF8F3, Progress #F8F5EE (a token for Checkpoint 5), sunlight #F6DFB0 → #FBF4E4 → #FAF8F3 (a token for Checkpoint 3), ink #131614, secondary #6B665B / #8A8272, emerald #0D5C43, status green #168A5F, gold #C9973A / #D9B25A (decoration only), sage #E7F0EC, hairlines rgba(60,48,20,0.07).
- **Night:** #0B0D0F, surfaces #14171B, ink #F3F5F7, secondary #8B949E, emerald #34D399, gold #D9B25A.
- Cards are 24 px (the hero is 26 px), sheets 32 px, pills fully round.
- The card shadow and the Liquid Glass recipe are the owner's exact values (`--ck2-card-shadow`, `--ck2-glass-*`). Their Night versions are Claude's choice (decision 160).
- Theme colour, splash and manifest are #FAF8F3 / #0B0D0F (`index.html`, `vite.config.ts`).

### Solid grading colours
- **One function.** In the app it is `src/lib/gradeColour.ts`, read through `src/lib/cutoffs.tsx`. In the preview it is `v26Grade` in `scripts/demo-parts/v26.js`.
- **Bands:** Good is 75% and over, green #168A5F (Night #30D158). Watch is 55 to 74, orange #E07A16 (Night #FF9F0A). Support is under 55, red #D6362B (Night #FF453A).
- **Cut-offs per school.** Marks and attendance have separate cut-offs. The school admin sets them in School settings > "Colours for marks and attendance". The form checks that each is 0 to 100 and that Good is above Watch, and it has "Use the standard cut-offs".
- **Registration:** Present / On time is green, Late orange, Absent red.
- **Colour, number and word together.** Each colour appears with its number and a word: the band word sits under hero bars, beside class and child rows, on Stat tiles and on subject marks in the preview. The legend reads "Good · 75%+ / Watch · 55–74% / Support · under 55%".
- **App changes:**
  - The rings' per-tone classes are gone, along with the `tone` props and the red/green hero fills.
  - Rings and bars are one solid colour, with the thin lighter highlight line from the reference images, on a warm beige track.
  - Rings fill once with the spring on open; Reduce Motion is respected.
- **Preview changes:**
  - `v26Paint` colours every ring and bar after each screen draws.
  - The old 70/55, 90 and 55/65 thresholds and their inline colours are removed.
- **Not grades** (decision 164): lesson-time bars stay green; poll and weekday count bars stay one emerald.

### Liquid Glass dock and top pills
- The bottom tab bar is now a floating warm-white frosted pill (the owner's glass recipe) with equal tabs and 24 px outline icons over small labels. The active tab has a soft translucent emerald capsule and a bold emerald label. Inactive tabs are warm grey.
- It respects the left, right and bottom safe areas, and each tab target is at least 56 px tall.
- The tab sets have not changed yet.
- `.sh-glass`, `.sh-top-pill`, `.sh-top-pill-crest` and `.sh-avatar-gold` (app), and `.v26-glass` / `.v26-avatar-gold` (preview), are ready for Checkpoint 3. The child switcher pill already uses the glass.

### Light and dark
- Both themes are complete. They follow the phone's setting and the in-app Day/Night setting.
- High contrast turns the glass blur off.

### Haptics
- `@capacitor/core` 9.2.1 and `@capacitor/haptics` 9.0.0 were added (MIT, exact versions).
- `src/lib/haptics.ts` provides `tap(reason)`: a light impact on a native phone, and nothing on the web.
- It is called on tab changes and on sign-in success (password and passkey), and is ready for 'select-bus' and 'notify-me'.
- The preview's `v26Tap` uses `navigator.vibrate(10)` where the phone supports it, on the same taps.
- No iOS or Android project was created (that is Checkpoint 8).
- `npm audit --omit=dev`: 0 vulnerabilities. The full audit lists 4 moderate issues in development tools (glob/minimatch). They were there before this change.

### Database
- Migration `supabase/migrations/20261226000200_ck2_colour_cutoffs.sql`:
  - Table `grade_colour_cutoffs`: one row per school, numeric 0 to 100, with checks that Good is above Watch.
  - RLS: people at the school can read the row. Browser roles cannot write to it.
  - Writes go only through `set_colour_cutoffs()`, which is for the school admin only, validates the values, is audit logged, and is rate limited to 30 an hour.
- pgTAP test: `supabase/tests/database/27_ck2_colour_cutoffs.test.sql` (23 checks).

## Tests changed, and why
- `app/src/lib/area.test.ts`: the page colours changed from #f5f5f3 / #0f1412 to #faf8f3 / #0b0d0f. This test checked the Stage 2 canvas, which this prompt replaces.
- `app/e2e/design.spec.ts`, test "no glass blur left": it is renamed "blur only in the frosted bar and the Liquid Glass" and now allows the one `.sh-glass` rule and the high-contrast glass-off rule. Stage 2's "one blur only" rule is replaced by the prompt's Liquid Glass. It also checks that the dock is glass: 26 px blur, the gradient and a round radius.
- `docs/PHASES.md`: the test name was updated to match.

## New tests
- `app/src/lib/gradeColour.test.ts` (18 tests):
  - bands at 54.9, 55, 74.9 and 75
  - custom cut-offs, and attendance cut-offs that differ from the marks cut-offs
  - validation, the legend and the registration colours
  - the exact Day and Night hex values from `styles.css`, the locked tokens, the exact card shadow and glass recipe, and the radii
  - a font-stack test that fails on any font other than the Apple ones, or on a serif
  - headline tracking
  - no gradient on any ring or bar, and no per-tone ring classes left
- pgTAP `27_ck2_colour_cutoffs` (23 checks).
- `app/e2e/ck2-shots.spec.ts`: the iPhone screenshots. It runs only with `CK2_SHOTS=1`.
- The preview sweep is a scratch script. It is not committed, the same as earlier sweeps.

## Contrast check (WCAG AA, 4.5:1 for body text)

The owner's hex values are not changed. These pairs fall short:

| Pair | Ratio | What the app does |
|---|---|---|
| #8A8272 on the canvas | 3.6 | large or decorative text only (decision 162) |
| #8A8272 on the sunlight | 2.9 | large or decorative text only (decision 162) |
| #6B665B on the sunlight | 4.4 | large text only on the sunlight |
| #168A5F as text | 4.1 | text uses #127A53 (5.0) (decision 159) |
| #E07A16 as text | 2.8 | text uses #A8580C (4.9) (decision 159) |
| #D6362B as text | 4.5 (4.47) | text uses #C42F25 (5.2) (decision 159) |
| White on #168A5F | 4.3 | large text only |
| White on #E07A16 | 3.0 | ink on orange is 6.0 |
| Gold #C9973A on the canvas | 2.5 | decoration only, as the prompt says |
| Gold #D9B25A on the canvas | 1.9 | decoration only, as the prompt says |
| White on the Night emerald #34D399 | 1.9 | the button text is #0B0D0F (10.1) (decision 161) |

These pairs pass: ink on the canvas (17.2), #6B665B on the canvas (5.4), white on #D6362B (4.75), and every Night pair (5.3 or more).

## Pictures (iPhone 390 × 844 at 2x, Day and Night): `design/ck2/`
- **App:** sign-in (who are you, then email), parent home, the dock close-up, parent home rings, parent marks, parent attendance, primary admin home, the primary overview with green, orange and red rings and words, admin home, and School settings cut-offs.
- **Preview:** school picker sign-in, sign-in, parent home, the dock close-up, child rings, parent marks (subject marks with Good / Watch), parent attendance, teacher class analytics (green and orange bars), and School settings cut-offs.

## Not done, or for the owner
- Decisions 158 to 168 are Claude's choices where the prompt was silent. The owner can change any of them.
- The redesigns of Home, the Map and Progress are Checkpoints 3 to 5. Only the colours, fonts, tokens and dock changed here.
- The pre-existing history secret scan (`checks:node`, secret-scan) lists keys in old commits from other folders of the repository. None are in files touched here.
