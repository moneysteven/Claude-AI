# Changes, Saturday 26 December 2026: Stage 4, parish, school and the real Jamaica map

The owner's master prompt of 25 December 2026 (word for word in `SPEC.md`), Stage 4 only: "PARISH, SCHOOL AND THE REAL JAMAICA MAP". The owner's go-ahead ("next", Saturday 26 December 2026) is recorded in `SPEC.md`; the decisions are 145 to 156 in `OWNER-DECISIONS.md`, with the lists only the owner can settle. Stage 5 (bus routes and stop names) has not been started.

The preview keeps its bundled offline Jamaica map (the canvas drawn from `d-JM_GEO`, `d-OSM_ROADS` and `d-STREET_LABELS`). No Google Maps, and no switch to map tiles. The real app keeps the free OpenStreetMap tiles it already had (an earlier owner decision; nothing new was added). The Stage 2 look, the Stage 3 motion, the layout, navigation and sign-in flow are unchanged.

Pictures, 390 px wide at device scale 2: `design/v25/` (list at the end).

## The Stage 4 rules, and where each is done

| Rule | Preview (`docs/design/ScholarHelm-JA-demo.html`) | Real app (`app/`, `supabase/`) |
|---|---|---|
| "Find your school": parish, then Primary or High school, then the school | Kept from before: the finder on sign-in and in Settings asks parish, then Primary or High, then the school. Primary lists primary and all-age schools; High lists high schools | The sign-in picker now asks parish, then "Primary or high school?", then the school (it went straight from parish to school). The server says each school's level (`school_directory` returns `level` and `has_pin`). A school whose level is not recorded is listed under both, in its own "Other schools in ..." group, so nobody is locked out |
| The chosen school becomes the school everywhere | Header, crest, Home, Attendance, Reports, Messages, Bus and Settings all name the chosen school; each main tab has the school name under its title. The parent's term report now starts with the school's name | Already true: the app's school comes from the person's account (the school they belong to), shown in the top bar and on every screen |
| The map opens centred on the person's own school at street zoom, with its name | Every map (Bus tab, the new Settings "School on the map" panel, the public bus map, the driver map, the older parent map) opens centred on the school at street zoom (about 1,100 m across) with the school's full name beside its pin. The Bus tab no longer starts on the whole route and then follows the bus (the "Follow bus" button still does that) | The Bus map opens centred on the school at zoom 16 (street names show) with the school's name; it used to fit to zoom 14 |
| Pinch out: parish, then island | Pinch or the minus button: the parish (St. James about 70 km across, with the parish name) and then the whole island (about 280 km) | Zoom now goes out to 7, where the whole island fits on a phone (it stopped at 9) |
| Only that school | One school marker on every map: the person's own school. Other schools' pins are no longer drawn | Already true: the server only returns the person's own schools (`my_school_places`, below), and the map draws only the one chosen |
| A parent with children at two schools switches between those two only | Two chips on the Bus tab and in the Settings map panel; a tap anywhere for a school that is not theirs is refused | A switch on the Bus sheet ("Your children's schools") with exactly their schools from the server |
| A parish lists only its own schools; Kingston and St. Andrew apart | Checked for all 14 parishes. The data keeps Kingston and St. Andrew apart, so they stay apart | The server lists one parish at a time (unchanged); tested that Kingston never lists a St. Andrew school |
| No pin: in the list, no pin, "Location not confirmed" | Cairn Curran Primary and Chantilly Primary (Westmoreland) are in the list marked "Location not confirmed", get no pin and no invented position; their map shows the parish with the note | The picker marks a school with no pin "Location not confirmed". The Bus screen shows no map for such a school, only "Location not confirmed" (the real app has no school without a pin today; tested with a faked answer) |
| Approximate pins say so | The 136 pins marked approximate show "Approximate location" under the school name on the map, with a line under the map | New `school_locations.is_approx` (false for every pin the admin places); the map shows "Approximate location" under the name and a line on the sheet |
| Messy names fixed only when clear | 15 names fixed (list below, decision 151); the old name is kept in the data as `oldName`. 12 left for the owner (decision 152) | The real app has only the schools that use it (two demo schools); no names to fix |
| Non-school "unknown" entries hidden from parent and student pickers | 9 hidden (decision 153) | The real app's list has only schools that use it; there are none |
| Credits exactly | "Roads © OpenStreetMap", "Borders: geoBoundaries (CC BY 4.0)" and "School list and locations © OpenStreetMap contributors and the Ministry of Education school list." on the map, the Bus tab, the Settings map panel and the finder's school list (the last line was cut short before) | The map credit "Map © OpenStreetMap contributors" is kept. The school list credit is not added: the real app's school positions come from each school's office, not from that list |

