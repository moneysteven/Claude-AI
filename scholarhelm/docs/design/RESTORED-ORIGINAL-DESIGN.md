# Design v2 stopped: original design restored

8 December 2026, at the owner's request.

The app (`app/`) is back to commit `9b19caf` (Stage 7, before design polish v2): same layout, colours, screens, navigation and app icon. The only differences from `9b19caf` are:

| File | Why |
|---|---|
| `app/src/lib/format.ts` | Date fix 1: `formatDay` gives "8 December 2026" instead of "Tue 8 Dec". Date fix 2: `relativeTime` falls back to that date for anything older than two days |
| `app/src/lib/__tests__/lib.test.ts`, `app/src/screens/__tests__/learning.test.ts` | Expected text for the new date format (three strings; no test logic) |
| `app/src/screens/bus/FamilyBus.tsx` | Bug fix: a map tile that cannot load (offline, blocked) is hidden instead of showing a broken-image icon |
| `app/e2e/catalogue.spec.ts` | Screen-capture tool for the review files. Runs only when asked (`CATALOGUE=<folder>`); not part of the app |

**Removed:** the v2 design system and component sheet, the v2 tokens and contrast test, the v2 format test, the class-conversion script, and the migration `20261208000100_date_wording.sql` (alert text written by the database is back to its original wording, for example "Register for Tue 08 Dec.").

No security, permission or database-policy code was changed by the design work, so there was none to keep.

**Checks after the restore:** type check and build passed; unit tests 63 of 63 (the same count as at `9b19caf`); end-to-end 43 passed, 22 skipped; database tests 539 of 539; API security tests 34 of 34.

**Demo file:** `ScholarHelm-app-restored.html` (invented data only). Compare with `ScholarHelm-app-review-before.html`.

The Stage 1 to 3 design notes and review files in this folder are kept as a record only.
