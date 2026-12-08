# Polish prompt v3, Stage 2: refined style values and shared parts

8 December 2026. This applies section 2 to the shared parts, so every screen picks the values up. Screen-by-screen changes are Stage 3.

To see every part on one page, run `npm run dev` in `app/` and open `/design-check`. That page exists only in development and is never in the phone build. The before and after screenshots are in `POLISH-V3-STAGE-2-compare.html`.

## Style values, before and after

| Item | Before (Stage 1) | After (Stage 2) |
|---|---|---|
| 2a Text sizes | 13, 17, 20, 22, 28, 34 px, plus one 32 px title and 11 px tab labels | One scale: 12, 13, 15, 17, 20, 22, 28, 34 px. Nothing below 12 px. Tab labels are 12 px. The sign-in title is 34 px. |
| 2b Corners | 14 px buttons and fields, 16 px cards, and one-off values of 6, 8, 12, 22 and 30 px | Four values: 8 (chips, small images), 12 (buttons, fields), 16 (cards, grouped lists) and 22 (app icon, sheets), plus fully round for dots and pills. The tab bar is a full pill. |
| 2c Spacing | Mostly on the 4 and 8 px grid, with a few 6 and 10 px gaps | Shared parts use 4, 8, 12, 16, 20, 24 and 32 px. Side margin is 16 px on phones. The few 2, 6 and 10 px gaps left inside screens are Stage 3. |
| 2d Shadows | Card, dialog, a tab bar glow, a logo shadow and a glow round the sun | Two only: a soft card shadow and a sheet shadow. The tab bar and the big logo use the sheet shadow. The sun glow is removed. |
| 2e Gradients | Pastel sign-in background, and the greeting card | The pastel background is kept. The greeting card's sky is kept but made deeper, for contrast (see the decision below). No other gradients exist in the app. |
| 2f Moving background | It drifted once a minute or so, forever | It drifts once when the screen opens (6 seconds), then stays still. With reduce motion on it does not move at all, and every loading pulse runs once instead of forever. |
| 2g Icons | Stroke 2. Sizes 12 to 48 px. | Stroke 1.9 everywhere. 20 px in lists and buttons, 24 px in the tab bar, headers, driver buttons and empty or error states. Badges keep 16 px icons to match their 13 px words. A few 12 and 16 px icons inside screens are Stage 3. |
| 2h Emoji | None in the app | None. Nothing to remove. |
| 2i Text colours | Already the deeper shades from Stage 1 | Same, plus two fixes from the contrast table: field borders are now #8e8e93 (they were too faint, 1.29 : 1), and the greeting card is deeper blue. |
| 2j Zoom | No zoom lock | No zoom lock. Already fixed. |
| 2k Accent picker | Not in the app | Not added. Your decision is needed. |
| 2l Logo | Full logo used at 24 and 32 px, where it is a blur | Full logo only at 96 px (sign-in). Small places use a square crop of the graduate's head from the same artwork. No new drawing. |
| 2m Wording | — | The error box title is now "Couldn't load." Screen wording is Stage 3. |

## Shared parts

