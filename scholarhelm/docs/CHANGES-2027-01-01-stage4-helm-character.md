# Stage 4: Helm, the living Helm AI character (Friday 1 January 2027)

This note covers two owner prompts together:

- "Helm AI living character", Parts 1 to 6 and its VERIFY list. It replaces Part A (the plain orb) of Stage 4.
- The all-in-one prompt, Stage 4, Parts B, C and D and its VERIFY list.

Where the two overlap they are merged into one screen each: one **Customise** screen (living-character Part 5 and Stage 4 Part B) and one **immersive mode** (living-character Part 4 and Stage 4 Part C).

It is done in the real app (`scholarhelm/app`, the `helm` Edge Function and the database) and in the preview. The preview is layer V53: `scripts/demo-v53-patches.py` with `scripts/demo-parts/v53.js`, `v53.css` and `v53-engine.js`, registered after V52 in `scripts/build-polished-demo.py`. `v53-engine.js` is **generated** from the app's `app/src/helm/character/engine.ts` (`cd app && npm run preview:engine`), and a unit test fails if the two drift apart, so the preview's Helm moves exactly like the app's.

Not built here, on purpose: the full chat screen (composer, streaming, history) the owner will ask for next. Immersive mode is built so that screen can sit inside it: `HelmImmersive.tsx` is only the frame (the moving light, the stage with Helm, the title, a scroll area, a footer slot and an overlay slot); `HelmSheet.tsx` puts today's chat into those slots.

The hard rules still apply:
- Demo data only. Helm AI stays hidden for under-13 students and OFF for real schools until the owner records the attorney's approval.
- Demo mode needs no API key. Everything here works without one. What needs the key is listed in `docs/HELM-SETUP.md` section 4c.
- No key or secret is in the app, the code, the logs or this note.
- Every new ability reads and writes only with the signed-in person's own session, through the row rules and the app's own functions. Nothing uses the service key.

## What was built, part by part

### The living character (living-character Parts 1 to 3, replaces Stage 4 Part A)

- **Helm** (`app/src/helm/character/HelmCharacter.tsx`): one inline SVG (viewBox 120) with separate parts: shadow, a rounded squircle body tilted about -12 degrees, two tall white pill eyes, the graduation cap with a champagne-gold tassel, no mouth, and the reaction layer (pulse ring, orbiting dot, sparkle, confetti, the "needs you" dot). Emerald #168A5F by Day and #30D158 by Night ("Match app"). The glossy highlight is two see-through solid shapes, because the app does not allow SVG gradients (the one-solid-colour rule in `gradeColour.test.ts`).
- **The state machine** (`character/engine.ts`, pure and tested): breathing float, blinks, look-around, eyes that follow the mouse within 300 px on desktop and glance at a tap. An idle trick (flip, hop, wiggle, peek, tassel spin, tip the cap, head tilt) every 20 to 40 seconds, never the same twice in a row, never while typing, scrolling, reading or a number counting up, and never sooner than 20 seconds after the last. After 2 minutes idle a yawn, then sleepy eyes; a touch startles it awake. Perky in the morning, calmer after 9 pm (Jamaica time). Energy Calm, Normal or Playful changes how often.
- **Only transform and opacity change**, once per animation frame (`requestAnimationFrame`). The loop stops when the app is in the background, the screen is hidden, the battery saver is on (where the browser says so), or Helm is scrolled out of view.
- **Reduce Motion**: a still Helm with slow blinks; reactions become simple fades. **Calm mode**: no tricks, only breathing and blinks.
- **The button** (`HelmLauncher.tsx`): Helm in a round 44 pt glass button in the top bar slot (drawn at 40 pt on phones 360 px wide or less; the tap target stays 44 pt). It never covers content. VoiceOver: "Helm AI assistant"; the drawing is hidden from VoiceOver.
- **Reactions** (`character/bus.ts`): tap gives a squash-and-bounce "boing", then Helm AI opens; long-press, right-click or the menu key: it leans in and the quick actions pop out (New chat, Voice mode, Morning brief, Customise). First open of the day: a wave. Listening, thinking (while an answer is on its way), speaking (while reading aloud), done (after a receipt), good news (a flip and confetti in the band colour: Good, Watch or Support), error (a head shake), needs you (a champagne dot when a brief, reminder or watch alert is unread), dragging (on the immersive stage).

