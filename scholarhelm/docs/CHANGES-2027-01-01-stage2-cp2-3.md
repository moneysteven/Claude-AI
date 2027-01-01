# Stage 2, Checkpoints 2 and 3: readability and store-launch features (Friday 1 January 2027)

This note covers the owner's all-in-one prompt, Stage 2:
- Checkpoint 2 is readability and the section system.
- Checkpoint 3 is the store-launch features.

Both are done in the real app (`scholarhelm/app`) and in the preview. The preview is layer V50: `scripts/demo-v50-patches.py` with `scripts/demo-parts/v50.js` and `v50.css`. It is registered after V49 in `scripts/build-polished-demo.py`.

Some earlier owner decisions win over the prompt:
- Screen titles stay 22 px (decisions 340 and 343).
- Web push stays off for launch.
- No real photos of children.
- No invented school lists or syllabus facts.

## Audit first (what was already there)

Each item was checked in the app, the database and the preview before anything was built. Only the Partial and Missing parts were built. No working feature was removed.

| Item | Before | What was built | Where |
|---|---|---|---|
| CP2.1 Type scale (section headers 11.5 px, card titles 15 px, metadata 13 px, 65 characters, subtitle 13.5 px) | Partial (headers were 13 px, subtitle 15 px) | New tokens and classes. Titles stay 22 px. | App `src/styles.css` (Stage 2 block), `src/design/sections.tsx`, `surfaces.tsx`, `bold.tsx`. Preview `v50.css` |
| CP2.2 Grouped cards, 0.5 px hairlines, 34 x 34 icon badges | Partial (cards yes; hairlines 1 px; icons bare) | `Group`, `IconBadge`, 0.5 px hairlines. ListRow and Toggle carry badges. | App `sections.tsx`, `surfaces.tsx`, `controls.tsx`, Classes, Settings. Preview `v50.css` |
| CP2.3 Progress: SUBJECTS card and two stat pills | Missing (one summary line) | "Attendance: N%" and "Term trend: +N%" pills. A SUBJECTS card with "Tap for SBA & tests". | App `progress/Progress.tsx`, `lib/progress.ts` (`statPills`). Preview `v29Progress` wrapper |
| CP2.3 Parent Home: Today at a glance, Teacher spotlight, Needs your attention | Partial (spotlight card yes; one "N things to do" line) | Two glance tiles, a framed spotlight with a champagne quote badge, and the first three things with "See all N". | App `home/FamilyHome.tsx`. Preview `v27Home` and `v27NoteCard` wrappers |
| CP2.3 Teacher Messages preview cards | Partial (subject-first rows) | Line 1 has the name, a student badge and the time. Then a two-line preview. | App `messages/Messages.tsx`. Preview `v22ConvRows` |
| CP2.3 Settings, People, CSV Import: one sentence and "How this works" | Missing | A `HowItWorks` accordion with a one-sentence summary. | App `account/Settings.tsx`, `people/People.tsx`, `people/Import.tsx`. Preview Settings and `v21PeopleHtml` |
| CP2.4 iOS controls (switches, segmented pills, soft fields, emerald focus ring, 44 px) | Partial (switches yes) | A `Segmented` control (real radio buttons), soft-filled fields, an emerald focus ring, custom checkboxes, and a 44 px minimum on section actions. | App `sections.tsx`, `styles.css`. Preview `v50.css` |
| CP3.1 Alert choices and quiet hours | Partial (preview had one fixed quiet-hours switch; app had none) | Attendance, Grades and Homework switches. Urgent is always on. Quiet hours have a From and To time. The bell counts only what the person wants; in quiet hours only urgent alerts count. No push service is used. | DB `notification_prefs`, `alert_category`, `in_quiet_hours`, `my_alert_count`. App `account/Notifications.tsx`, `lib/alertPrefs.ts`, bell in `shell/AppShell.tsx`, a row in Settings. Preview Settings |
| CP3.2 Conference slot picker | Partial (a list of Book buttons in the app; a grid in the preview) | Day pills, then each day as a grouped card of 44 px time pills. One tap books, using the existing booking functions. | App `life/Meetings.tsx`. Preview `v50.css` restyles the slot grid |
| CP3.3 Uniform and booklist per grade | Missing (only a fee called "Booklist and uniform") | The admin keeps a list per grade. Families tick what they have; only the family sees its ticks. Demo items are marked "[Owner to fill in: ...]". | DB `supply_items`, `supply_ticks`. App `life/Supplies.tsx` (`/supplies`). Preview tool `v50supplies` |
| CP3.4 Student digital ID card | Missing | Crest, name, grade, class, student number and the permanent parent-code QR (SH-XXXX-XXXX-XX). Initials, no photo. Student only. | App `life/IdCard.tsx` (`/id-card`). Preview tool `v50id` |
| CP3.4 PEP / CSEC / CAPE revision checklist | Missing | The exam follows the grade. Ticks are kept per student. The topics are samples marked "[Owner to fill in: ...]". | DB `revision_checks`. App `life/Revision.tsx`, `lib/revision.ts`. Preview tool `v50rev` |
| CP3.5 Scheduled announcements | Partial (the database had `publish_at`, but `post_notice` always used now) | Post now or Schedule (up to 60 days ahead, Jamaica time). A "Scheduled" card for the author and the office. | DB `post_notice` (two new optional inputs). App `learning/Notices.tsx`. Preview tool `v50notices` |
| CP3.5 Read receipts on urgent notices | Partial (the author saw "Opened by N"; the preview had staff notices and broadcast counts) | An Urgent switch and pill. "Read by N of M" for school-wide notices seen by the office; "Read by N" for class notices. Counts only, never names. | DB `notices.urgent`, `notice_receipts`. App Notices. Preview class notices |
| CP3.5 Report comment bank | Missing (the preview had generated comments only) | Shared by the staff of one school, in four kinds. Tap one to add it to the report comment; `{name}` becomes the first name. Add your own, and delete your own. | DB `comment_bank`. App `life/CommentBank.tsx` in Report. Preview Report comments |