## Database (real app)

New migration `supabase/migrations/20261226000100_stage4_school_map.sql`:
- `school_locations.is_approx` (default false); `set_school_pin` makes the pin exact.
- `school_directory` adds `level` ('primary' for primary, infant, prep, primary and junior high, all-age; 'high' for high and secondary; 'other' otherwise) and `has_pin`. Still only for the server (the `set-up` function).
- New `my_school_places()`: the signed-in person's own schools (student, staff, driver, or parent of a child there), each with its pin or with no position when it has none, and `is_approx`. Not callable signed out. The Bus screen uses it instead of `my_school_pins` (kept).

## Tests (all run on Saturday 26 December 2026, on this machine)

Real app:
- `npx tsc -p tsconfig.app.json --noEmit`: no errors.
- `npx vitest run`: 26 files, 175 tests passed. New `src/screens/__tests__/stage4.test.tsx` (5 tests): levels; no position is ever guessed; one school opens at zoom 16 and the island fits at zoom 7; only the chosen school is drawn and a parent switches between their two; a school with no pin gets no map and "Location not confirmed". `map18.test.ts` now checks zooming out goes past 9 to 7 and stops there (it checked it stopped at 9, the old limit).
- New `e2e/v25-map.spec.ts` (6 tests, passed): parish, Primary or High, school (St. Andrew Primary lists Demo Primary not Demo High, and the reverse; Kingston High lists none); "Location not confirmed" and the "Other schools" group; the parent's map opens on Demo High School at zoom 16 only, one pin, centred, and zooms out to 7; a student the same; a two-school parent switches between exactly those two, the second marked "Approximate location"; a school with no pin gets no map. `e2e/bus.spec.ts` (4) passed. `e2e/step4.spec.ts` and `step4-shots.spec.ts` now take the new Primary or High step (the same checks, plus that High lists no primary).
- Full phone project as CI runs it (`npx playwright test --project=phone --trace off`): 163 passed, 114 skipped (the picture runs that need a switch such as `V25_SHOTS=1`, and the skips the project already had), 0 failed, in 11.7 minutes.
- `node scripts/check-tokens.mjs`: 0. `check-strings --strict`: 0. `check-syntax`: 0 faults.
- Database (`scripts/test-db.sh`): 1,543 passed, 0 failed, including the new `26_stage4.test.sql` (19): one parish only, level, has pin, no pin, the browser cannot call the list, a school with no pin has no position and no pin, approximate pins, a placed pin is exact, a parent, student and teacher each get only their own school, a Ministry viewer and an outsider get none, signed out refused, a two-school parent gets exactly two. The first run found that the new migration had replaced the step 3 fresh-sign-in check on `set_school_pin`; fixed by changing the inner function instead, and the step 3 test passes again.

