# 5. Design and brand: name, logo, colours and fonts

## 5.1 Name and wording

- **App name:** ScholarHelm JA (shown as "ScholarHelm **JA**" with JA in gold on the tour page and the presentation video).
- **Tagline:** Learn · Track · Achieve.
- **Strapline:** A Smarter School Journey for Jamaica.
- **Credit line:** Powered by Steven Scale Solutions & SynFurnTech.
- **Former name:** EduTrack JA (fully replaced; 290 occurrences renamed). The repository's older server prototype is called "School Connect".
- **Domain used in demo emails and links:** scholarhelm.jm (not registered by us; placeholder).

## 5.2 Logo files (in `brand/`)

| File | What it is |
|---|---|
| `scholarhelm-app-icon-384.jpg` | The app icon used in the app (`--brand-icon` CSS variable): a 384×384 square crop of the owner's poster (graduate, book, school bus, "ScholarHelm JA"). The small feature circles at the top are partly cut off by the crop. |
| `scholarhelm-favicon-180.png` | The same crop at 180×180, used as the browser icon and Apple touch icon. |
| `scholarhelm-poster-from-video.jpg` | The full poster, recovered from a frame of the presentation video (the original upload is no longer on disk). Lower resolution than the original. |

The owner's original poster image (768×1360 JPEG) was uploaded in the chat; a developer should ask the owner for the original file.

## 5.3 Colour tokens (app)

The app is styled like iOS. All colours are CSS custom properties on `:root`, redefined for dark mode both under `@media (prefers-color-scheme: dark)` (guarded by `:root:not([data-theme="light"])`) and under `:root[data-theme="dark"]`.

| Token | Light | Dark | Use |
|---|---|---|---|
| `--bg` | #f2f2f7 | #000000 | Page background |
| `--card` | #ffffff | #1c1c1e | Cards, lists |
| `--card2` | #f2f2f7 | #2c2c2e | Secondary surface |
| `--fill` | rgba(120,120,128,0.12) | rgba(118,118,128,0.24) | Chips, inputs |
| `--fill2` | rgba(120,120,128,0.2) | rgba(118,118,128,0.34) | Stronger fill |
| `--sep` | rgba(60,60,67,0.16) | rgba(84,84,88,0.55) | Hairlines |
| `--label` | #000000 | #ffffff | Main text |
| `--label2` | rgba(60,60,67,0.62) | rgba(235,235,245,0.6) | Secondary text |
| `--label3` | rgba(60,60,67,0.32) | rgba(235,235,245,0.3) | Tertiary text |
| `--tint` | #007aff (or the chosen accent) | #0a84ff | Buttons, links, selection |
| `--tint-soft` | rgba(0,122,255,0.12) | rgba(10,132,255,0.2) | Tinted backgrounds |
| `--green` | #34c759 | #30d158 | "Fine", success |
| `--green-ink` | #248a3d | #30d158 | Green text on light |
| `--orange` | #ff9500 | #ff9f0a | "Watch", warnings |
| `--orange-ink` | #c93400 | #ffb340 | Orange text |
| `--red` | #ff3b30 | #ff453a | "Act now", errors |
| `--indigo` | #5856d6 | #5e5ce6 | Accent |
| `--glass` | rgba(249,249,251,0.74) | rgba(28,28,30,0.72) | Tab bar and nav bar (blurred glass) |
| `--frame` / `--frame-edge` | #1c1c1e / #3a3a3c | #1c1c1e / #48484a | Phone frame on wide screens |
| Map: `--map-land`, `--map-water`, `--map-park`, `--map-road`, `--road-hw`, `--road-main` | #f5f3ee, #aadaff, #d5ead0, #ffffff, #f6cf65, #fde293 | #242f3e, #17263c, #23352a, #3b3f47, #8a7550, #6e6551 | Map |

**Accent colours** the user can pick in Settings (light / dark): Blue #007aff / #0a84ff, Indigo #5856d6 / #5e5ce6, Purple #af52de / #bf5af2, Pink #ff2d55 / #ff375f, Orange #ff9500 / #ff9f0a, **Jamaica #009b3a / #30d158**, Teal #30b0c7 / #40c8e0, Graphite #6e6e73 / #98989d.

**Jamaican flag colours used:** green #009b3a, gold #fed100, black #000000 (welcome screen, stripes). Brand gold on the tour page and video: #f2c230. Dark green stage: #07140d, #0f2418.

**Avatar colours:** #ff9500, #34c759, #007aff, #af52de, #ff2d55, #32ade6, #5856d6, #d4a500.

All 79 distinct hex colours in the stylesheet and markup: #000000 #0066e0 #007aff #009b3a #0a2a16 #0a5bd8 #0a84ff #0b3d1e #0c5a2a #10233d #127a3a #17263c #1a1400 #1a73e8 #1c1600 #1c1c1e #1f0808 #1f9e45 #23352a #242f3e #248a3d #28b14a #2b323d #2c2c2e #2d3037 #30b0c7 #30d158 #34c759 #3a0d0d #3a2db0 #3a3a3c #3a8dff #3b3f47 #3c4043 #3d4654 #3d9bff #48484a #4a4437 #5856d6 #5a5a5e #5ad86e #5c4d33 #5e5ce6 #5fb8f5 #636366 #6e6551 #7d4ef0 #8a7550 #8e8e93 #aadaff #af52de #b88d0e #c25e00 #c4c4c7 #c7c7cc #c93400 #d1d1d6 #d5d3cf #d5ead0 #e0a93f #e2dccd #e7c25d #e8eaed #f2b705 #f2c230 #f2f2f7 #f5f3ee #f6cf65 #fde293 #fed100 #ff2d55 #ff3b30 #ff453a #ff6b00 #ff9500 #ff9f0a #ffb340 #ffcc00 #ffffff.

## 5.4 Fonts

No web fonts are loaded; the app uses the phone's system fonts.

| Token | Stack | Use |
|---|---|---|
| `--font` | -apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display", "Helvetica Neue", system-ui, sans-serif | Everything |
| `--font-round` | ui-rounded, "SF Pro Rounded", -apple-system, BlinkMacSystemFont, system-ui, sans-serif | Large numbers (ETA, scores, briefing figures) |
| `--mono` | ui-monospace, "SF Mono", Menlo, monospace | IDs, codes |

The tour page and video use Inter / Inter Display (installed on the video machine, not loaded by the page).

## 5.5 Look and layout

- iOS look: large collapsing titles, inset grouped lists, segmented controls, glass navigation bar and floating glass tab bar, bottom sheets with a grabber, notification banners, switches.
- A soft animated "aurora" background (three blurred colour blobs) behind the app.
- Home screens open with an illustrated landscape "hero" of Jamaican hills and sea that changes with the time of day (dawn, day, dusk, night), drawn in SVG.
- On screens wider than 860 px the app shows phone frames (for example the driver's phone and the parent's phone side by side on the Bus tab).
- Emoji are used in several places (🧩 Brain Break, 🔥 streak, 🎉 good news, ☀️ summer pause, ⚠️ Report Delay, 🔒 private notes).