## The database

There is one migration, `supabase/migrations/20270101000400_s2_cp3_store_launch.sql`. It was applied to the local database without a reset.

- **Row rules (RLS):** every new table has them, and every foreign key has an index.
  - Alert choices are only ever your own.
  - Ticks and revision are only for the child's own family.
  - Lists are readable by people at the school; only the school admin changes them.
  - The comment bank is for the school's staff only. The author or the office deletes.
- **Functions:** the new ones run as the signed-in person (security invoker).
- **`post_notice`:** this was already a checked server function. It keeps its checks and gains two optional inputs at the end: `p_publish_at` and `p_urgent`. Older calls work unchanged.
- **Demo data:** `supabase/seed/demo.sql` has a sample list for Grades 7 to 11, seven bank comments, one scheduled notice and one urgent notice with two reads.
- **Removing the demo:** `remove-demo.sql` also clears alert choices.
- **pgTAP test:** `44_s2_cp3_store_launch.test.sql` proves the isolation between families and between schools, and that signed-out visitors are refused. It passed 74 of 74.

## Tests changed, and why

Only tests that checked text or layout the owner replaced were changed. Each still checks the same thing:

- `e2e/design-pass.spec.ts` and `e2e/design-pass-preview.spec.ts`: the type scale now also allows 11.5 px (section headers) and 13.5 px (subtitles). The owner's Checkpoint 2 added both.
- `e2e/ck5-progress.spec.ts`: the one line "Down 3% this term · 100% attendance" became two stat pills. The test now checks "Attendance: N%" and "Term trend: ...".
- `e2e/roles.spec.ts`: Home now lists the first three things under NEEDS YOUR ATTENTION. The consent check now looks inside the "Things to do" dialog, so it does not find the same words twice.
- `e2e/step4c.spec.ts`: the long import helper moved into "How this works". The test opens the accordion first.

## New tests

- `src/lib/alertPrefs.test.ts` and `src/lib/revision.test.ts`: unit tests.
- `e2e/s2-cp2.spec.ts`: Checkpoint 2 in the app.
- `e2e/s2-cp3.spec.ts`: Checkpoint 3 in the app.
- `e2e/s2-cp2-3-preview.spec.ts`: both checkpoints in the preview.
- `e2e/stage2-cp2-shots.spec.ts`: takes the pictures.

## Pictures

Pictures are in `docs/design/stage2-cp2-3/`:
- `before-*` and `after-*` of Parent Home, Child Progress, Teacher Classes and Settings:
  - iPhone 390 x 844 at 2x, and desktop 1440 x 900;
  - Day and Night;
  - app and preview.
- `after-*-cp3-*` for each new Checkpoint 3 screen.

## Decisions 390 to 397

