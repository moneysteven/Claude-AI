# The cap glyph before "ScholarHelm JA" (Thursday 31 December 2026)

Your request: "Undo the green rounded-square graduation cap tile in the top-left header. It looks heavy and clashes with the app icon. Fix ONLY the header logo." Pictures: `design/cap-mark/`.

The earlier green tile with the gold rim is gone completely. So is the tab icon change that came with it. Your picture is still the browser tab icon, the App Store icon and the home screen icon.

## What changed

- **A plain graduation cap glyph.** It is a solid cap in the style of the phone's own symbols, drawn in code (our own drawing, not Apple's), so it is never cropped and stays sharp. It is 20 x 20 with no background, box or border. It is near-black (#1C1C1E) by Day and white by Night. Screen readers skip it, because the name beside it is already read out.
- **Placed before the name.** The cap sits 6 px before "ScholarHelm JA" and is centred on it (within 1 px).
- **The header pill fits snugly.** In the preview, the "ScholarHelm JA" pill at the top left now has 12 px at each side (it was 16 px). It is 44 px tall, the same height as the Settings button beside it (it was 40 px).
- **Never shown twice.** On screens that already show the big app icon (Find your school, Welcome, sign-in, Settings), the cap is hidden and the pill shows only the name.

## Where it shows

- **Real app, computer:** before the name at the top left of the top bar, on Home and every signed-in screen. There is no pill there; the name has always sat on the bar itself, and that is unchanged. The sign-in screens have no top-bar name, so they have no cap.
- **Real app, phone:** the phone's top bar has never shown "ScholarHelm JA". It shows your initials and the school badge. On parent Home there is no top bar at all. It is unchanged.
- **Preview file:** the "ScholarHelm JA" pill only appears before a school is picked, which is Find your school (and its Settings). Both show the big app icon, so you will not see the cap in the preview today. On Home the pill shows the school's name and badge, as before. If a screen ever shows the pill without the big icon, the cap appears. The tests check this, and `preview-iphone-pill-with-cap-*.png` shows how it would look.
- **The name stays whole on small phones.** Before, the name was already cut at 375 px wide ("ScholarHelm J…"). While the pill reads "ScholarHelm JA", the phone's top row now uses slightly smaller gaps (6 px), so the name fits from 375 px. When the cap shows, the demo label is also set the way it already is under 360 px.
- **About** still shows the crop of the graduate's head next to the name, as before.

## Files

- `app/src/design/CapGlyph.tsx` (new): the cap. `BrandMark` uses it, and About passes `photo` to keep its picture.
- `app/src/styles.css`: one token, `--cap-ink` (#1c1c1e Day, #ffffff Night).
- Preview: `scripts/demo-v44-patches.py` and `scripts/demo-parts/v44.js` / `v44.css` (new layer v44, added to `build-polished-demo.py`). The preview HTML was rebuilt.
- Tests:
  - `app/src/design/__tests__/capglyph.test.tsx` checks that the app and the preview draw the same cap, the colour tokens, and that the tab icon is unchanged.
  - `app/e2e/cap-mark.spec.ts` (real app) checks for a 20 x 20 inline SVG with no background or border, centred within 1 px with a 6 px gap and the right colour, no cap on sign-in, and the original tab and home screen icons.
  - `app/e2e/cap-mark-preview.spec.ts` (preview) checks for 12 px padding, pill height equal to the Settings button, the name whole at 375, 390 and 1440 px, no cap on Find your school, sign-in and Home, and the cap's size, gap, centring and colour when no big icon is on screen.

## Decision (to be numbered on merge)

**Cap glyph.** The small mark before "ScholarHelm JA" in the top bar is a plain solid graduation cap glyph: 20 x 20, #1C1C1E by Day and white by Night, 6 px before the name, with no tile, box or border. It is hidden on screens that already show the big app icon. The header pill fits snugly with 12 px at each side and is as tall as the Settings button. The App Store, home screen and browser tab icons stay your picture.
