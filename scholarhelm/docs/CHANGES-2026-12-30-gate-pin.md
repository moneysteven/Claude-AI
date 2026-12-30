# The school gate pin screen (Wednesday 30 December 2026)

The owner's words: "Build gate pin screen". The request is in `SPEC.md`; decision 337 in `OWNER-DECISIONS.md` (decision 334 now points to it). Pictures: `design/gate-pin/`.

Nothing else was changed: no other screen, sign-in, QR linking, map privacy or server function. The server function `set_school_pin` already existed (admin only, a fresh sign-in, inside Jamaica, makes the pin exact); the screen uses it as it is.

## What you get

- **School settings > School gate pin** (school admins): a new row at the top of School settings.
- **The Map asks for it**: when your school's pin is approximate (or has no pin), the Map's card shows a green "Set your school's exact gate pin" button, with "Only the school office sees this." Only the admins of that school see it. Families, students and teachers never do, and a teacher or parent who types the address gets "Page not found".
- **The screen**: the real map (the same map as the Map tab), with your school's building pin fixed in the middle. Drag the map until the pin's point sits on the school gate. The position is shown in plain words, for example "18.012750 north, 76.796950 west". You can add a label, for example "Main gate, Hope Road". Tap **Save gate pin**.
- **Saving** asks "Confirm it's you" (your authenticator code) when you signed in more than 5 minutes ago, like every school setting. Then: "Gate pin saved. Families now see the exact location." The "Approximate location" note goes away on the screen, on the Map and on the pin, for everyone at the school.
- **Outside Jamaica is refused**: "The pin must be in Jamaica. Move the map back to your school gate." The app uses the same box as the server (latitude 17 to 19 north, longitude 75.5 to 79 west), so the server would refuse it too.
- **Cancel** and the round back button go back to where you came from (School settings or the Map).
- **The preview** (layer v39) has the same screen for the test admin: from School settings, and from Settings > School on the map when the school's pin is approximate (for example St. Ayres High, St. James). Saving there changes the preview only, until the page is reloaded.

## Not added

- **"Use my location"**: decision 287 says the app never reads the phone's location (camera only on the phones; no location permission on iPhone or Android, and the store privacy answers say the app never reads GPS). Adding it would need the phone permission words, a change to those answers and your yes. Say so if you want it.

## Tests

- `app/e2e/gate-pin.spec.ts` (new): the admin opens it from School settings and from the Map's prompt; drags the map; a point off the coast is refused and nothing is saved; Cancel goes back; after "Confirm it's you" (the code) the pin is saved through the real server and the approximate note is gone on the screen and the Map; a parent and a teacher never see the prompt and get "Page not found". The demo school's pin is put back after every test.
- `app/e2e/gate-pin-preview.spec.ts` (new): the same in the preview file.
- `supabase/tests/database/40_gate_pin.test.sql` (new pgTAP, no server change): a teacher, a parent, another school's admin and a signed-out visitor are refused; points outside Jamaica are refused and change nothing; a sign-in 10 minutes old is refused; a saved pin is exact, rounded to 6 decimal places, with a tidy label, and families see it at once.
- `app/src/lib/gatePin.test.ts` (new): the Jamaica box, and that it is the same box as the server's.
- Added (nothing removed): the new screen joins the accessibility check (`e2e/a11y.spec.ts`) and the "every inner screen has a working back button" list (`e2e/v20-zoom.spec.ts`).