- **390.** Screen titles stay 22 px (decisions 340 and 343). The other steps of the Checkpoint 2 type scale are used as the prompt gives them.
- **391.** The card corner stays 24 px (decision 339, one card corner). The prompt's 22 px is not used; see the open questions.
- **392.** Urgent alerts cannot be turned off. Quiet hours hold back every other alert, and the bell counts only urgent alerts during them. The choices are kept on the server, and in the preview on the phone only. No push service is signed up for.
- **393.** Alerts a person turns off are kept, not deleted. "Show N muted" brings them back in the list.
- **394.** The ID card is for the student only. Only the student can read their own parent code. It shows initials, never a photo.
- **395.** The Uniform and booklist list and the revision topics are samples. A real school's list and the official syllabus are "[Owner to fill in: ...]".
- **396.** Read receipts are counts, never names. A class notice shows "Read by N", because the row rules do not show a teacher every family account. A school-wide notice shows "Read by N of M" to the office.
- **397.** On Home, the term average is asked for at most once every five minutes per child. The server counts each request against a per-minute limit.

## Test results (1 January 2027)

- **Checks:** tsc is clean. Vitest passed 420 of 420. The strings and tokens checks found 0 problems. The vite build works.
- **pgTAP:** 44 passed 74 of 74, 09 passed 31 and 35 passed 68. The full `test-db.sh` was not run, because it removes the demo from the shared database, which other work was using.
- **New specs:** all pass. That is s2-cp2 (6), s2-cp3 (5) and s2-cp2-3-preview (5).
- **Preview specs:** all 135 preview specs pass (12 of them skip).
- **Existing app specs:** all pass when run on their own. When many ran together against the shared database, some failed for a while because of "Too many requests" or a session ending; each of those passed when run again alone.
- **Not fixed here:** `design.spec` blur (`styles.css:2107`, `livemap.css`) and `n1-requests` (parent) also fail on the starting branch. These are being fixed elsewhere.

## Open questions for the owner

- **Card corner:** 22 px (as in the prompt) or 24 px (decision 339)? It is 24 px for now.
- **ID card QR:** the card shows the permanent parent code as its QR, which is the same code that links a parent. The linking flow still asks for the child's date of birth. Should the ID card show a different school-only QR instead?
- **Real lists:** the real uniform and booklist for each school, and the official PEP, CSEC and CAPE topics ([Owner to fill in]).
- **Parent view of the ID card:** should a parent also see a card without the QR?

## Fixes on merging (Friday 1 January 2027)

The full database test run at the merge found that the new store-launch tables let the browser write them directly under row rules. The app's standing rule (pgTAP 20, "the browser cannot write any table directly" and "every table writes to the audit log") says every write goes through a checked function and is logged. Fixed in `supabase/migrations/20270101000500_s2_cp3_writes_through_functions.sql`:

- The browser keeps read access to `notification_prefs`, `supply_items`, `supply_ticks`, `revision_checks` and `comment_bank` (the row rules are unchanged) and loses every write grant.
- Seven write functions make the same check the row rule made, each with a rate limit: `set_notification_prefs`, `add_supply_item`, `remove_supply_item`, `set_supply_tick`, `set_revision_check`, `add_bank_comment`, `remove_bank_comment`. A comment or tick is always in the signed-in person's own name.
- Alert choices, ticks and revision ticks now write to the audit log too.
- The Alert choices, Uniform and booklist, Revision and Comment bank screens call these functions.
- `notice_receipts` joins `notice_read_count` on pgTAP 20's list of functions that may read without a log entry: it returns counts of readers, never a name.
- pgTAP 44 now checks the functions (every allow and refuse case kept), that direct writes are refused, and that the writes are logged: 85 passed. Full pgTAP: 2443 passed, 0 failed.
- Parent Home's "Today at a glance" asked for each child's term average separately (one request per child). `family_glance` (migration `20270101000600_s2_family_glance_batch.sql`) returns every child's term average and colour cut-offs in one request, built from `family_progress` so the numbers and checks are identical; pgTAP 44 checks it returns only the caller's own children.
- When a Home screen cannot load (for example "Too many requests"), it still has its page title ("Home", for screen readers and focus), so the Back button and the title checks keep working. `Loadable` takes an optional `heading` for screens whose title comes from their data.
- Local checks after these fixes: pgTAP 2446 passed; back-swipe, s2-cp2 and n1-requests passed twice in a row (32 passed).
- The GitHub screen check found three things in the new screens, now fixed: the segmented pills (Uniform / Books / Stationery, Post now / Schedule, comment kinds) were 40 px tall, and keyboard focus went to a hidden radio. Each option is now a visible 44 px button with the radio role; Tab reaches every option and the arrow keys move between them. The revision checklist rows are full-width 44 px rows, so the whole row is the place to tap.
