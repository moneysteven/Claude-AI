# Bus settings, buses, GPS trackers and routes (Monday 28 December 2026)

What the owner asked (answers 2, 3 and 4 of 28 December 2026): add the "Bus settings" page so nothing points to a missing screen, and a clean admin screen to add and remove bus trackers and manage routes, before Checkpoint 8; keep the GPS feed brand-neutral (any tracker that can send bus, lat, lng, heading and speed over HTTPS); and no staff downloads of class lists or marks until the attorney's review.

## What changed, in plain words

**For the school admin (More > School bus)**

- **Buses**: every bus with its routes and a status: Live, Last seen N min ago, Tracker added, no report yet, No tracker, or Locked. Add a bus (name, plate, seats), edit it, retire it (retiring removes its tracker, stops its routes and clears its position; its history stays).
- **GPS tracker on each bus**: Add tracker shows the tracker ID and secret once, with Copy buttons and "You won't see this secret again". Only a scrambled copy (SHA-256) of the secret is kept. A set-up card shows the web address, header and fields. Replace secret (same ID, new secret, the old one stops at once), Remove tracker (with a confirmation sheet) and Unlock (after 10 wrong secrets in 15 minutes). Every step is in the audit log.
- **Routes**: make or change a route for a bus: name, to school or home from school, departure and arrival times, stops in order (tap the map, or move the map and tap Pin here; drag a pin to move it; up and down to reorder), and an optional road line drawn by tapping the map (the school end is joined to the school pin). Stops a family uses can be renamed or moved but not removed. The route checks (R1 to R5) show under the form. Stops stay private: staff and the families on that route only. No child's name appears anywhere on these screens.
- **Bus settings** (the page the route check R5 points to): the school's bus tracking switch (off: trackers' reports are refused and no bus shows on any Map; this uses the school setting that was already there but did nothing), and how long a bus shows as Live (2, 3, 5 or 10 minutes; 3 before). It also lists each route's first problem, with a link to fix it, and the web address for installers.
- **Live map** is now in More for teachers and admins (the Checkpoint 4 notes said it was; it was missing).

**For families**

Nothing new to learn. "Bus settings" for a parent or student opens their own "School Bus Tracking & Zone Alerts" switch in Settings. If the school switches tracking off, the Map says so plainly.

**GPS trackers (any brand)**

The bus-tracker web address now takes JSON or a web form, common other field names (latitude, longitude, course, bearing, timestamp), speed in km/h, knots, mph or metres a second, accuracy, and the secret in `X-Tracker-Secret` when a tracker cannot set `Authorization`. The tracker's own ID and secret decide the bus. A `bus_id` may be sent but is never used to choose the bus; if it names another bus the answer says so and the position still goes to the tracker's own bus. Speed and accuracy are stored. The one-page installer guide is `BUS-TRACKER-SETUP.md`.

**Staff downloads stay off**

There is no download of class lists, gradebooks or mark sheets anywhere in the app, and no such function on the server. One server switch, `staff_exports_on`, is off, and the database refuses to switch it on until the attorney's review (a rule on the table). Any future download must call the server check first. The family term report PDF stays (one child's own report).

**Links**

A new test reads every address the screens and the database alerts point to and fails if any has no screen. It found none missing after Bus settings and Buses were added.

## The preview

The preview (V32 layer: `scripts/demo-parts/v32.js`, `v32.css`, `demo-v32-patches.py`) has the same screens for the School Admin, under More > School bus, with its invented buses: the Buses list with status, Add bus, Add tracker with the one-time secret, Replace secret, Remove tracker, Unlock, Retire, the route editor with stops placed on the preview's map (tap or Pin here) and the road line, and Bus settings. In the preview the school switch changes the admin's screens only; the families' Map in the preview still follows the family's own switch (the real app hides every bus).

## Tests

- Database: `33_bus_admin.test.sql` (90 checks: only that school's admins with the code manage buses, trackers and routes; secrets never readable; the switch and Live minutes; a bus_id never authority; exports off). Whole database suite 1,959 passed, 0 failed.
- Tracker function (Deno): 42 passed (6 new: forms, other names, speed units, two names refused, the secret header, bus_id and accuracy).
- API: `scripts/api-bus-admin-test.mjs`, 28 passed (register a tracker, a report with speed, a wrong secret, a bus_id for another bus ignored, a bus_id alone refused, replace and remove, no export endpoint answers).
- App: unit tests 253 passed (new: the link audit, the bus admin helpers); browser `e2e/bus-admin.spec.ts`, 6 passed; types, tokens, strings and syntax clean.

## Not done

- Placing a stop by searching an address (no free address search is wired in; stops are placed on the map).
- Bulk import of buses and routes from a file.
- Pictures are in `design/bus-admin/`.
