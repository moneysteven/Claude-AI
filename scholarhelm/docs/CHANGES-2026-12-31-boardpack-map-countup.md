# The Board Pack, the Map and the count-up (Thursday 31 December 2026)

Your request: "Part 1 Board Pack remodel, Part 2 Map redesign, Part 3 Count-up animations". Pictures: `design/boardpack-map-countup/`.

Everything below is in both the real app and the preview file. Page titles stay 22 px. The Board Pack cover is the only place with a bigger title, because it is a cover inside its own screen. The app still uses the phone's own font (SF Pro on iPhone), no web fonts. Colours for Good, Watch and Support are solid, with no gradients.

## Part 1: the Board Pack

**Where it is.** The real app did not have a Board Pack screen before (only the preview did). It is now in the app for school admins: **More, then Board Pack** (the address is `/board-pack`). In the preview it opens from the Board Pack tool, as before.

**What it looks like, top to bottom:**

- **A cover.** The school building in an emerald glass tile, "Board Pack" in large bold letters, the school's name, then "Board of Management", the term and "Prepared Thursday 31 December 2026" in small spaced capitals, and a thin champagne line.
- **Four key numbers** in glass tiles, two by two on a phone (four in a row on a computer): attendance, average grade, incidents and staff present. Each has a line icon, a big number that counts up, and a short label.
- **One glass card per section**, each with a numbered circle, an icon, a title and one plain sentence, for example "Attendance is above the 85% PATH requirement".
  - **Attendance**: the school's average, and each class.
  - **Academic results**: one bar per subject, highest first. Each bar is green, orange or red by its grade band, with the percentage on the right. A faint dashed line marks where Good starts (75%, or your own cut-off from Settings). Tap a subject to see it class by class.
  - **Discipline**: the number of open incidents in large type, and one chip per type.
  - **Staffing** (preview only, see below): "35 of 37 in today" with a ring, and who is away, by role only (no names).
  - **Fees**: collected and still to pay, in J$.
  - **Early warning** (app): how many students are below the attendance threshold.
- **A confidential footer** with a lock: "Confidential · Protected under the Data Protection Act, 2020 · Viewed by" the person and the date.
- **At the bottom**: a calm grey pill with a lock, "Downloads are turned off for launch" (downloads stay off, as you decided), and a **Copy summary** button that copies the pack as plain text.
- The cards fade and rise gently as you scroll to them. With Reduce Motion they are simply there.

**Only real numbers.** Every number comes from the data the app (or the preview) already has. Where there is no data, the Board Pack says so or leaves the section out:

- **No "vs last term" arrows.** The app keeps no last-term figures yet, so the small trend arrows you described are not shown. They can be added once there are two terms of data.
- **Staff present, in the app, says "Not recorded yet".** The app does not record staff attendance yet, so the Staffing card is left out of the app's Board Pack. The preview has staff attendance in its sample data, so the preview shows the Staffing card with its ring.
- **Discipline in the app counts open incidents.** The app can only list open incidents to the admin, and it does not record suspensions, so the "0 suspensions" figure is shown in the preview only (where suspensions exist).
- **The preview's Board Pack** has no Early warning section (the preview has no early-warning list for the admin).

## Part 2: the Map

- **A warmer map.** Soft ivory land, pale sage parks, light blue-grey water, white roads with a warm edge, and gentle hills so Jamaica's hills show some depth. Night is now a matching warm charcoal (before it was a cold blue-black). Buildings rise in 3D when you zoom in close; tilt with two fingers.
- **A new school pin.** A rounded emerald glass teardrop with a white graduation cap, a soft shadow and a slow "breathing" halo. It pops in with a small spring. The school's name sits under it in a glass capsule.
- **The map buttons** are now crisp line icons in the style of the iPhone's own symbols, each in a 44 pt glass circle, stacked in one glass column on the right:
  - **Recentre** (the location arrow).
  - **My Bus Zone** (a dashed circle, not a bus), for parents and students only.
  - **Map style** (two layers): Flat map, or 3D view with buildings.
  - **Compass**: only shows when the map is turned; tap it to face north.
