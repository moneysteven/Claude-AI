# The alignment pass (Thursday 31 December 2026)

Your request: "Do an alignment pass across the WHOLE app. Do not change colours, layout, wording or features, only centring and alignment." The full request is in `SPEC.md`. Decisions 353 to 360 are in `OWNER-DECISIONS.md`. Pictures: `design/alignment/`.

Everything below is in both the real app and the preview file. No colours, wording, features or page title sizes changed. No new fonts.

## 1. One avatar, centred perfectly

- **One shared avatar.** Every circle with initials (for example "SW") is now drawn by one piece of code, `Avatar`. That covers your initials in the top bar and the computer's side bar, the child's pill on the family Home, the child list in the family sheet and in My children, the people in Messages and the teacher in the Progress spotlight. The preview uses the same rules for its own avatars (the top bar's account button, the child pill, Settings, the register and other lists).
- **Centred both ways.** The letters sit in the exact middle of the circle. They are trimmed to the height of the capital letters, so "SW" is centred on its own height and not on the line it sits on. Phones that cannot trim text get a measured 0.5 px nudge instead. Numbers use equal-width figures.
- **Letters are 40% of the circle**, as you asked. On some avatars the letters are a little bigger than before. For example, the 36 px avatar in the app's top bar went from 13 px to 14.4 px. The 44 px account button in the preview's top bar went from 13 px to 17.6 px.
- **An even gold ring.** The gold ring is drawn outside the circle: a 2 px gap in the colour of the surface behind it, then 2 px of gold (#C8A45D, the brand champagne). It is the same thickness all the way round and never pushes the letters. The gap comes first and the gold second. That order looks right by Day and by Night, because the gap takes the Night surface colour at night. Before, the ring was 1.5 px of gold.

## 2. Icons and numbers inside circles and tiles

One "true centre" rule now covers every icon, number or letter inside a circle or tile. That includes the school building, the tab bar icons, the quick-action buttons, badges, the red notification count, section counts, the grade ring number, checkmarks, toggle knobs and close buttons.

Most of them were already centred. These were not, and are now fixed:

- **The red notification count** ("1" on the bell) and the section counts are centred on their capitals.
- **The parent's Progress ring.** The number, caption and band word sat 1.3 to 1.8 px low as a group. They now sit on the ring's centre.
- **The small school building on the hero's tag** (preview, teacher and admin Home). An older rule drew it taller than its tile, so it sat 1.5 px low and its foot was cut off. It is now the right size, in the middle of the tile.
- **Tab bar labels that are wider than their tab** ("Attendance", "Homework" on a 360 px phone). Before, the icon and the label started at the tab's left edge, up to 5 px off. They are now centred on the tab. In the app a label that is too long is cut with "…" and stays centred.

## 3. Pills and chips

- **8 px from icon to text everywhere.** The @Helm pill went from 6 px to 8 px. The status pills ("Due tomorrow" and similar) went from 4 px to 8 px. The day pill on the family Home ("NO SCHOOL TODAY", "REGISTER NOT TAKEN YET") now has 8 px from its dot to the words.
- **Equal room left and right.** The school pill and the child pill at the top of the family Home now have 12 px of room at each side (it was 8 px on the left and 12 px on the right). The child's gold ring counts as part of the avatar, so you see 12 px to the ring and 8 px from the ring to the name. The day pill's room is now equal at both ends (it was about 11 px and 14 px). The child switcher (for families with more than one child) has 12 px each side and 8 px from the name to the arrow. Before, it had 16 px on the left and 12 px on the right in the preview, and 6 px to the arrow in the app.
- **Header pills line up.** The school pill, the round @Helm button and the child pill are the same height (48 px) and on the same centre line. In the top bar of the other roles, the avatar, school building, school name, @Helm and the bell share one centre line.
- **Long names** are still cut with "…" and stay vertically centred. Because the header pills now have equal room at both ends, a long school or child name on a phone is cut a few letters sooner (for example "Jahei…" where it was "Jaheim …").
- **The "ScholarHelm JA" cap pill is unchanged.** It keeps its locked 6 px gap and 12 px sides (decision 352).

## 4. Things meant to be centred

In the app, the test checks the greetings, the big day headline, the empty states (drawing and title), the "Demo data – not real" pill and the single-action buttons on every tab at three sizes. In the preview it checks the "Demo data – not real" pill. All of them were already centred within 1 px, so they did not change. Lists and paragraphs stay left-aligned, so they are easy to read.

On a computer, the real app's "Demo data – not real" pill is centred on the content column (the part beside the side bar), not on the whole window. The headings and cards in that column are centred the same way, so it was left as it is.

## 5. The centring test

Two new tests take a picture of every tab of each role, and Settings, at three sizes: iPhone (390 x 844), small Android (360 x 740) and computer (1440 x 900). They cover parent, student, teacher and admin. They fail if any avatar, icon or pill content is more than 1 px off centre, and they name what is off.

- `app/e2e/alignment.spec.ts`: the real app.
- `app/e2e/alignment-preview.spec.ts`: the preview file.
- `app/e2e/align-measure.ts`: how they measure. It finds where the letters are actually drawn, not just the text's box. It uses the baseline, measured exactly, and the height of the capitals in the same font. Because of this, the capital-trim and the 0.5 px nudge are judged exactly as they look.
- `app/src/design/__tests__/avatar.test.tsx` checks that `Avatar` is the only avatar in the app and is styled as described above.

## 6. Pictures

All are in `design/alignment/`, at two pixels per point. For each role (parent, student, teacher, admin), in the app and the preview, there is a before and an after of:

- the header (`*-header-390-*.png`, and the computer header `*-header-1440-*.png`)
- the tab bar (`*-tabbar-390-*.png`)
- Home (`*-home-390-*.png`)
- Settings (`*-settings-390-*.png`)

The `compare-*.png` sheets put before (left) and after (right) side by side, all four roles together.

The app pictures are of today, a holiday (the family Home says "No school today"). The preview pictures are of a school day in Term 2.

## Files

- App: `src/design/Avatar.tsx` (new), `src/styles.css` (the "alignment pass" block, the header pills, the day pill), `src/helm/helm.css`, `src/design/bold.tsx` (section count, status pill, ring, child switcher), `src/shell/AppShell.tsx`, `TabBar.tsx`, `DemoBanner.tsx`, the family Home, family sheet, My children, Messages, Progress, the live map and the scanner.
- Preview: `scripts/demo-v45-patches.py`, `scripts/demo-parts/v45.css` and `v45.js` (new layer v45, added to `build-polished-demo.py`). The preview HTML was rebuilt.
