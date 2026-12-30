# The app-wide design pass (Wednesday 30 December 2026)

Your words: "Start design pass". This is the checklist item "App-wide design pass (27 December notes): text sizes, spacing, glass and press feel everywhere". The 27 December notes are the "Physical craft, depth and motion addendum" in `SPEC.md`. Decisions 339 and 340 in `OWNER-DECISIONS.md`. Pictures: `design/design-pass/`.

Nothing moved place, no feature changed and no words changed. The logo, the colours, the solid Green / Orange / Red (no gradients on rings or bars), Day and Night, the safe areas and Reduce Motion are as they were.

## What was already done before today

- Home (parent): the living school day, the sky, the glass pills and the floating note card (Checkpoint 3).
- The Map: edge to edge, the glass sheet with three heights, the glide and the glow (Checkpoint 4).
- Progress: the four type sizes, the 8-point grid, the glass subject sheet, the ring drawing in, the 40 ms row entrance and the 0.975 press (Checkpoint 5).
- The soft light behind the screens and the time-of-day sky on the other Homes (the life pass, 28 December).

Every other screen still used the older sizes: page titles at 34, greetings at 32, hero numbers at 56 and 48, tile numbers at 28, body text at 17, and labels at 11. Spacing had many in-between values (10, 12, 14, 20 px), cards had four different corners (22, 24, 26, 28 px), and buttons pressed to 0.97 with a bouncy return while Progress pressed to 0.975.

## What changed, in plain words

**One set of text sizes everywhere (the notes' four roles).**

| Role | Size | Used for |
|---|---|---|
| Hero | 44 (36 when it is words, like "Waiting for registers") | The one number or status that matters on the screen |
| Title | 22, semibold | Screen headers, sheet titles, section headings |
| Body | 16 (15 for second lines) | Rows, notes, settings, buttons |
| Caption | 13 (12 for the dock and map labels) | Pills, times, small labels |

The sizes now follow "Larger text" in Settings everywhere (before, the Map, Progress, @Helm and a few other screens kept their size when you turned it on).

**Spacing on the 8-point grid.** Page and card insets, gaps between sections and the space between rows are now 8, 16, 24, 32 or 40. Buttons are 48 tall (never under 44).

**One card surface.** Every card, the hero card, the homework cards, the note card and the Map's cards have the same 24 px corner and the same thin bright edge (the notes' "specular rim": white at 75% by Day, 14% by Night) over the same soft shadow. Day stays warm ivory, Night stays obsidian.

**One press.** Every button, pill and card you can tap gives a little (0.975) and comes back on Apple's curve, the same as Progress. Rows still go grey when pressed (they do not shrink). With Reduce Motion on, nothing moves.

## Screen by screen

| Screen | Before | After |
|---|---|---|
| Home, parent | Pills slightly uneven; the status line could reach 46; the note quote 19; the bus strip 50 tall | Status line at most 44; note quote 16; bus strip 48; note card corner 24 with the bright edge |
| Home, student | Greeting 28; the hero's lesson name 28; section headings 20 | Greeting 22 (Title); lesson name 36 bold (Hero); section headings 22 |
| Home, teacher | Same as student; the register number 56 | Lesson name 36 bold; the number 44 |
| Home, school admin | "Waiting for registers" 34; the rate 56; tile numbers 28 | "Waiting for registers" 36 bold; the rate 44; tile numbers 22 |
| Progress (parent, older pupils) | Title 20, sheet title 21 (in pixels) | Title 22, sheet title 22 (follow Larger text) |
| Progress (primary and "no report yet") | Child's name 28; tiles 22 | Child's name 22; same tiles |
| The Map | Big ETA 40; sheet title 21; cards 12 px from the edge | ETA 44; sheet title 22; cards 16 px from the edge; one corner |
| Settings | Large title 34 (two lines for "Display and data saver") | Title 22 (one line); rows 16 |
| Lists (Notices, Notes, Messages, People, Fees, Attendance...) | Page title 34; row titles 17; row gaps 10 to 14 | Page title 22; row titles 16; row gaps 8 or 16 |
| Sheets (family sheet, dialogs) | Sheet title 17; rows 52 tall | Sheet title 22; rows 56 tall |
| Homework cards | Corner 22; their own shadow; press 0.99 | Corner 24; the card shadow and rim; press 0.975 |
| Sign-in, set-up and the code screens | Title 34; buttons 50 or 52 tall | Title 36 (the screen's Hero); buttons 48 |
| @Helm sheet, bus admin, gate pin, QR scanner, link slip | Sizes in pixels (11 to 24) | The same four roles |

The preview (`design/ScholarHelm-JA-demo.html`, layer v41) has the same pass: every text size in the preview moved to the four roles (228 rules), one press, one corner and the bright edge on cards and the hero card.

## Left as it was, on purpose

- The Home arc, its sun and its labels: its sizes are part of one fixed drawing.
- The iPhone-style switch, segmented control and the top bar's height: Apple's own measurements.
- The small gaps of 12 px between an icon and its words inside screen styles (for example on the Map's sheet) and tiny numbers inside badges (under 11 px), which would not fit otherwise.
- The light tap on the phone (haptic) on every press: only Progress, the dock and sign-in have it now. Adding it everywhere is a behaviour change, so it waits for your word.

## Pictures

`design/design-pass/`: `before-*` and `after-*` for Home (parent, student, teacher, admin), Progress, the Map, Settings and Notices, Day and Night, at iPhone size (390 x 844); `before-preview-*` and `after-preview-*` for the preview's four Homes; `compare-day.png` and `compare-night.png` put each before above its after.

## Tests

- New: `e2e/design-pass.spec.ts` checks, Day and Night, that every word on 20 key screens of the four launch roles is one of the four roles, that "Larger text" makes the title bigger, that a pressed button is at 0.975, and that cards have the 24 px corner and the bright edge. `e2e/design-pass-preview.spec.ts` checks the same on the preview's four Homes. `e2e/design-pass-shots.spec.ts` takes the pictures (only when asked).
- Changed (the old style was replaced here, nothing else): `e2e/v24-motion.spec.ts` now expects a pressed button at 0.975 (was 0.97); `src/lib/gradeColour.test.ts` now expects the Hero bold with -2 px tracking and the screen header a semibold 22 Title with -0.4 px (was a bold 34 headline).
- Run here on 30 December 2026: types, 339 unit tests, the text and colour checks (strict) and the build all pass. Browser tests on the phone: 219 passed, 0 failed, 5 skipped (picture-only), across design, design pass (app and preview), accessibility, zoom, motion, Home, roles, the Map (real map, Checkpoint 4, V25, bus), Progress, safe areas, the life pass, grade colours, the 29 December fixes, the gate pin, every preview check, journeys, interface, @Helm, QR linking, bus admin, link slip, delete account, sign-in, "Who are you?", primary and the request counts.
- "Every screen at six sizes, Day and Night" here: every check passed (contrast, sideways scroll, tap targets, text box sizes, focus, names, the demo label, Day and Night) except "open time under 1.5 s", where the teacher's register (and once the student's homework) took 1.55 to 1.6 s on this busy test machine. The same check passed on GitHub's machine for the same code.
- GitHub checks for the design pass commit: all three passed.
