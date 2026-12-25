# Changes, Friday 25 December 2026: Stage 2, a clean, professional design

The owner's master prompt of 25 December 2026 (word for word in `SPEC.md`), Stage 2 only: "the same screens, logo, layout and sign-in flow, with a calm, premium finish. Remove the multi-colour backgrounds." The owner's Stage 1 answers are recorded in `SPEC.md` and as decisions 123 to 125 in `OWNER-DECISIONS.md`; the design decisions are 126 to 133. Stage 3 has not been started.

Before any edit: no other session was changing the repository (no uncommitted changes, no test or build running), so the work started from the last pushed commit.

Pictures, 390 px wide at device scale 2, Day and Night, before and after: `design/v23/` (see the list at the end).

This replaces the V19 moving colour light the owner asked for on 16 December 2026 (decisions 103 to 107). The frosted cards, the glass tab bar, the type, corners, layout, logo, navigation, sign-in flow and the V20 open-and-close motion are unchanged.

## What changed in the preview (`docs/design/ScholarHelm-JA-demo.html`)

The file is still made by `scripts/build-polished-demo.py`.

- **One flat page.** `scripts/demo-parts/v19.css` no longer paints the four coloured glows, their 70-second drift or the grain. The page is `#f5f5f3` by Day and `#0f1412` by Night, on every screen, the welcome screen and sign-in included.
- **No colour blobs.** The build takes the `.aurora` element (three drifting blobs: blue, purple, orange) out of the page.
- **A new last layer, `scripts/demo-parts/v23.css`**, added after the map's layer:
  - every parish badge is one neutral style (soft grey with ink text); the build also makes `parishColor()` return that one colour instead of 14;
  - every role icon on "Who are you?", every round shortcut on Home, and the icon chips use the brand green (white glyph by Day, ink glyph by Night; chips are green on a pale green pill); the area hues of V16 and V17 are retired; small labels are neutral grey;
  - the hero card is one flat dark colour with a neutral hairline (no glow, no champagne sheen), and its small labels are neutral grey, not gold;
  - the tab bar's white sheen is gone; stat tiles are plain glass cards (no tinted gradient);
  - links are the brand green; primary buttons, the selected tab and focus rings already were;
  - grades: A and B green, C neutral, D orange, E and F red (no blue or teal);
  - the welcome screen's real logo has nothing behind it (no gradient, no tint).