### Customise (living-character Part 5 and Stage 4 Part B, one screen)

Settings > Helm AI > Customise Helm AI (`/settings/helm-customise`, `HelmCustomise.tsx`):

- A live preview of Helm at 160 pt with the nickname and "Helm AI" under it, and **Show a trick**.
- Style: Living Helm (the default), Orb, Ship's wheel, Book, Star, Doctor bird, Initials. The **6 built-in characters** are ready-made looks for Helm: Scholar, DJ, Prefect, Reader, Patriot, Dreamer. No photo uploads.
- Body colour: the 8 swatches (Emerald, Champagne, Ocean, Plum, Coral, Slate, Gold, Teal) and **Match app**. Accessory: graduation cap, headphones, tie, glasses, Jamaican flag pin, none. Eyes: pills, round, sleepy. Energy: calm, normal, playful. **Calm mode**.
- Nickname: up to 16 letters, checked for bad words on the phone and again on the server (numbers for letters do not get round it). "Helm AI" always shows under it.
- Personality: Friendly, Straight to the point, Encouraging coach. Answer length: Short, Detailed. The device's own voices and speed, with **Hear it**.
- **Save** keeps it on the server (`helm_looks`, own row only), so it is the same on every device. **Reset to default**.
- **Admin lock for students** (Admin > Helm AI > "Helm AI for students: fixed options"): the school admin ticks which options students may not change. Calm mode, voice and speed always stay with the student, for comfort and access.

### Immersive mode (living-character Part 4 and Stage 4 Part C, one mode)

- Tap Helm: the sheet grows from the button to the full screen; Helm **jumps** from the top bar to the stage in an arc, squashes and lands at 160 pt. Tap Helm or swipe down to go back: it hops back into the top bar.
- A calm moving background in the person's Helm colour and champagne (slow, transform only; still with Reduce Motion).
- Suggestion chips for the role, as before.
- **Voice mode**: the phone's own speech recognition and voice (no paid service), with captions for what was heard and what Helm says; Helm listens, thinks and speaks with matching moves. End voice mode at any time.
- **Rich cards** in answers: attendance and grade rings (the one solid band colour), the timetable, fees (J$), the confirm card and receipts, the child's own school on the map, the week, the checklist and the drafts pack.

### The agent (Stage 4 Part D)

Everything is **confirm first**: nothing is saved, sent or set before the person confirms.

