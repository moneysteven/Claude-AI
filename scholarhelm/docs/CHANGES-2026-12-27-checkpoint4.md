# Checkpoint 4: the flight-tracker Live Map, My Bus Zone and GPS trackers (Sunday 27 December 2026)

The owner said "next" after Checkpoint 3. Only Checkpoint 4 of the final locked design prompt (`SPEC.md`) was done: Screen 2, the Live Map (`design/reference/screen-2-map.png`), with My Bus Zone, the Settings bus switch, hardware GPS trackers in place of drivers, and the Bus Driver role removed. The Progress screen (Checkpoint 5), the bug fixes (Checkpoint 6), delete account and the phone app builds wait for the owner.

The owner was asked which buses a family sees and chose "Own school's buses" (decision 182). The owner's addendum of the same day (physical craft, depth and motion) is in `SPEC.md` word for word; only its Live Map parts were done now (decisions 186 to 188).

Every change is in both the real app and the preview, unless it says otherwise.

## What a parent sees on the Map tab

- **The map fills the screen.** Warm cream land, white roads with soft edges, faint green for parks and woods, no clutter. At night it is obsidian with soft grey roads.
- **Top glass pill:** "● Bus 9 · Live" with the child's parish inside it (for example "Westmoreland"). If the last position is more than 3 minutes old it says "Bus 9 · Last seen 4 min ago", never Live.
- **The school** is a deep emerald crest pin with a soft halo and a white name label. Only the child's own school is on the map.
- **The child's bus** is an emerald marker with soft ripple rings; its route is an emerald ribbon with a white edge and a soft shadow; the family's stop is a small white ring with a label.
- **The school's other buses** are small grey bus markers with only the bus number ("Bus 4"). Tapping one selects it: emerald, ripples, its route, its own sheet and a light haptic. Its stops stay private: "Stops are shown only to the families on this route."
- **One cream glass sheet** you can drag between three heights (with a little momentum):
  - the big time ("3:15 PM"), "School dismissal · 12 min ride home";
  - the route timeline in an inset box (emerald dot for the school, gold dot for the stop, with the ETA);
  - one solid emerald button "Notify me when Bus 9 leaves";
  - "Live · 1.4 km from school", "Demo bus: not a real bus", the bus chips, the map credits.
- **Times are real or say so.** The big time is the route's afternoon start time typed by the school; the ride time comes from the planned stop times; the ETA comes from the distance along the route and the tracker's speed. If something is missing the sheet says "Ride time not known yet" or "Time not set yet" (decisions 189, 190).
- **Credits:** "Roads © OpenStreetMap", "Borders: geoBoundaries (CC BY 4.0)", "School list and locations © OpenStreetMap contributors and the Ministry of Education school list".
- **The dock** floats above the sheet with Map active.
- **Real app only:** the camera tilts to 40 degrees and glides to frame the school and the bus, then follows the bus only when it nears the edge. The preview's map stays flat (decision 187).
- **Reduce Motion:** no glide, no ripples, no breathing zone edge; buses still move to their new spot, without easing.

Students with a bus open the same map from More (with Back). Staff (teachers and admins) see their school's buses from More, without Notify me or My Bus Zone.

## Notify me when Bus N leaves

- Tapping it stores the request for that account (`bus_leave_alerts`) and the button says "We will tell you when Bus 9 leaves", with "Cancel this alert".
- System notification permission is asked only then, never before.
- When the tracker shows the bus moving away from school (more than 150 m), the database writes the alert ("Bus 9 has left Demo High School. It left at 3:29 PM.") as an in-app notification, and the open app shows it at once (decision 193).

## My Bus Zone

- "My Bus Zone" (the target button on the map) opens a panel. The parent taps the map at their lane, scheme or road; only they can see this pin.
- An iOS slider sets the distance: 500 m, 1 km, 2 km or 3 km. The zone is a soft translucent emerald circle.
- When the selected bus comes into the circle: "Bus 9 just entered your zone. Time to head out." (the database sends it too, so it works with the app closed).
- Stored per account (`bus_zones`); only that account can read or change it, not other parents, students, staff or admins, and it is kept out of the audit log (decision 194).

## Settings: "School Bus Tracking & Zone Alerts"

