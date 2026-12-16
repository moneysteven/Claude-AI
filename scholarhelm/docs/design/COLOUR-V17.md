# V17: colour you can see

Wednesday 16 December 2026. After V16 the owner said: "and the app is still white and blank" (word for word). Earlier they had asked: "use it to add some colors to this app make sure its neutral and not over the place". V16 had put the colour in at whisper level, so the app still read as white and grey.

V17 keeps the same calm hues from Jamaica's own world (V16, `COLOUR-V16.md`) and makes them clearly visible in the places where confident colour belongs, the way Apple Health, Apple Fitness, Revolut and Airbnb use it: on icons, round actions, the header of the first screen and a few tinted summary cards. Everything else stays as approved: layout, spacing, the logo, the black hero card with its gold rim, the "Demo data - not real" label, and the status colours (red, amber and green still mean status only).

## What changed

- **"Who are you?"** Each role has its own solid chip with a white glyph: Parent clay, Student sea teal, Teacher sun ochre, School admin hill green. A soft sea-green wash sits behind the logo, the app name and the tagline, bleeding to the screen edges, and fades into the page below the tagline. The same wash is behind the logo on every sign-in screen (sign in, set-up, "Confirm it's you" and the others that use the same frame).
- **Round quick actions on Home** are solid in their area's colour with a white glyph (for a parent: Message clay, Report ochre, Fees graphite, Timetable teal). Actions with no area (Fees, Invite) are a graphite solid, not a hue, so they add no colour to the screen.
- **Icon chips** on task, subject, merit, SBA and lesson cards take a tint you can clearly see (`-100`), with the icon in the area's deeper shade.
- **Summary cards on Home** take a light wash of their area: a parent's "Your children" cards (attendance), the school admin's "Attendance today" tiles (attendance), the teacher's form class card (attendance), a student's merit points card (marks). A number with no status meaning takes the area's deeper shade; a number that is a status (absent, late, registers taken) keeps its status colour. A child's initial sits on the attendance chip tint.
- **Marks:** a subject's latest percentage is in the marks shade (ochre).
- **Calendar:** the chosen day is the calendar area's solid colour (sand) with white text, instead of black. The little green dots the owner asked for stay green.
- **Empty states:** the drawings pick up the screen's tint (on Messages the speech bubbles are clay, on Homework teal).
- **Tab bar:** the selected tab's icon is the brand accent on a solid pale-green pill (it was the accent at 16% opacity).
- **The page** stays the warm ivory by Day and the deep hill-tinted off-black by Night. A tinted canvas was allowed, but with the colour now in the icons, cards and header, a tinted page as well would have been "all over the place".

At most five hues on any screen: on Home the quick actions show up to three area hues, plus the brand green (main button and tab) and the gold on the hero; red and amber appear only where something needs attention. Other screens show their own area hue, the brand green and, where needed, a status colour.

## The palette added in V17

Every colour is a token in `app/src/styles.css` (the token check finds none outside the tokens). The demo uses the same values in `scripts/demo-parts/v17.css`. The V16 tokens (deeper shade and whisper tint per area) are unchanged.

| Area | Chip tint `-100` (Day / Night) | Solid `-solid` (Day / Night) | Card wash `-wash` (Day / Night) |
|---|---|---|---|
| Marks, sun ochre | `#f1dfb4` / `#3b3018` | `#a3741c` / `#926a22` | `#f8efdc` / `#2a2416` |
| Attendance, hill green | `#d4e6d8` / `#1e3326` | `#3f7a54` / `#44805c` | `#ebf3ec` / `#172419` |
| Learning, sea teal | `#cfe5e4` / `#1a3335` | `#2f7477` / `#357a7d` | `#e8f2f1` / `#132426` |
| Messages, clay | `#f3d6c8` / `#3d251b` | `#b05f3e` / `#a95b3c` | `#f9ebe4` / `#2c1c15` |
| Calendar, sand | `#e7dcc8` / `#332d22` | `#857257` / `#7b6b52` | `#f2ece1` / `#25221b` |