- **The school card** at the top is a glass capsule with the school, a parish chip and a small arrow. Tap it to open the school's details.
- **A glass sheet at the bottom** with three heights. Drag it, or tap the handle:
  - **Low**: your school (or schools) as chips, and Bus tracking.
  - **Middle**: the school's details and **Directions** (opens Apple Maps or Google Maps). Address, phone and school hours say "Not added yet", because the app does not store them yet.
  - **High**: My Bus Zone (families only): tap the map at your lane, choose 500 m, 1 km, 2 km or 3 km, and save. Only you can see it. The alert works once your school connects live bus tracking.
- **Credits** are behind a small round "i" button. **The scale** is a slim glass pill that shows while the map moves and hides 3 seconds after it stops.
- **Switching school** (families with children at two schools): the map now flies smoothly to the other school instead of starting again.
- **Unchanged:** a family sees only its own school's pin. There are still no buses, no routes and no Bus Driver app. Bus tracking still shows the quiet note until your school connects GPS trackers. All the map privacy tests still pass.

## Part 3: the count-up

- **One shared count-up** now drives the numbers: the attendance on Admin Home and the primary Overview, the Admin Home tiles, the parent's Progress ring and its subjects, the fee totals, and the Board Pack. In the preview it also drives the Home hero numbers and tiles.
- Numbers count from 0 to the real value: about 0.9 seconds for a percentage, 0.6 seconds for a small count under 20, never more than 1.2 seconds, on your soft ease. While counting they show whole numbers; they land exactly on the real value, decimals included (for example 95.4%). Money counts as J$ with commas and ends with its pennies (J$17,000.00).
- **The ring, the bar and the number move together**, on the same step, so the bar reaches its mark the moment the number lands. The colour is the final Good, Watch or Support colour from the start.
- It starts once the number is on screen, and counts again only when the value changes or you open the screen fresh. Cards that appear together start 80 ms apart.
- **Reduce Motion** shows the final number at once. Screen readers only ever hear the final number.

## Tests added

- `e2e/boardpack.spec.ts` (app): the cover, the four key-number tiles two by two, the numbered section cards, downloads off, the footer; the results bars sorted, solid colours, ending at their percentage, and class by class; the count-up landing exactly, and Reduce Motion.
- `e2e/boardpack-map-preview.spec.ts` (preview): the same Board Pack checks; the count-up and Reduce Motion; the Map's capsule, button column, My Bus Zone for families, and still no buses or zones.
- `src/lib/countUp.test.ts`: the count-up lands exactly, the bar ends at its percentage, Reduce Motion shows the final value at once, it stops cleanly, the 80 ms stagger, and the % and J$ formats.
- One existing check was updated because it checked the old design: the Night map's land colour (now the warm charcoal) in `e2e/map-real.spec.ts`.

## Pictures

In `design/boardpack-map-countup/`: the Board Pack and the Map on an iPhone (390 x 844) and a computer (1440 x 900), Day and Night, for the app (`app-…`) and the preview (`preview-…`), plus short count-up clips (`app-countup.webm`, `preview-countup.webm`).

## Decisions 368 to 380

368. The real app gets a Board Pack screen for school admins, under More (`/board-pack`), built only from data the app already has.
369. The Board Pack cover title is 34 px bold (a cover inside its own screen); page titles elsewhere stay 22 px.
370. No "vs last term" trend arrows until the app keeps last term's figures.
371. In the app, "Staff present" says "Not recorded yet" and the Staffing section is left out until staff attendance is recorded; the preview shows them from its sample data.
372. The app's Discipline section counts open incidents only and shows no suspensions figure until suspensions are recorded.
373. Board Pack downloads stay off for launch; "Copy summary" copies plain text.
374. The map's hills come from the free Terrain Tiles on AWS Open Data (no key); the app's security rules allow that one address.
375. The Night map is a warm charcoal (land #1C1A17) instead of the old cold blue-black (#14171C).
376. Map labels on the live map stay in the map's own font (Noto Sans from OpenFreeMap), because the map draws them itself and cannot use SF Pro; every button, card and sheet uses SF Pro.
377. My Bus Zone returns to the Map for parents and students only (not staff), inside the sheet, drawn on the map only while it is open.
378. School address, phone and hours say "Not added yet" on the Map until the app stores them.
379. The count-up draws rings by their line (stroke-dashoffset, as decision 341 allows) and bars by sliding (transform), both on the same progress as the number.
380. The count-up replays only when the value changes or the screen is opened fresh.