- An iOS switch in Settings, stored per account (`bus_prefs` in the database; on the phone in the preview).
- Off: no bus or zone alerts, no bus row on Home (Checkpoint 3's `busOnHome()` hook and `S.v27busHome`), and the Map shows the school only, with "School Bus Tracking is off".

## Hardware GPS trackers replace drivers (database)

New migrations (old ones untouched):

- `supabase/migrations/20261227000200_ck4_remove_driver_role.sql`: removes the driver role (role grants, the route-driver table, driver trip functions, Bus SOS, delay and stop buttons), keeps every other alert and broadcast working, and moves R5 off drivers.
- `supabase/migrations/20261227000300_ck4_live_bus_map.sql`:
  - `bus_trackers`: one row per tracker (school, bus, label, SHA-256 of its secret, who registered it, revoked or not).
  - `bus_positions`: one row per bus (bus, route, latitude, longitude, heading, speed, updated at), coordinates checked to lie inside Jamaica. Row security: a family or staff member reads only their own school's buses. Realtime is on for this table only (decision 198).
  - `bus_zones`, `bus_prefs`, `bus_leave_alerts`: per account, row security to that account only.
  - Functions: `school_buses` (own school only; the parent's switcher picks the school), `my_bus_settings`, `set_my_bus_zone`, `clear_my_bus_zone`, `set_bus_tracking`, `request_bus_leave_alert`, `cancel_bus_leave_alert`, `register_bus_tracker`, `revoke_bus_tracker`, `school_trackers`, `set_route_path`, `tracker_report`, `demo_bus_position` (demo schools only).
  - `tracker_report` checks the secret, one report every 3 seconds per tracker, a lock after 10 wrong secrets in 15 minutes, coordinates in Jamaica, times not in the future or more than 10 minutes old; then it moves the bus and works out the leave and zone alerts.
- Edge Function `supabase/functions/bus-tracker` (the trackers' only door; no key in the app or the repository).
- Demo: `supabase/seed/demo.sql` (no driver; DEMO trackers), `supabase/seed/demo-bus-routes.sql` (routes along real OpenStreetMap roads into the demo school, built by `scripts/build-demo-bus-routes.mjs`), `scripts/demo-buses.mjs` (moves the demo buses, demo schools and a local database only; decision 196).

## Removing the Bus Driver role

- Real app: removed from "Who are you?", the navigation (`lib/nav.ts`), `DriverHome.tsx`, `Roster.tsx`, the old `FamilyBus.tsx`, `SchoolMap.tsx`, `map.css`, `lib/tiles.ts`, the driver tour in `FirstRun.tsx`, driver strings, the Bus SOS parts of `Alerts.tsx` and `Broadcast.tsx` ("parents and staff" now), `Security.tsx` (driver trusted-phone wording), `AdminHome.tsx`, `Notices.tsx`, `Today.tsx`, `controls.tsx`, `Gallery.tsx`, `types.ts`. Gate Security stays hidden as before.
- Preview: the driver role, its screens and its test account are gone (`scripts/demo-parts/v28.js`); the "Who are you?" list is Parent, Student, Teacher, School Admin (Gate Security hidden as before).
- Database: see above. Alerts and broadcasts still reach parents and staff.

## Tests changed or removed (the owner replaced the driver role and the old Bus tab)

End-to-end (`app/e2e`):

- `a11y.spec.ts`: the "driver screens" check removed (no driver screens).
- `audit-all.spec.ts`, `audit.spec.ts`, `builds.spec.ts`: the driver account rows removed.
- `catalogue.spec.ts`: the driver entry and the "running route and SOS" block removed.
- `roles.spec.ts`: "driver starts the route and gets SOS" removed.
- `screenshots.spec.ts`: the `05-driver-route` picture removed.
- `bus.spec.ts`: rewritten. The driver's offline roster test and the old map and student map tests removed; now a student opens the Live Map from More and `/roster` is "Page not found".
- `phone.spec.ts`: the trusted-phone test uses the demo admin instead of the driver (renamed "a staff member types the code once…").
- `security.spec.ts`: renamed "old remembered-phone secret cleared" (the driver was the example).
- `helpers.ts`, `hidden-roles.ts`, `fixtures/audit-extra.sql`: driver role switching and the driver trip set-up removed.
- `v25-map.spec.ts`, `v25-shots.spec.ts`: the Stage 4 map checks now look at the new Live Map (school pin, street zoom 15 to 16.5, zoom out, two-school switch, "Location not confirmed" kept).
- New: `ck4-live-map.spec.ts` (10 tests) and `ck4-shots.spec.ts` (pictures, only with `CK4_SHOTS=1`).

Unit tests (`app/src`):

- `lib/tiles.test.ts` and `screens/__tests__/map18.test.ts` removed with the old tile code and old map.
- `lib/__tests__/lib.test.ts`: the driver role left out of the role list; a new check that there is no driver role.
- `office.test.ts`: the roster grouping test and the SOS map link test removed; the audience text is now "parents and staff".
- `academics.test.tsx`, `learning.test.ts`: "driver cannot open X" now checks the student or Ministry viewer.
- `i18n.test.ts`: the bus screen file in the list is now `LiveMap.tsx`.
- `stage4.test.tsx`: updated to the new map.
- New: `lib/busMath.test.ts` (14 tests: distance, ETA, stale positions, zone entry, leaving school, own-school filter).

Database (`supabase/tests/database`):

- `_fixture.sql`: no driver; a tracker in its place.
- `04`: the driver section replaced by checks that the role and its functions are gone.
- `06`: broadcast recipients 9 to 7 (no drivers).
- `07`: the SOS, stop and delay checks replaced by "these functions no longer exist".
- `08`: the driver home section replaced.
- `10`, `11`: descriptions only.
- `12`: the live map section rewritten (a parent at school A sees only school A's buses).
- `13`: the remembered-phone example moved to a teacher; the rate-limit example now uses absence photos.
- `15`, `18`: R5 now tests a tracker being revoked and restored.
- `19`: the driver example moved to a teacher.
- `20`: function lists, audit exceptions and the Realtime check updated.
- `23`: the driver role-switch tests replaced.
- New: `29_ck4_live_bus_map.test.sql` (94 tests: other school's parent sees nothing, no student data in bus rows, zone privacy, tracker write path, Jamaica bounds, rate limit, wrong secret lock, revoked tracker, leave and zone alerts, switch off).

API scripts: `scripts/api-security-test.mjs` (driver trusted-phone tests moved to a teacher; tracker checks added), `scripts/api-step3-test.mjs` (bus-tracker function checks added), `scripts/check-deployment.mjs` (`raise_sos` replaced by `tracker_report`).

## The map engine (real app)

- MapLibre GL JS 6.23.1 (free) with OpenFreeMap vector tiles (free, no key) in our own styles (`app/src/screens/bus/mapStyle.ts`), with no text, POI or school layers from the tiles.
- **The tile host is blocked on the build machine (the network proxy refuses it), so the tiles were NOT tested here.** Every test and picture here shows the offline fallback: the bundled coastline, parish borders, roads and street names (`app/public/map`, split by parish; `scripts/extract-map-data.py`), with "Offline map" in the credits. Please open the Map once on a phone with signal to see the tiles.
- Realtime streams bus moves; if it cannot connect, the app checks every 10 seconds (`lib/busFeed.ts`).

## For later: real trackers [Owner to fill in: tracker brand/format]

What a school must do for each bus:

1. Buy a GPS tracker that can send an HTTPS POST (with a SIM data plan). [Owner to fill in: tracker brand/format]
2. The school admin registers the tracker for that bus. The database function `register_bus_tracker` (school admins only) returns the tracker's ID and secret once. Write them into the tracker's settings straight away; the secret cannot be shown again (the database keeps only a fingerprint of it). TODO: there is no screen for this in the app yet; until there is, Steven Scale Solutions runs it for the school.
3. Set the tracker to send to `https://<your project>.supabase.co/functions/v1/bus-tracker` every 5 to 15 seconds while the bus is moving (it may not send faster than once every 3 seconds).
4. Each report is a POST with the header `Authorization: Tracker <secret>` and a JSON body:
   `{ "tracker_id": "<id>", "lat": 18.0127, "lng": -76.7969, "heading": 180, "speed": 25, "recorded_at": "2026-12-27T15:20:05Z" }`
   (heading in degrees 0 to 360, speed in km/h, recorded_at optional, in UTC). If the tracker's own format is different, a small converter is needed. [Owner to fill in: tracker brand/format]
5. If a tracker is lost or stolen, it is revoked (`revoke_bus_tracker`); it stops working at once. Register a new one for the bus. `school_trackers` lists a school's trackers (never their secrets).
6. Each route needs its road path (`set_route_path`) and stop times so the map can draw the ribbon and work out the ETA. TODO: a screen for drawing the path; for now it is set from the demo build script.

## Checks run

See the final report of this checkpoint for the numbers: TypeScript, unit tests, the full phone Playwright project, the Checkpoint 4 end-to-end tests, pgTAP, API tests, tokens, strings, syntax and journeys checks, the preview sweep, and CI.

## Pictures (`design/ck4/`, 390 x 844 at 2x, Day and Night)

- `app-…` and `preview-…`: map with the selected bus, another bus selected, the zone with the slider, the zone-entered alert, the Notify me confirmation, the Settings switch off, Home without the bus row, "Who are you?" without Bus Driver; the app also has the bus-left alert; the preview also has the map with tracking off.
- `compare-map-vs-reference-day.png` and `-night.png`: the reference, the preview and the real app side by side.

## Not done here (waits for the owner or a later checkpoint)

- The tiles themselves (blocked here; the fallback was tested).
- The addendum's app-wide parts (other screens).
- The preview has no Map for staff (staff use the real app's map) and no tilt.
- A primary school without a bus shows "No school bus" on the Map (both the preview and the app); demo primary schools have no buses.
- Screens for admins to register and revoke trackers and to draw a route's road path (the database functions exist).
- The Deno test for the tracker function (`supabase/functions/tests/bus-tracker.test.ts`) was written but not run: Deno is not installed here or in CI.
