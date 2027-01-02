# Master fix, Checkpoint 1: speed and lag (Saturday 2 January 2027)

The owner's master fix prompt, Checkpoint 1: faster start, no freezes, a smooth Map and Progress, and less
background blur. Demo data only. Free tools only.

## How it was measured

All figures come from a headless Chrome script. It throttles the CPU 4 times (a cheap phone) and blocks the map
tile host. It was run on the preview before and after these changes, at Android 360 × 740 and iPhone 390 × 844,
twice each; the two runs are given as a range.

- **Start-up:** the time until the first screen can be used.
- **Blocking time (TBT):** every freeze over 50 ms, added up, in the first 3 seconds.
- **Longest freeze:** the longest single task.
- **Map and Progress:** frames per second for 2.5 seconds after tapping the tab, plus the worst frame.

## Before and after (the preview)

| Measure | Target | Before | After |
|---|---|---|---|
| Start-up, Android | under 1.2 s | 2.74 s | 1.18 to 1.31 s |
| Start-up, iPhone | under 1.2 s | 3.24 s | 1.53 to 1.56 s |
| Blocking time, Android | under 300 ms | 1,884 ms | 565 to 663 ms |
| Blocking time, iPhone | under 300 ms | 2,322 ms | 797 to 832 ms |
| Longest freeze at start, Android / iPhone | under 150 ms | 1,538 / 1,954 ms | 511 to 609 / 578 to 680 ms |
| Map tab, Android | 45 fps or more, no frame over 100 ms | 39 fps, worst frame 567 ms | 44 to 46 fps, worst frame 367 to 400 ms |
| Map tab, iPhone | the same | 36 fps, worst frame 600 ms | 38 to 40 fps, worst frame 533 to 650 ms |
| Progress tab, Android / iPhone | 50 fps or more | 54 / 53 fps | 52 to 55 / 54 to 55 fps |
| Progress centre after the count | exactly 84% | 84% | 84% |
| Progress centre 150 ms after tapping | never 0 | 73% while counting | 84% (busy phone: exact value at once) |
| Parts with background blur on screen | at most 3 | Home 5, Map 7, Welcome 3 | Home 1, Map 2, Welcome 1 |
| Preview file size | | 12.8 MB | 6.9 MB |
| Page errors | 0 | 0 | 0 |

**Met:**
- Progress: at least 50 fps, always ending on the exact value, never showing 0.
- Blur: at most three parts at once.
- No page errors.

**Much better but not yet at target:**
- Start-up is about twice as fast, and blocking time is a third of what it was.
- The Map is smoother.
- The preview is one 6.9 MB page with about 29,000 lines of script that must all be read before anything shows.
  At 4 times CPU throttling, that reading alone takes about 0.5 s.
- Getting under 300 ms of blocking time would mean splitting the preview into separate files. That is a rebuild
  of the preview, not a fix.

## The real app

The real app (the one that goes to the stores) is already split into small files by Vite. Measured the same way
on its first screen:

| Measure | Android 360 × 740 | iPhone 390 × 844 |
|---|---|---|
| First paint | 0.17 s | 0.15 s |
| First screen ready | 0.68 s | 0.50 s |
| Blocking time | 52 ms | 8 ms |
| Longest freeze | 75 ms | 56 ms |

## What changed in the preview (`scripts/demo-cp1-patches.py`, `scripts/demo-parts/cp1.css`)

1. **Big data read in the background.** The road map (6 MB) and street names are stored packed (gzip) and
   unpacked in a Web Worker after the first screen.
   - The worker also works out each road's box and map square, so opening the Map no longer adds up 540,000
     points on the main thread.
   - The map library (MapLibre) and the PDF reader are packed the same way and unpacked off the main thread.
   - The map library is prepared quietly a few seconds after start-up.
2. **Start-up sums done once.** The Jamaica date formatter is made once.
   - School-name matching cleans each name once and compares only schools in the same parish.
   - The parish borders are read when first needed.
   - The highway pieces are worked out when a map first draws.
   - The school list comes out exactly the same: all 1,341 schools were checked field by field.
3. **The no-emoji tidy-up** no longer scans the map data inside script tags.
4. **Scroll:** the top bar's class changes at most once a frame, and only when it needs to.
5. **Parish name spots** on the live map are worked out when the page is built. They are identical to the old
   sums for all 14 parishes.
6. **Demo bus routes** along real roads are made in a quiet moment after the Map opens (decision 464).
7. **Blur:** see decision 461.
   - The sign-in card keeps its glass: with the top bar, that is two.
   - Cards keep their own warm colour.
8. **The Progress ring:** see decision 462.

## What changed in the real app

- `useCountUp` in `app/src/design/bold.tsx` takes `startFraction` and `duration`. The Progress centre starts at
  65% of the value, counts for 450 ms and ends on the exact value.
- The ring and the number use one progress value.
- There is a new test: `app/src/design/__tests__/countup-start.test.tsx`.

## Checks

- Unit tests: 67 files, 465 tests passed (one new).
- Type check: clean.
- Preview browser tests: all 31 `*-preview` specs, `tabbar-glide` and `immersive-cp1`, 174 tests.
  - Three failed on the first run because the blur change had also recoloured cards and the sign-in card.
  - The code was fixed, not the tests, and both specs then passed: 15 of 15.
- The helper's message box (layer V55) is merged.
- The road map data still builds the app's offline map files: `scripts/extract-map-data.py` reads the packed
  blocks.

## Pictures (`docs/design/master-cp1/`)

- `home-*-before.png` and `home-*-after.png`: Home with the lighter blur. It looks the same.
- `progress-150ms-*`: the ring 150 ms after tapping Progress (before: 73% while counting; after: 84%).
- `progress-*`: the settled ring at 84%.
- Each comes in iPhone light, iPhone dark, Android 360 × 740 and desktop 1440 × 900.
