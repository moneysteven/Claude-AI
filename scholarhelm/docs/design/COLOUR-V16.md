# V16: a calm, neutral colour layer

Wednesday 16 December 2026. The owner asked: "okay the file i sent so you can use things from it as example use it to add some colors to this app make sure its neutral and not over the place" (word for word in `docs/SPEC.md`).

The file is the design skill the owner sent earlier (`10k-websites-skill.zip`). It is about scroll-video marketing sites, so only its colour principles were used: a palette taken from the subject's own world; named roles (canvas, panel, accent, accent hover, accent muted, primary text, secondary text); the accent in rare doses; never a pure black or pure white canvas; one committed direction; none of the looks that read as "made by AI" (no purple or blue gradients, no neon, no rainbow icon tiles, no glassy colour blobs).

## The direction

One direction, taken from Jamaica itself and kept dusty and low in saturation so it reads calm: the hills (the brand green), the sea (teal), the sun (ochre), clay and sand. The design, layout, logo and spacing are exactly as the owner approved them (the "B and C mix" with the V14 luxury and iOS finish). Only colour tokens and small tinted surfaces changed.

- **The page:** warm ivory by Day, as before. By Night a deep off-black tinted toward the hills, `#0e100f`, instead of pure black. Cards are a warm near-white by Day and lifted a little by Night.
- **One quiet hue per area,** the same everywhere: the small icon chips (tinted at whisper level, with the icon in the deeper shade) and the small uppercase labels above a group. Home, Settings, People, Fees and the Bus stay neutral.
- **The hero card** stays black with its champagne rim in both themes. Its faint glow low on the left is now sea teal instead of green.
- **Accent muted** (the green at whisper level) sits behind the selected tab's icon and draws a fine edge on a card you can tap when a mouse is over it.
- **The focus ring** is the green accent itself. A whisper-level ring would fall below the 3:1 a focus ring needs, so it was not used for that.
- **Status colours** (green present or done, amber due soon, red absent or overdue) are unchanged and still mean only status.
- **No page gradient.** The brief allowed "a very faint warm gradient at most". It was left out: it would sit behind text, and the automated contrast check cannot measure text on a gradient, so every screen would go unchecked.

At most four hues show on any one screen: the area's hue, the brand green, the gold on the hero, and a status colour where something needs attention. Home shows the quick actions in their areas' hues (for a parent: Message clay, Report ochre, Timetable teal, Fees neutral).

## The palette

Every colour is a token in `app/src/styles.css` (the token check still finds no colour outside the tokens). The demo uses the same values in `scripts/demo-parts/v16.css`. Contrast is against the page and against a card; for an area's deeper shade also against its own whisper tint (only icons sit on the tint, and they need 3:1).