| Part | Before | After |
|---|---|---|
| Button | 14 px corners. Driver icons 28 px. | 12 px corners. Driver icons 24 px. Long labels centre when they wrap. |
| Field | Faint border (#e2e2e7) | #8e8e93 border, so the box is visible (3.26 : 1). Blue border when typing. |
| Card | A title next to a button made the button wrap ("Mark all / read") | The title wraps and the button stays on one line |
| List row | 24 px icon | 20 px icon, 8 px hover corner |
| **Chip (new)** | Screens used whole buttons as filters, which ran off the edge ("Parents" was cut) | A rounded pill, 44 px tall. In a row it scrolls sideways and fades at the edge, so you can see there is more. |
| Banner | Four tones with icon, title and text | Unchanged |
| Badge | Icon plus word | Unchanged |
| Sheet (dialog) | 22 px corners, set in one place only | 22 px corners and the sheet shadow, as one shared style |
| Empty | 40 px grey icon | 24 px blue icon in a soft blue circle, a short title and one line |
| Loading | Grey pulsing cards | Same. The pulse stops when reduce motion is on. |
| Error | 32 px red icon, "This did not load." | 24 px red icon in a white circle, "Couldn't load.", the reason, and "Try again" |

## Contrast table (after)

Checked against WCAG 2.2 AA: 4.5 : 1 for text, 3 : 1 for large text and for field borders.

| Text or mark | Colour | On | Background | Ratio | Needs | Result |
|---|---|---|---|---|---|---|
| Main text | #000000 | white | #ffffff | 21.00 : 1 | 4.5 : 1 | Pass |
| Main text | #000000 | page grey | #f2f2f7 | 18.82 : 1 | 4.5 : 1 | Pass |
| Main text | #000000 | fill grey (grey badge, off switch) | #e9e9ee | 17.35 : 1 | 4.5 : 1 | Pass |
| Secondary grey text | #6a6a72 | white | #ffffff | 5.36 : 1 | 4.5 : 1 | Pass |
| Secondary grey text | #6a6a72 | page grey | #f2f2f7 | 4.80 : 1 | 4.5 : 1 | Pass |
| Blue text and links | #0066d6 | white | #ffffff | 5.42 : 1 | 4.5 : 1 | Pass |
| Blue text and links | #0066d6 | page grey | #f2f2f7 | 4.86 : 1 | 4.5 : 1 | Pass |
| Blue text (selected tab, second button) | #0066d6 | soft blue | #e5f0ff | 4.71 : 1 | 4.5 : 1 | Pass |
| White on blue button | #ffffff | blue | #0066d6 | 5.42 : 1 | 4.5 : 1 | Pass |
| Green status text | #1f7a3a | white | #ffffff | 5.38 : 1 | 4.5 : 1 | Pass |
| Green status text | #1f7a3a | soft green | #e8f6ec | 4.82 : 1 | 4.5 : 1 | Pass |
| White on green (switch On) | #ffffff | green | #1f7a3a | 5.38 : 1 | 4.5 : 1 | Pass |
| Orange status text | #b45309 | white | #ffffff | 5.02 : 1 | 4.5 : 1 | Pass |
| Orange status text | #b45309 | soft orange | #fff3e0 | 4.58 : 1 | 4.5 : 1 | Pass |
| Red status text | #c0281e | white | #ffffff | 5.89 : 1 | 4.5 : 1 | Pass |
| Red status text | #c0281e | soft red | #ffecea | 5.17 : 1 | 4.5 : 1 | Pass |
| White on red button | #ffffff | red | #c0281e | 5.89 : 1 | 4.5 : 1 | Pass |
| Gold text (Pending, New) | #7a5c00 | soft gold | #fff8e1 | 5.89 : 1 | 4.5 : 1 | Pass |
| Black on demo banner | #000000 | yellow | #ffd60a | 14.88 : 1 | 4.5 : 1 | Pass |
| Tab label (black) on frosted tab bar | #000000 | frosted glass (about) | #f9f9fb | 19.97 : 1 | 4.5 : 1 | Pass |
| White date and greeting on greeting card (top) | #ffffff | card blue, top | #2a64b8 | 5.81 : 1 | 4.5 : 1 | Pass |
| White "things need your attention" (60 % down the card) | #ffffff | card blue, 60 % | #3a73c2 | 4.76 : 1 | 4.5 : 1 | Pass (was 2.27 : 1 on #7fb0e6, fixed) |
| Field border (not text) | #8e8e93 | white | #ffffff | 3.26 : 1 | 3.0 : 1 | Pass (was 1.29 : 1 with #e2e2e7, fixed) |
| Hairline between rows (decoration) | #e2e2e7 | white | #ffffff | 1.29 : 1 | none | Decoration only |
| Input border on focus (not text) | #0066d6 | white | #ffffff | 5.42 : 1 | 3.0 : 1 | Pass |
| Green dot (not text, next to a word) | #34c759 | white | #ffffff | 2.22 : 1 | none | Decoration: a word beside it says the status |
| Orange dot (not text) | #ff9500 | white | #ffffff | 2.20 : 1 | none | Decoration: a word beside it says the status |
| Red dot (not text) | #ff3b30 | white | #ffffff | 3.55 : 1 | 3.0 : 1 | Pass |
| Demo blue #007aff as text (no longer used for text) | #007aff | white | #ffffff | 4.02 : 1 | 4.5 : 1 | Would fail, so replaced by #0066d6 |
| Demo grey rgba(60,60,67,.62) (no longer used) | #8a8a8e | white | #ffffff | 3.44 : 1 | 4.5 : 1 | Would fail, so replaced by #6a6a72 |

## Test results (8 December 2026)

- Type check: passed.
- Unit tests: 63 passed.
- Browser tests, full run on fresh demo data, including the accessibility checks: 43 passed, 22 skipped (the usual skips).
- Dependency check (`npm audit`, app code): 0 vulnerabilities.
- Not re-run, because no database code changed: pgTAP and API.

No test was changed in Stage 2.

## Still open (Stage 3, screen by screen)

- Use the new Chip on People, Register, Timetable and Homework, which still use whole buttons as filters.
- The 12 px icons in Messages.
- A few 2, 6 and 10 px gaps inside screens.
- Every other home screen still needs the demo's layout.

## What you need to decide

1. **Greeting card on parent home.** Section 3 asks for it to be compact. Choose one:
   - **(a)** keep the sky and hills, about half as tall;
   - **(b)** no picture, the greeting on the page itself;
   - **(c)** keep it as it is now.
2. **Accent picker (2k).** Choose one:
   - no picker, blue only;
   - blue plus one high-contrast option.

   The build has no dark mode yet either. Do you want Light, Dark and Automatic added?
3. **Wide screens.** Choose one:
   - **(a)** content centred at about 720 to 960 px on the pastel background;
   - **(b)** a left sidebar with the same tabs. This is what the app has now.
4. **Status dots.** They stay the demo's bright green and orange. They are decoration, because a word next to them always says the status. If you'd rather have deeper dots, say so.
5. **Logo.** [Owner to fill in: high-resolution original logo file, at least 1024 px]
   - The corner badges ("Updates", "Smart Notifications", "Safe & Secure") are cut off in the artwork itself, at the edges of the 384 px file.
   - No crop can bring them back without also cutting the title.