- **Contrast fixes found by the measurement below:** grey text by Night is lighter (`#9a9fa6`; it was 3.7:1 on cards); status text by Day is a step deeper; count badges are a deeper red with white numbers (5.4:1; the tab bar's badge number was grey on red); the Settings avatar by Night was white on near-white (1.2:1) and is now green on its pale pill; the bars are 90% solid so their labels read over anything scrolling beneath; unselected tab names by Day are a step deeper; a misspelt colour name (`--label-2`) on two lines now uses the grey text colour; the primary greeting's date was faded to 75%; text boxes, lists to choose from and text areas have a visible edge (`#858a91` Day, `#6b7278` Night) where they had none or a 1.2:1 hairline; the ring beside "Your homework" is a little larger so its percentage no longer touches the ring.
- The page description for the artifact host now says "on a calm, flat background" instead of "over soft drifting colour".

## What changed in the real app (`app/`)

- **One flat page** (`src/styles.css`): the V19 block is replaced. The page is `#f5f5f3` by Day and `#0f1412` by Night; no light layers, no drift, no grain. Cards stay frosted glass with a faint edge; the bars keep their frost. `index.html` theme colours, the installable app's colours and the opening screen (`vite.config.ts`) use `#f5f5f3`.
- **One accent:** the round shortcuts on Home, the role chips on "Who are you?" and the chosen calendar day are the brand green; icon chips are green on a pale green pill; summary cards on Home are glass, not an area wash; small labels and big numbers are neutral. Links, plain buttons, text box focus and the map's control tint (the old ink and blue) are the brand green. High contrast still uses black and white.
- **The hero card** is flat (the two radial glows and the champagne sheen are gone); its small label and the school name under the greeting are neutral grey, not gold; its rim is a neutral hairline. The dashed empty-state edge is grey.
- **Sign-in screens** have no wash behind the logo; the same flat page.
- **Contrast fixes:** text box edges were 2.7:1 by Night and 2.99:1 by Day on the People search box; they are now `#6b7278` by Night (3.4:1) and `#858a91` by Day (3.2:1).

## Contrast (measured, not estimated)

Each line of text on screen is measured against the real pixels behind it: the text is hidden, a screenshot taken, and the darkest 3% of the background under the text compared with the text colour. Body text needs 4.5:1, large text 3:1. Text box edges are measured against the card or page around them (3:1).

**Preview** (390 px, the finder, the welcome screen, each role's sign-in screen and every tab of every test account at Manning's High, Westmoreland, and Constant Spring Primary & Junior High, St. Andrew; script kept outside the repository):

| | Body text lines | Lowest | Large text lines | Lowest | Text box edges | Lowest |
|---|---|---|---|---|---|---|
| Day | 2802 | 4.59:1 | 127 | 4.18:1 | 60 | 3.18:1 |
| Night | 2802 | 4.54:1 | 127 | 5.62:1 | 60 | 3.44:1 |

Before the fixes the same check found 1521 lines or edges below the line (868 were grey text by Night at about 3.7:1, 120 were text box edges, the rest mostly status words and badge numbers).

**Real app** (`app/e2e/v23-shots.spec.ts`, run with `V23_SHOTS=1`: welcome, sign-in, the school finder, and the main screens of parent, student, teacher and school admin):

| | Body text lines | Lowest | Large text lines | Lowest | Text box edges | Lowest |
|---|---|---|---|---|---|---|
| Day | 1897 | 5.07:1 | 58 | 6.56:1 | 15 | 3.18:1 |
| Night | 1897 | 5.69:1 | 58 | 6.08:1 | 15 | 3.44:1 |

## Style scan of the preview

Every tab of every test account, Day and Night, at both schools, plus the welcome screen and the test accounts list:
- page: `rgb(245, 245, 243)` by Day and `rgb(15, 20, 18)` by Night; no colour blobs; nothing painted before or after the page;
- no radial or colour gradient on any element on those screens; no blue (`#007aff` and the like) anywhere;
- parish badges: one colour per mode (`rgb(231, 231, 228)` with ink text by Day, `rgb(39, 44, 42)` with light text by Night);
- the selected tab, links and primary buttons: `rgb(11, 107, 79)` by Day and `rgb(60, 207, 142)` by Night;
- coloured chips left: the brand green (role icons, Home shortcuts) and status colours only (red count badges, green present, orange late, red absent);
- the welcome logo is the real picture with a clear background behind it.

The longer sweep (tapping through inner screens) also found a white glow in the corner of the student ID card, now removed. The only gradients it still meets are working parts drawn with CSS, not decoration: the arrow on lists to choose from, the magnifier in search boxes, and the half-light, half-dark previews on the Day, Night and Automatic picker.

## Tests

Real app (`app/`), run on this computer against the local Supabase with the test data:
- `npx tsc -p tsconfig.app.json --noEmit` and `npx tsc -b`: no errors.
- `npx vitest run`: 159 of 159 passed.
- `node scripts/check-tokens.mjs`: 0 colours outside the tokens.
- `npx playwright test --project=phone --trace off` (what CI runs): 151 passed, 103 skipped (the opt-in picture specs, as in CI), 0 failed. A first run had one failure in `office.spec.ts` because the local test data had been loaded twice by earlier runs (two copies of one welfare note); after reloading the test data the full run passed.
- `audit-all.spec.ts` on all six screen projects (phone, small phone and computer, Day and Night): 58 of 60 passed on the first run; the two misses were "open time under 1.5 s" on the small phone (1.52 s and 1.53 s on this shared computer). Running the two small phone projects again: 20 of 20 passed. Contrast AA, tap targets, focus, names, no sideways scroll and no console errors passed on all six.
- `V23_SHOTS=1 ... e2e/v23-shots.spec.ts`: 11 of 11 passed (numbers above).
- `V19_SHOTS=1 ... e2e/v19-shots.spec.ts`: 11 of 11 passed (its pictures in `design/v19/` were put back as they were). `V20_SHOTS=1 ... e2e/v20-shots.spec.ts`: 6 of 6 passed, so the open-and-close motion still works (its pictures in `design/v20-app/` were put back).

Preview, rebuilt with `python3 scripts/build-polished-demo.py` (271 patches), checked in Chromium at 390 px with Playwright (scripts kept outside the repository):
- every test account (parent, student, teacher, school admin at Manning's High; parent, teacher, admin at Constant Spring Primary & Junior High), Day and Night, every tab and up to 40 taps on each: 1074 screens, 860 taps, no console errors, no sideways scroll, no "Demo High" anywhere. The sweep lists two things that were already there before Stage 2 and are not about the design: on the teacher's Register tab, after "Send to Every Parent's Phone" the next tab tap is blocked for a moment, and the admin's "Directory problems" sheet stays open over the tab bar during the automated taps. The same sweep on the build from before this change shows both.
- the style scan and the contrast check above.

## Tests changed

- `app/src/lib/area.test.ts`: the page colours it checks are now `#f5f5f3` (Day) and `#0f1412` (Night), the Stage 2 colours, instead of the old ivory and off-black. Nothing else in the test changed.
- `app/e2e/v19-shots.spec.ts`: it now measures text only where a scrolling or clipping box lets it show (a row that scrolls sideways had a date hidden off to the side, read as 1:1). No check was removed or loosened.
- New: `app/e2e/v23-shots.spec.ts` (pictures and the pixel contrast check on the flat page, including text box edges). It is opt-in like the V19 and V20 picture specs. It empties the local test database's request counters before each sign-in, because many sign-ins in a row hit the local rate limit.

## Not done, and why

- Stage 3 and later stages of the master prompt: not started, as asked.
- The real app's picture set has no separate "Who are you?" Home for each role beyond the four main roles (parent, student, teacher, school admin), the same set as the V19 pictures. The primary roles share these screens.
- The map keeps its colours (route lines, bus and status markers, the parish shading): they carry meaning.

## Pictures (`design/v23/`)

Each name has `-day.png` and `-night.png`.

| Screen | Preview before | Preview after | Real app before | Real app after |
|---|---|---|---|---|
| Welcome | `demo-before-welcome` | `demo-after-welcome` | `app-before-welcome` | `app-after-welcome` |
| Who are you? | `demo-before-who-are-you` | `demo-after-who-are-you` | `app-before-who-are-you` | `app-after-who-are-you` |
| Parent Home | `demo-before-parent-home` | `demo-after-parent-home` | `app-before-parent-home` | `app-after-parent-home` |
| Student Home | `demo-before-student-home` | `demo-after-student-home` | `app-before-student-home` | `app-after-student-home` |
| Teacher Home | `demo-before-teacher-home` | `demo-after-teacher-home` | `app-before-teacher-home` | `app-after-teacher-home` |
| School admin Home | `demo-before-admin-home` | `demo-after-admin-home` | `app-before-school-admin-home` | `app-after-school-admin-home` |
| School finder, parish list | `demo-before-finder-parishes` | `demo-after-finder-parishes` | `app-before-finder-parishes` | `app-after-finder-parishes` |

In the preview the welcome screen and "Who are you?" are one screen: "welcome" is its top, "who-are-you" is the same screen scrolled to the role list. The preview pictures are at Manning's High, Westmoreland. The real app pictures use its own test school. The real app run also keeps pictures of the sign-in screen and some inner screens (`app-*-sign-in`, `app-*-marks`, `app-*-messages`, `app-*-bus`, `app-*-settings`).