| Role | Token | Day | Night | Where used | Contrast (Day / Night) |
|---|---|---|---|---|---|
| Canvas | `--color-canvas` (= `--color-page`) | `#f4f2ee` | `#0e100f` | The page behind everything, the top bar | Background |
| Panel | `--color-panel` (= `--color-white`) | `#fffdfa` | `#181a19` | Cards, sheets, quick action circles with no area | Background |
| Fill | `--color-fill` | `#ebe8e2` | `#232524` | Neutral chips, search bars, segmented controls | Background |
| Text, primary | `--color-text-primary` (= `--color-ink`) | `#14161a` | `#f2efe8` | Titles and body text | 16.2 page, 17.8 card / 16.6 page, 15.2 card |
| Text, secondary | `--color-text-secondary` (= `--color-ink-600`) | `#5f6670` | `#9a9fa6` | Grey details, neutral small labels | 5.2, 5.7 / 7.2, 6.6 |
| Accent | `--color-accent` | `#0b6b4f` | `#3ccf8e` | The main button, the active tab, links, the focus ring, calendar dots | 5.8, 6.4 / 9.6, 8.8 (text on it 6.5 / 9.3) |
| Accent, hover | `--color-accent-hover` | `#095c44` | `#62dba4` | The main button under a mouse | 7.2, 7.9 / 11.1, 10.2 (text on it 8.0 / 10.7) |
| Accent, muted | `--color-accent-muted` | `rgba(11, 107, 79, 0.16)` | `rgba(60, 207, 142, 0.16)` | The pill behind the selected tab's icon, the edge of a tappable card under a mouse | Decoration only, never behind text |
| Marks (sun ochre) | `--color-area-marks` | `#835f16` | `#d8b46a` | Marks, progress, classes, SBA, report, merits | 5.2, 5.7 / 9.7, 8.9; on its tint 4.9 / 7.8 |
| Marks tint | `--color-area-marks-50` | `#f4ead3` | `#2a2416` | Icon chips in that area | Background |
| Attendance (hill green) | `--color-area-attendance` | `#3b6b4c` | `#8ec29e` | Attendance, register, early warning, Ministry attendance | 5.5, 6.1 / 9.4, 8.6; on its tint 5.2 / 8.0 |
| Attendance tint | `--color-area-attendance-50` | `#e4ede5` | `#172419` | Icon chips in that area | Background |
| Learning (sea teal) | `--color-area-learning` | `#2d6669` | `#84c0c0` | Homework, timetable, study | 5.8, 6.4 / 9.4, 8.6; on its tint 5.4 / 7.9 |
| Learning tint | `--color-area-learning-50` | `#e0ecec` | `#132426` | Icon chips in that area | Background |
| Messages (clay) | `--color-area-messages` | `#9a5236` | `#e19c7f` | Messages, notices, alerts, notifications | 5.2, 5.7 / 8.4, 7.7; on its tint 4.7 / 7.2 |
| Messages tint | `--color-area-messages-50` | `#f5e5dc` | `#2c1c15` | Icon chips in that area | Background |
| Calendar (sand) | `--color-area-calendar` | `#76664c` | `#c9b796` | Calendar, permission slips, meetings | 5.0, 5.5 / 9.7, 8.9; on its tint 4.5 / 8.1 |
| Calendar tint | `--color-area-calendar-50` | `#eee7da` | `#25221b` | Icon chips in that area | Background |
| Hero sea sheen | `--color-hero-glow-sea` | `rgba(96, 160, 158, 0.12)` | same | The faint glow low on the left of the black hero | Decoration only |

High contrast keeps its own black and white: the area hues fall back to the plain text colour and white, the tab pill is hidden, and cards are pure white there.

Also changed to match: the browser bar colour (`theme-color` in `app/index.html`) is `#f4f2ee` by Day and `#0e100f` by Night, and the installed app's colour (`vite.config.ts`) is `#F4F2EE`.

## How it is built

- `app/src/lib/area.ts` maps each screen's address to its area. The shell puts `data-area` on the main column for the screen you are on; quick actions and task cards put it on their own icon chip from the link they open, so a homework card on Home is teal and a message card is clay.
- `app/src/styles.css`: `[data-area="..."]` sets two local values (`--area-ink`, `--area-tint`); `.sh-area-chip`, `.sh-quick`, `.sh-area-icon` and `.sh-group-title` use them and fall back to the neutral colours where there is no area.
- The demo: `scripts/demo-parts/v16.css` (the same tokens, fed into the V14 tokens, chip tints chosen from each button's target) and `v16.js` (marks the open tab's area on the page). Both are in the build lists after V15; the demo file is made again by `python3 scripts/build-polished-demo.py`.

## Pictures

`docs/design/colour-v16/`: `before-*` and `after-*`, 390 px wide at scale 2, Day and Night: Home for parent, student, teacher and school admin; Timetable; Marks; Homework; Messages; Calendar; Permission slips; Settings; and the demo's Home for parent and teacher. Made by `COLOUR_SHOTS=before` or `COLOUR_SHOTS=after npx playwright test e2e/colour-v16-shots.spec.ts --project=phone`.