- **Several steps in one card**: "Kemar is sick today, tell his teacher and remind me to pick up his homework at 3" gives ONE checklist card with each step ticked. Untick a step or edit its fields; **Confirm all (n)** runs only the ticked steps, in order, each as the person through the app's own function, with a receipt per step ("Left out. Nothing was done for this step." for an unticked one). Cancel runs nothing. Between 2 and 5 steps (`helm_plan_propose`, `helm_plan_take`, `helm_plan_cancel`).
- **Reading a notice or booklist**: a text file (.txt) is read once, turned into a checklist, the dates and a short summary, and **not kept** (it is never written to the question log). Any instruction hidden in the text is treated as words, not as an instruction. Photos and PDFs need the AI service: until the key is set, Helm AI says so honestly and offers the **sample notice**, labelled "Sample text (DEMO), not read from a photo". Students cannot add photos at all (faces).
- **The calendar file**: dates found become a confirm card ("Make calendar file"); after Confirm the receipt has **Add to phone calendar (.ics)**, made on the phone. Nothing is added before that.
- **Watches**: "Let me know if Kemar is marked absent" or "Tell me when Maths marks are posted". A confirm card first, then the database itself sends the alert when it happens (a trigger on the register and on released marks), only to that person, for their own child. See and delete them in **Settings > Helm AI > Watches**. Up to **10** per person.
- **Plan my week** (parent and student): one card with the five school days, homework due and reminders.
- **Prepare tomorrow** (teacher): a drafts pack from the teacher's own day: register list for the form class, lessons, a quiz outline to fill in and parent notes to check. Drafts only; nothing is saved or sent.
- **Prepare the weekly report** (admin): the existing principal's report, now with this week's notices. A draft to check.
- **Remember me** is the Stage 3 memory, unchanged. The hard limits from Stage 3 (no grades or attendance changed, no messages sent without a confirm, nothing about anyone else's child) are unchanged.

## Decisions (433 to 451 in OWNER-DECISIONS.md)

- One Customise screen and one immersive mode for both prompts, as asked.
- "Match app" is the owner's character emerald (#168A5F Day, #30D158 Night); the 8 swatches are accent colours, none of them a grade colour's meaning.
- The glossy highlight uses two see-through solid shapes instead of a gradient (the app's no-gradient rule for SVG).
- On phones 360 px wide or less Helm is drawn at 40 pt inside a 44 pt button, so the tap target never shrinks.
- The float is small (about 4 units of 120) so Helm never leaves its button.
- The 6 built-in characters are ready-made looks for Helm (Scholar, DJ, Prefect, Reader, Patriot, Dreamer), so every character still moves and reacts.
- Initials style uses the nickname, or the school's name when there is no nickname.
- "Battery saver" means the browser reports the battery at 20% or less and not charging; where the browser does not say, the loop runs.
- The needs-you dot is champagne gold, not red, so it is never read as a grade colour.
- The nickname filter is strict on purpose and may refuse an innocent word that contains a bad one (for example "peacock"). The same list is used on the phone, on the server and in the preview.
- Calm mode, voice and speed can never be fixed by the admin (comfort and access).
- "At 3" with no am or pm means 3 pm for a school reminder (1 to 6 are read as afternoon).
- The calendar file is made on the phone after Confirm; nothing calendar-related is written on the server.
- Personality changes the built-in (demo) answers: Encouraging coach adds one encouraging line, Straight to the point drops the follow-up offer. Answer length only changes answers from the AI provider (the built-in ones are already short).
- Students cannot add photos to Helm AI at all (not only faces), because face detection needs a service the app does not have yet.
- Photos and PDFs are not read without the AI service; the labelled sample notice shows how it works. Nothing is shown as working before it works.
- Watches fire from the database (triggers), so an alert is sent even when the app is closed. Absent watches fire once per day of register; marks watches once per release.
- The preview runs the app's own engine (generated file, checked by a unit test), so the two cannot drift.
- The preview's button keeps its id (`#v37-fab`) and the app's keeps `data-helm-button` and the `.sh-helm-pill` class, so earlier alignment and placement tests still measure it.

## Test results

Run on Friday 1 January 2027 on the local database, with the demo loaded (except where a script resets it). All without an API key.

| Check | Result |
|---|---|
| `npm run build` (strict TypeScript) | passes |
| `npx vitest run` | 64 files, 441 tests passed |
| `checks:strings --strict`, `checks:tokens` | 0 and 0 |
| `./scripts/test-db.sh` (full reset) | pgTAP 2863 passed, 0 failed (new file 54: 76 passed); schema checks 26 passed, 0 failed; demo loaded again |
| `./scripts/test-api.sh` (demo loaded) | every script 0 failed; new `api-s4-helm`: 27 passed (helm 36, s3 helm 29, the rest as before) |
| Edge Function tests and Helm AI evals (`./scripts/test-functions.sh`) | 200 passed, 0 failed |
| Playwright, phone: new `s4-helm-character` (8, app) and `s4-helm-character-preview` (9, preview), with helm, helm-preview, s3-helm-ai, s3-helm-ai-preview, alignment, alignment-preview, back-swipe, back-swipe-preview, v24-motion, design, design-pass | 106 passed, 0 failed |
| Playwright `audit-all`, phone day | 10 passed (console errors, sideways scroll, tap targets, input text, contrast AA, open time under 1.5 s all clean). The admin /bus open time, a known borderline near 1.5 s, passed on this run. The first run found one real fault from this stage (the "App" label on the Match app swatch was 4.34:1); it now sits on its own ink-on-ivory chip, and the rerun passed |
| Pictures and recordings (`S4_SHOTS=1 s4-helm-shots`) | 15 passed |

## Tests changed, and why

| Test | Change | Why |
|---|---|---|
| `app/e2e/s3-helm-ai.spec.ts` (part 1) | The button's accessible name "Ask Helm AI" is now "Helm AI assistant" | The owner's living-character prompt replaced the pill with Helm and gave this VoiceOver label (a replaced design) |
| `app/e2e/s3-helm-ai-preview.spec.ts` (part 1) | The same, in the preview | The same |
| `supabase/functions/tests/helm-s4.test.ts` (new in this stage) | The plan's reminder "at 3" is now today at 3:00 pm, not tomorrow, and the note's reason is "Kemar is sick." | The code was improved while reviewing the pictures: a time with no day means today if it is still ahead (a new test checks "after 3 pm means tomorrow"), and the reason is only the first clause |
| `scripts/api-s4-helm-test.mjs` (new in this stage) | Clears the demo people's per-minute counters before it starts | In the full `test-api.sh` the earlier scripts ask many questions as the same demo people within a minute, so this script hit the rate limit. The limits themselves stay checked by pgTAP and the earlier API scripts |
| `app/e2e/s4-helm-character.spec.ts` (new) | Voice mode now also checks the spoken answer is the real answer, not "Something went wrong" | A picture showed a double question in voice mode; the code was fixed (one listener at a time, no new question while one is on its way) and the test made stricter |

New tests: `app/src/helm/character/engine.test.ts`, `look.test.ts`, `HelmCharacter.test.tsx`, `previewEngine.test.ts`; `app/e2e/s4-helm-character.spec.ts` (app), `s4-helm-character-preview.spec.ts` (preview), `s4-helm-shots.spec.ts` (pictures, only with `S4_SHOTS=1`), `s4-helpers.ts`; `supabase/tests/database/54_s4_helm_character.test.sql`; `supabase/functions/tests/helm-s4.test.ts` and the Stage 4 cases in `helm-evals.test.ts`; `scripts/api-s4-helm-test.mjs` (in `test-api.sh`).

No test was skipped, weakened or deleted.

## Open questions for the owner

1. Are the 6 built-in characters (Scholar, DJ, Prefect, Reader, Patriot, Dreamer) the right ones, or would you like different names or looks?
2. Should students be allowed to add photos once a face-blurring service is chosen? (Today: never.)
3. Is 10 watches per person right? And should a watch end by itself, for example at the end of term?
4. Should Prepare tomorrow include the teacher's lessons from a real timetable once schools load one? (Demo: from the demo timetable; the quiz outline has "[add]" places for the teacher to fill.)
5. The nickname word list: should the school admin be able to add words?

## What the owner must do themselves

- Nothing is needed for demo mode.
- For reading photos and PDFs and for free-form answers: the AI provider key, as in `docs/HELM-SETUP.md` (sections 3 and 4c). Never paste a key into a chat, an email or the code.
- Only after the attorney's written approval: record it (`docs/HELM-SETUP.md` section 5). Until then Helm AI stays off for real schools.

## Pictures and recordings

In `docs/design/stage4-helm-character/` (device scale 2; iPhone 390 x 844 and desktop 1440 x 900):

Best six pictures:

- `app-topbar-phone.png`: Helm in the top bar between the pills (44 pt button, nothing covered).
- `app-immersive-phone.png`: the jump into immersive mode, Helm large at the top, ambient light, composer at the bottom.
- `app-customise-phone.png`: the one Customise screen with the live preview.
- `app-checklist-card-phone.png`: one request, two jobs, one checklist card with Confirm all.
- `app-watch-notification-phone.png`: a watch firing ("Kemar was marked absent on Tuesday 2 March 2027.").
- `reaction-celebrate-phone.png`: the flip with confetti for good news.

Best three recordings (webm):

- `rec-jump-immersive-phone.webm`: tap Helm, the jump into immersive mode, swipe down to go back.
- `rec-idle-parent-home-30s-phone.webm`: 30 seconds idle on Parent Home (breathing, blinks, glances, at most one trick).
- `rec-reactions-phone.webm`: each reaction in turn.

Everything else in the folder: each reaction and trick (`reaction-*.png`, `trick-*.png`), voice mode (`app-voice-listening-*.png`, `app-voice-captions-*.png`, `rec-voice-mode-*.webm`), the watch confirm and receipt, Settings > Helm AI > Watches, the "needs you" dot, the top bar by day and night on an inner tab, the preview's immersive mode, Customise and quick actions, and the checklist and watch recordings. Each picture has a desktop twin where it makes sense.
