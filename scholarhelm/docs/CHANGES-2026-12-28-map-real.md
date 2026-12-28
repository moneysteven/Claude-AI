# The Map tab: a real map of Jamaica, no demo buses (Monday 28 December 2026)

The owner's request: "Update ONLY the Map tab in ScholarHelm JA so it shows a clean, real, live interactive map of Jamaica with accurate roads, towns, parishes, and school pins, with NO fake moving buses and NO fake bus routes for now." Only the Map tab changed, in the real app and in the preview. Home, Progress, Notes, Settings, sign-in, QR linking, the policies and the design tokens were not touched. The decisions are in `OWNER-DECISIONS.md` under "Map tab, 28 December 2026".

## What you see on the Map tab

- **The whole screen is the map**, edge to edge. On a computer it fills the space beside the side menu (before, it covered the menu).
- **The map is real.** It uses free OpenStreetMap map data from OpenFreeMap, drawn on the phone by MapLibre (free, no key, no bill):
  - real roads and highways, with their names;
  - towns and villages, with Kingston, Montego Bay, Spanish Town, Mandeville, Savanna-la-Mar and the rest;
  - the 14 parish names and their borders;
  - the sea, rivers and parks, and buildings close up.
- **Day** looks like Apple Maps: warm cream land, white roads with a thin edge, blue water. **Night** follows the phone's dark setting: a dark map with light names. It switches by itself when the phone does.
- **Move it with your fingers**: drag to move, pinch to zoom, turn with two fingers, and tilt by dragging two fingers up. With a mouse, scroll to zoom and right-drag to turn and tilt.
- **It stays around Jamaica.** You can zoom out to see the whole island, but you can't drag it off to Cuba or Haiti.
- **It opens on your school**: your child's school (parents and students), or your own school (teachers and staff). The school is an emerald pin with its name under it.
- **Only your own school is shown.** The map leaves out every other school, shop and point of interest, as before (the privacy rule for the map). A parent with children at two schools switches between them with the school buttons on the card.
- **Recentre** (the round button with a target, top right) glides back to your school, the right way up. With Reduce Motion on, it jumps straight back.
- **Bus tracking** (the bus button under it) opens one small note: "Live school bus tracking will appear here once your school connects GPS trackers." Close puts it away. If a family has turned School Bus Tracking off in Settings, the note also says so, with a button to open Settings.

## What was taken off the map

- **No buses, no moving bus, no routes, no stops and no bus zone on the Map tab.** The "Notify me when the bus leaves" button and the bus timetable card are gone from the map too.
- **Nothing was deleted from the system.** The `bus_positions` table, the tracker web address, the bus alerts and "My Bus Zone" are all still there and still tested. The bus map is kept in its own file, switched off with one setting (`LIVE_BUS_MARKERS`), ready for when real GPS trackers are connected.
- The Map tab no longer asks the server for buses at all, so no bus data is loaded while it is hidden.
- The bus line on **Home** is not part of the Map tab, so it is unchanged (see "For the owner" below).

## When the internet is weak or a phone is old

- **No internet**: the map is the one built into the app (coastline, parish borders, main roads and street names), with "Offline map" in the credits. No error is shown.
- **A phone that can't draw the full map** (no WebGL, rare): a plain map with the same roads, parish names and school pin, and the note "Simple map: this phone cannot draw the full map, so a plain one is shown." You can still drag and pinch it.

## The preview

- The preview's Map tab now matches: your school only, no demo buses or routes, the same Recentre and Bus tracking buttons and note, the same Day and Night colours.
- It first shows the map built into the preview file. Then it checks, once, whether the free map tiles can be reached. If they can, the real map fades in over it. If they can't, the built-in map stays. Either way the preview keeps working.
- **What the claude.ai viewer shows:** the viewer usually blocks pages from reaching other websites, so there you will most likely see the built-in map (the browser may write one "refused to connect" line in its developer console; nothing shows on screen). Opened as a file in Safari or Chrome, or on a phone with internet, the preview shows the real live map.
- The real-map code (MapLibre 6.23.1, the same version as the app, with its free BSD licence) is now inside the preview file, so the file is about 1.6 MB bigger (12.9 MB). It is checked against `scripts/vendor/SHA256SUMS` like the other bundled code.
- The demo buses are still in the preview's data, for the admin and driver screens; the Map tab just doesn't show them.

## Checked

- The real map was loaded in Chrome at phone size (390 by 844) and computer size (1440 by 900), Day and Night, with the live tiles: road names around the demo school (Constant Spring Road, Hope Road, Half Way Tree Road, Eastwood Park Road), and, zoomed out, Kingston, Montego Bay, Ocho Rios, Negril, Spanish Town, Savanna-la-Mar, Mandeville, May Pen, Port Antonio and the parish names. No errors in the browser console.
- The map's font files and data come from tiles.openfreemap.org only; it needs no sprite or icon host. The app's security settings already allowed that address.
- Pictures are in `docs/design/map-real/`:
  - real app: `app-map-mobile-day/night`, `app-map-desktop-day/night`, `app-bus-tracking-empty-mobile/desktop-day/night`, and `app-map-island-*` (the whole island, zoomed out);
  - preview: `preview-map-mobile-day/night`, `preview-map-desktop-day/night` (live tiles), `preview-map-mobile-offline-day/night` and `preview-bus-tracking-empty-day/night` (as a viewer that blocks outside connections shows it).

## Tests

- New: `map28.test.tsx` (13 checks: no bus markers, no bus data asked for, own school only, the Bus tracking note, the map style has no shops, schools or icons, roads leave out railways and ferries, colours come from the tokens, each parish name sits inside its own parish, the limits hold Jamaica and leave out Cuba and Haiti), `map-real.spec.ts` (8 checks in the browser: full screen, own pin only, no bus layers or bus requests, Recentre, limits, Day and Night, no internet, no WebGL, a teacher's view, no console errors) and `map-real-preview.spec.ts` (the preview's Map tab).
- Changed, because the owner removed the buses from the map (nothing else was weakened):
  - `ck4-live-map.spec.ts`: "parent sees their own school's buses" is now "parent sees their own school and no buses, routes or names"; "tapping another bus" is removed (there are no buses to tap); "Notify me" and "My Bus Zone" now check the same server alerts directly, since the buttons are no longer on the map; the Settings switch now checks the note in Bus tracking; Reduce Motion now checks that Recentre jumps instead of gliding; staff and students now check their own school pin and no buses.
  - `ck4-shots.spec.ts`: the bus map pictures were dropped; the Settings and Home pictures stay.
  - `i18n.test.ts`: the kept bus map file (`BusLiveMap.tsx`) was added to the list of files checked for plain text.

## For the owner

- **Home still has a bus line** ("Bus 12 · Route 1" in the preview, the bus row in the app). Home was outside this task. Say if it should be hidden too until trackers are connected.
- The real map shows OpenStreetMap's own place names, so a few small places may be spelt as local mappers wrote them.