Preview (rebuilt with `python3 scripts/build-polished-demo.py`, 289 patches, 11.05 MB). A Playwright check of the built file, 390 px: **598 checks passed, 0 failed**:
- All 14 parishes, Primary and High (28 lists): each list has only that parish's schools, only the right kind, the same number as the data, no non-schools, no repeats. Counts: Kingston 30 / 15, St. Andrew 156 / 32, St. Thomas 52 / 6, Portland 50 / 5, St. Mary 59 / 11, St. Ann 84 / 16, Trelawny 35 / 8, St. James 78 / 28, Hanover 38 / 7, Westmoreland 69 / 9, St. Elizabeth 84 / 15, Manchester 70 / 18, Clarendon 99 / 24, St. Catherine 136 / 23 (Primary / High).
- Cairn Curran Primary and Chantilly Primary listed with "Location not confirmed"; chosen, they get no marker, the note, and the parish view.
- The 9 non-school entries in no picker.
- Picked at five schools outside Westmoreland: Kingston College (Kingston, parent), Cornwall College (St. James, student), Black River Primary (St. Elizabeth, primary parent), Titchfield High (Portland, teacher) and Montpelier College (St. James, approximate pin, parent), Day and Night: the header and crest, Home, Attendance, Reports, Messages, Bus and Settings name that school and no other; the Bus map and the Settings map show one marker at the school's own coordinates, centred, about 1,100 m across, with the exact credits; zooming out shows the parish then the island; Montpelier College shows "Approximate location".
- A parent with children at two schools: two chips, exactly their two schools, on the Bus tab and in Settings; a school not theirs is refused.
- No sideways scroll at 390 px, no console errors, Day and Night.

CI after the push: [filled in below].

## Not done, and why

- Stage 5 (bus routes and stop names) is not started. Seen while checking, for Stage 5: stop names such as "Hanover stop (4)" and stop labels that overlap.
- The preview's Bus tab still draws the demo bus and its route (Stage 5 territory); only the school markers were cut to the person's own school.
- 30 school pins sit just outside the outline of their listed parish (decision 155). They were not moved: most are on a border or the outline is simplified; moving them would be guessing.
- The real app has no national school list (only schools that use it), so the name fixes and hidden entries have no place there. Basic (early childhood) schools and schools whose level is not recorded are not in the preview's Primary or High lists (as before); the second are listed for the owner (decision 154).
- The real-app map pictures were taken with the map tiles answered by a blank picture: the build machine cannot reach OpenStreetMap's tile server. They show the pin, the name and the controls on an empty map.

## Pictures (`design/v25/`)

Preview: `demo-picker-1-parish-day.png`, `-night`; `demo-picker-2-type-day`, `-night`; `demo-picker-3-school-list-day`, `-night`; `demo-picker-3-school-location-not-confirmed-day`, `-night`; `demo-map-street-kingston-college-day`, `-night`; `demo-map-street-cornwall-college-day`; `demo-map-street-montpelier-college-day`, `-night` (approximate location); `demo-map-zoomed-out-parish-day`; `demo-map-zoomed-out-island-day`; `demo-map-location-not-confirmed-day`, `-night`; `demo-map-two-schools-first-day`, `-night`; `demo-map-two-schools-second-day`, `-night`; `demo-map-panel-kingston-college-parent-day`, `-night`; `demo-map-panel-cornwall-college-student-day`; `demo-map-panel-black-river-primary-prim-parent-day`, `-night`; `demo-map-panel-titchfield-high-teacher-day`; `demo-map-panel-montpelier-college-parent-day`, `-night` (29).

Real app: `app-picker-1-parish-day`, `-night`; `app-picker-2-type-day`, `-night`; `app-picker-3-school-list-day`, `-night`; `app-picker-3-school-location-not-confirmed-day`, `-night`; `app-map-street-demo-high-day`, `-night`; `app-map-zoomed-out-parish-day`, `-night`; `app-map-zoomed-out-island-day`, `-night`; `app-map-two-schools-first-day`, `-night`; `app-map-approximate-location-day`, `-night`; `app-map-location-not-confirmed-day`, `-night` (20). Made by `e2e/v25-shots.spec.ts` with `V25_SHOTS=1`.