| Role | Token | Day | Night | Where used |
|---|---|---|---|---|
| Neutral solid | `--color-solid-neutral` | `#2c3036` | `#3a3e3d` | Round actions with no area (Fees, Invite) |
| Glyph on a solid | `--color-on-solid` | `#ffffff` | `#fffaf2` | Icons on solid chips, the chosen calendar day |
| Header wash | `--color-wash-header` | `#e2ede8` | `#15211d` | Behind the logo and title on sign-in screens |
| Tab pill | `--color-accent-pill` | `#d3e8de` | `#18392a` | Behind the selected tab's icon |

High contrast keeps its own black and white: chip tints and washes are white, solids black with a white glyph, the header wash white and the tab pill hidden.

## Contrast (measured)

WCAG contrast ratios, worked out from the token values (the same formula axe uses). Icons need 3:1, text 4.5:1.

| Pair | Day | Night |
|---|---|---|
| Area deeper shade (icon) on its chip tint | 4.1 to 5.0 | 6.3 to 6.9 |
| Glyph on each area solid | 4.1 to 5.4 | 4.5 to 5.0 |
| Glyph on the neutral solid | 13.3 | 10.4 |
| Chosen calendar day (17 px bold) on sand solid | 4.6 | 5.0 |
| Main text on any card wash | 15.4 to 16.0 | 13.4 to 14.2 |
| Grey text on any card wash | 4.9 to 5.1 | 5.8 to 6.1 |
| Area deeper shade (number) on its wash | 4.7 to 5.7 | 7.2 to 8.1 |
| Status text (red, amber, green) on any wash, lowest | 4.58 | 5.55 |
| Title on the header wash | 15.1 | 14.4 |
| Grey tagline on the header wash | 4.8 | 6.2 |
| Accent tab icon on its pill | 5.1 | 6.3 |

**The header wash is measured, not guessed.** In the app, the logo, title and tagline sit on an element whose own background is the flat wash colour, so the automatic contrast check (axe) measures them on every audit run; the wash only reaches the screen edges through a `border-image` outset, which adds no width. The fade into the page is a separate empty strip below the text, so no word sits on a gradient. In the demo, `v17.js` measures where the title block ends and the wash stays flat until 12 px below it; a script read every text colour in that area: title 15.1 / 14.4, grey text 4.8 / 6.2.

Two demo fixes made along the way: on the welcome screen the grey school name and tagline now use the V16 secondary text colour (the demo's own grey was 4.5 by Day and 3.6 by Night on the wash). The "Demo data – not real" label's orange text is a shade deeper by Day (`#8a3f06`, 5.7:1 on the wash); it was 4.0:1 even on the plain page. Night is unchanged (6.3:1). Other screens show the label in their own V13 style, unchanged.

## How it is built

- `app/src/styles.css`: the tokens above; `[data-area]` now also sets `--area-chip`, `--area-solid` and `--area-wash`. `.sh-area-chip` (tint), `.sh-quick` and `.sh-solid-chip` (solid with white glyph), `.sh-area-card` (wash), `.sh-area-num` (deeper shade), `.sh-area-selected` (chosen calendar day), `.sh-auth-wash` and `.sh-auth-fade` (sign-in header).
- `app/src/auth/AuthLayout.tsx` (the wash), `app/src/auth/SignIn.tsx` (each role's area), `app/src/design/bold.tsx` (`TaskCard` takes `summary` for a washed card), the four Home screens, `Marks.tsx` and `Calendar.tsx`.
- The demo: `scripts/demo-parts/v17.css` and `v17.js`, after V16 in the build lists; the demo file is made again by `python3 scripts/build-polished-demo.py`.

## Pictures

`docs/design/colour-v17/`: `after-*`, 390 px wide at scale 2, Day and Night: the "Who are you?" screen (`welcome`), Home for parent, student, teacher and school admin, Marks, Messages, Calendar, Timetable, Homework, Permission slips, Settings, and the demo's "Who are you?" and Home for parent and teacher. The V16 pictures in `docs/design/colour-v16/` are the "before". Made by `COLOUR17_SHOTS=after npx playwright test e2e/colour-v17-shots.spec.ts --project=phone`.
