# Master fix, Checkpoint 2: whole-app centring and alignment (Saturday 2 January 2027)

The owner's master fix prompt, Checkpoint 2. Only centring, alignment and the header fixes the prompt lists. No
colours, features or grade rules changed. Decisions 465 to 471. The work is in both places:

- **The preview:** `scripts/demo-parts/cp2.js`, `cp2.css` and `scripts/demo-cp2-patches.py`, the last layer
  after Checkpoint 1.
- **The real app:** `src/design/optical.ts`, `Avatar.tsx`, `FitText.tsx`, `bold.tsx`,
  `screens/home/FamilyHome.tsx`, `FamilySheet.tsx` and `src/styles.css`.

## Proof

### The automated test

`app/e2e/master-align-preview.spec.ts` checks every role, by Day and by Night, at iPhone 390 × 844, small
Android 360 × 740 and desktop 1440 × 900. On each it opens every tab, Settings and (for a family) Your family.
It fails if anything is more than 1 px off, or more than 0.5 px for avatar letters.

It runs the earlier checks (`e2e/align-measure.ts`) plus the new ones in `e2e/align-master.ts`:

- Avatar letters are judged on their real ink, measured with a canvas, and the gold ring is checked.
- List rows: the checkmark, chevron, text block and leading avatar or "+" are each checked against the row's
  middle line.
- The family sheet's leading column.
- Header controls are 44 px on one line.
- The quick actions sit in the middle.
- The Home card numbers sit on one line.
- No header name is cut off with "…".

| Run | Result |
|---|---|
| Before (the build from Checkpoint 1) | 8 of 8 failed, 38 different problems |
| After | 8 of 8 passed, 0 problems |

The real app's `e2e/alignment.spec.ts` now runs the same new checks:

- Day at all three sizes and Night at both phone sizes.
- The family sheet is included.

It needs the local database, so it runs in GitHub's checks, not in this workspace.

### Measured in the preview (iPhone 390 × 844, Day)

| Item | Target | Before | After |
|---|---|---|---|
| SW avatar, ink off centre (across, up/down) | 0.5 px or less | 0.11, 0.01 | -0.01, -0.04 |
| JW and TW avatars in Your family | 0.5 px or less | 0.06 to 0.11 | 0.00 to -0.04 |
| MW avatar in the parent's Settings | 0.5 px or less | 0.53 across (failed) | passes |
| PH and C avatars (admin, teacher) | 0.5 px or less | 0.03 or less | 0.03 or less |
| Gold ring | 2 px then 3.75 px | 2 px then 4 px | 2 px then 3.75 px |
| Your family: centre of the avatars and the "+" | one line | 49, 49, 49, 47 (the "+" 2 px off) | 51, 51, 51, 51 |
| Your family: where the titles start | one x | 87, 87, 87, 73 ("Add child" 14 px off) | 93, 93, 93, 93 |
| Family Home header controls | 44 px, one line | 48, 48, 48 | 44, 44, 44 |
| Admin Today quick actions, off the middle | 0 | -43.75 px (an empty 4th slot) | 0.00 px |
| Home glance numbers (100% and 84%), top edge | one line | 610.91 and 608.91 (2 px apart) | 606.91 and 606.91 |
| Homework card chevrons, off the card's middle | 1 px or less | -15.34 to -37.64 px | on the middle |
| "A+" grade on small Android, off centre | 1 px or less | 1.42 px | passes |
| Header names cut off with "…" (all 4 roles, 390 and 360 px) | none | "Little London High" cut for every role; "Shanique · Gr 11" cut | none: "Little London" and "Shanique" |

## What changed

1. **One avatar, centred on its ink.**
   - Each set of initials is measured once in its own font with a canvas. The letters move by the difference
     between the centre of their text box and the centre of their real ink.
   - The gold ring is an even box-shadow: 2 px of the surface, then gold out to 3.75 px.
   - Every avatar in the app already uses the one `Avatar` component (and `.v45-av` in the preview). This
     adds the ink measure to it.
2. **Your family.**
   - The avatars are 36 px, and the "+" of Add child sits in the same 36 px column, so it is dead centre under
     SW, JW and TW.
   - Every title starts at the same x.
   - The checkmark and chevrons sit on each row's middle line.
3. **The family Home's header.**
   - Each control is 44 px tall on one line.
   - The child pill shows the first name only.
   - The school pill shows the plain cap glyph (no tile) and the longest form of the school's name that fits.
     The full name is still read out.
   - The "Demo data – not real" pill stays the slim pill under the header.
4. **The top bar.**
   - The green school tile is now the plain cap glyph.
   - The school's name fits whole. Its title holds the full name.
   - The greeting and the cards inside screens still show the full name.
5. **Admin Today.** The three quick actions (Invite, Notices, Fees) sit in the middle of the screen with 28 px
   between them. Four or more keep the even grid.
6. **Home glance cards.** The label row is two lines tall in both cards, so the numbers share one line. The
   wording is unchanged.
7. **Homework cards:** the chevron sits on the card's middle line.
8. **Grades in a row** never shrink below their letters.
9. **Narrow phones (under 375 px).** The header's spacing tightens a little so the short name still fits
   whole: 8 px sides and 14 px type. The room you see round the gold-ringed avatar stays even, with 8 px to
   the name.

## Tests

- Preview browser tests: every `*-preview` spec, with `master-align-preview` new.
  - The last full run had one timing failure under heavy parallel load (a Settings switch). It passed 3 of 3
    on its own and in a second loaded run.
  - The real-app specs in that set need the database and run in GitHub's checks.
- Unit tests: 68 files, 469 tests passed. The new `src/design/__tests__/master-align.test.tsx` covers the
  name forms, the centred quick actions, and the avatar with no canvas.
- Type check and the production build: clean.

### Tests changed because the owner replaced the design they checked

- `avatar.test.tsx`: the ring is now 3.75 px (was 4 px).
- `life-dec28-preview.spec.ts`:
  - The top bar shows the cap glyph where it showed the school building.
  - The top bar's school name is checked by its title (the full name) and a form that fits.
- `alignment.spec.ts`: checks the cap glyph in place of the header pill's school tile.

### Moved, no change

`e2e/align-preview-targets.ts` holds the preview's shared targets, so importing them no longer runs a spec
twice.

## Pictures (`docs/design/master-cp2/`)

- `compare-your-family-light.png`, `compare-your-family-dark.png`, `compare-parent-home.png`,
  `compare-admin-today.png` and `compare-parent-home-android.png`: before on the left, after on the right.
- `your-family-*`, `parent-home-*` and `admin-today-*`, each `-before` and `-after`, for iPhone Day, iPhone
  Night, Android 360 × 740 and desktop 1440 × 900.
