# Checkpoint 1 audit: the real app against the final locked design prompt

Saturday 26 December 2026. Audit only: nothing in the app was changed for this checkpoint.

"Real app" means `scholarhelm/app` (Preact, Vite, Tailwind, TypeScript) with the Supabase backend in `scholarhelm/supabase`. The preview HTML is noted where it differs.

## Before Checkpoint 1: helper work

- The Stage 4 helper (parish, school and map, from the earlier master prompt) was stopped by the owner, but it had already committed and pushed `042588d`. The working tree is clean.
- CI on `042588d`: "App" passed. "Database, API and browser tests" failed while Supabase was starting on the GitHub machine (the image registry said "Rate exceeded", then port 54324 was already in use). No test ran, so this is not an app failure. It is being re-run. "Every screen at six sizes" was still running at the time of writing.
- Its changes have not been checked by me or published to the owner's link.

## What the app has and what is missing

| Item | Status in the real app | What is missing |
|---|---|---|
| Apple fonts | Partly. `--font-sans` and `--font-display` start with `-apple-system, BlinkMacSystemFont, "SF Pro ..."`. No serif font is used. | The stacks also list Inter, Roboto, Segoe UI and Helvetica Neue; the prompt wants only the Apple stack. Headline tracking is -0.03em (about -1px at 34px); the prompt wants -1.2px to -2.6px. Tabular figures are not set everywhere. |
| Design tokens | Different. The Stage 2 tokens are a flat #f5f5f3 (Day) and #0f1412 (Night), green #0b6b4f, no glass, no gold, no shadows of this kind. | Every token in the prompt: ivory #FAF8F3, morning sunlight gradient, ink #131614, emerald #0D5C43, Apple green #168A5F, gold #C9973A / #D9B25A, sage, hairlines, card and sheet radii, the card shadow, Liquid Glass, and the dark set. This reverses the Stage 2 "no glow, no glass" decisions. |
| Motion | Yes. `--ease` is already `cubic-bezier(0.32, 0.72, 0, 1)`, with a spring curve, Reduce Motion, iOS sheets and screen changes (Stage 3). | Rings filling "with a spring" on open may need tuning to match. |
| Haptics | No. | Capacitor Haptics (needs Capacitor first, Checkpoint 8). |
| Safe areas | Partly (9 places use `env(safe-area-inset-*)`). | Every screen checked, Dynamic Island, 44pt targets everywhere. |
| The three parent screens | No. Parent tabs today are Today, Attendance, Bus, Messages, More. | The 4-tab Liquid Glass dock (Home, Map, Progress, Notes), the School Day Arc Home, the flight-tracker Map, the Momentum Ring Progress. |
| Solid grading colours | No. `lib/grades.ts` has letter bands (`DEFAULT_SCALE`, `letterFor`) that schools can edit, but no shared Green / Orange / Red colour function, and no 75 / 55 cut-offs. | One shared function for every ring, bar, grade and attendance colour, admin-editable cut-offs (separate for attendance), Good / Watch / Support words. |
| Registration status | Partly. Family Home reads today's mark (`present`, `late`, `absent`, `excused`, minutes late) and shows it as text. | Green / Orange / Red pills, check-in time, the neutral states (before arrival, checked out, no school today), and the arc changing with the state. |
| Grade tracking | Partly. Marks and Progress screens exist (secondary and primary). | The ring, the solid bars, subject detail with weak topics flagged, and the colours on gradebook, reports and "needs support" lists. |
| Flight-tracker bus map | No. The family Bus screen (`screens/bus/FamilyBus.tsx`, 103 lines) shows the school map and "Live bus tracking will appear here once your school's buses have GPS trackers." | All active buses, tap to select, emerald ribbon route, bottom sheet with ETA, demo moving buses, Apple Maps-style colouring. |
| `bus_positions` | Partly. The table exists, keyed by `trip_id`, with `lat`, `lng`, `accuracy_m`, `heading_deg`, `recorded_at`, tied to a driver's trip. No Realtime subscription in the app. | Rows from a GPS tracker per bus (bus id, route, speed, `updated_at`) without a driver trip, Supabase Realtime streaming, and a safe way for trackers to write (a server key per tracker, never in the app). |
| My Bus Zone | No, not in the real app. The preview has a zone with an alert. | Private pin and radius slider (500 m to 3 km), the "entered your zone" alert, and an RLS-protected table so only the family sees it. |
| Settings bus toggle | No. | "School Bus Tracking & Zone Alerts" switch that turns off alerts and hides the Home bus row. |
| Map privacy | Yes. `my_school_pins` shows only the user's own school(s); Stage 4 (`042588d`) adds the two-school switch and approximate pins. | Keep; extend to the new map. |
| Missing pins | Cairn Curran Primary and Chantilly Primary have no coordinates. Stage 4 shows them as "Location not confirmed" with no pin. | Real coordinates. I cannot invent them: the owner or the Ministry list must supply them (TODO below). |
| Bus stop names | The real app has no generated stop names (stops come from the school's own route set-up). The messy names ("Little London square", "Little London (3)", "No.51b, 2C, St. Pauls, Little London") are in the preview only. | Fix in the preview (Checkpoint 6). |
| Student IDs | The bug is in the preview only (IDs stay STA-001-26-... when another school is picked). The real app makes numbers on the server per school. | Fix in the preview (Checkpoint 6). |
| Tia status | Preview only (Tia is a made-up preview child). | Make her status agree everywhere in the preview (Checkpoint 6). |
| Bus Driver role | Still present: `driver` tabs in `lib/nav.ts`, `DriverHome.tsx`, `Roster.tsx`, driver tour in `FirstRun.tsx`, driver rules in the database (`route_drivers`, trips). | Remove completely (Checkpoint 4), with the database and tests that depend on it. |
| Delete my account | No. Privacy lets a parent ask the school to delete a child's information, but there is no account deletion. | A "Delete my account" flow in Settings (Apple requires it) with a server function. |
| Privacy policy page | Partly. `/privacy` is the privacy notice, per-child consent and data requests, shown inside the app after sign-in. | A public Privacy Policy route that works without signing in, for the store listings. Wording needs the attorney. |
| Capacitor iOS / Android | No. No `capacitor.config`, no `ios` or `android` folders, no Capacitor packages. | Everything in Checkpoint 8. Building the iPhone app needs a Mac with Xcode, which this cloud machine does not have. |

## Things I need from the owner

1. The four reference images (screen-1-home.png, screen-2-map.png, screen-3-progress.png, scholarhelm-final-design.png). The prompt says they will be attached; they have not arrived. I will work from the text until then.
2. Real coordinates for Cairn Curran Primary and Chantilly Primary, or permission to leave them as "Location not confirmed". I will not guess them.
3. GPS trackers: the brand or the format they send, when known. Until then, demo buses move by themselves and are labelled as demo.
4. A Mac with Xcode, or an Apple developer account, will be needed at Checkpoint 8 to build and send the iPhone app. Nothing is needed now.

## Conflicts with earlier decisions (the new prompt wins)

- Stage 2 removed glass, glows and gold; the new tokens bring back Liquid Glass, morning sunlight and gold accents.
- Parent tabs change from Today, Attendance, Bus, Messages, More to Home, Map, Progress, Notes.
- The Bus Driver role, kept hidden for launch, is now removed completely; the earlier driver features (start run, tick students on and off) go with it.
- The earlier master prompt's Stage 5 to 9 are replaced by Checkpoints 2 to 8 of this prompt.
