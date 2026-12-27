# Checkpoint 5: the Progress screen, weak topics and the grading colours everywhere (Sunday 27 December 2026)

The owner said "next" after Checkpoint 4. Only Checkpoint 5 of the final locked design prompt (`SPEC.md`) was done: Screen 3, Progress (`design/reference/screen-3-progress.png`), the subject detail with weak topics, and the grading system on the teacher's mark entry, report cards, weak-area lists and attendance. The addendum's Progress parts (type scale, 8 pt grid, frosted glass sheet, ring draw and count-up, 40 ms stagger, press scale, Reduce Motion, Night) were done with it. Checkpoint 6 (bug fixes) and the rest wait for the owner.

Every change is in both the real app and the preview, unless it says otherwise. All numbers on the screen come from the school's own released marks and registers (demo data in the demo); nothing is made up.

## What a parent sees on the Progress tab

- **Header:** "Term 1 · Kemar Demofamily" on the left, the child's school on the right. No top bar on a phone; a calm warm backdrop fills the screen behind everything (obsidian at night).
- **The Term Momentum Ring:** a sculpted disc with a recessed groove and a warm halo. The arc is ONE solid colour, the band of the term average shown inside it: green Good, orange Watch, red Support. Never a gradient. Inside: the big term average ("76%", tabular figures), "Term average · 6 subjects" and the word ("Good").
- **The legend pill:** "● Good · 75%+", "● Watch · 55–74%", "● Support · under 55%", built from the school's own cut-offs. If the admin changes the cut-offs, the legend, ring and bars change with them.
- **The line under it:** "Up 9% this term · 90% attendance". Each part shows only when it can be worked out from the data (decisions 201, 202).
- **Subjects:** no boxes; one rounded bar per subject, bar and percentage in one solid colour, with the word under the number. Every subject, on scroll.
- **Teacher Spotlight:** a cream card with the teacher's initials in a round avatar with a gold ring and a small gold quote badge, the newest teacher comment on a released Good mark, and "Devon Sampleton, English Language" (decision 204). No such comment: no card.
- **Only released marks.** Unreleased work never shows (the database leaves it out; tested).
- **Two or more children:** the glass child pill switches child. Each child uses their own school's cut-offs (decision 207).
- **Motion:** the first time, the ring draws with the spring while the number counts up, then the subject rows arrive 40 ms apart. A row shrinks a little when pressed (0.975, Apple's spring curve) with a light haptic on phones. Reduce Motion: no draw, no count-up, no stagger.

Students see the same screen from More, then Marks (their dock is unchanged; decision 208). Primary schools keep their own Progress page.

## The subject sheet

Tapping a subject opens a frosted glass sheet over Progress (the app's one Liquid Glass rule; decision 211):

- the subject average, big, in its colour with the word, and how many pieces of work;
- **Topics to work on:** topics in the Watch or Support band, orange or red, each with its percentage, bar and the word;
- **All topics:** the Good ones;
- **Coursework and grades:** every released piece of work with its kind, topic, release date ("Released Sunday 20 December 2026"), score ("26/50"), percentage and letter ("52% · D"), the word, and the teacher's comment.
- Drag the grabber between two heights; drag it well down, tap Back or press Escape to close it.

## The grading colours elsewhere

- **Teacher's mark entry:** each typed mark shows its percentage in the band colour with the word as you type; the class average shows its word too.
- **Register:** the chosen choice is outlined in green (Present), orange (Late) or red (Absent), with a dot and the word. It used to show Present in the brand green fill.
- **Report card:** each subject's mark shows its colour and word.
- **Early warning list (the "needs support" list):** the attendance figure takes its colour and word from the attendance cut-offs (decision 210).
- **Family attendance:** the Absent and Late counts take the registration colours (red, orange); the rate already used the attendance cut-offs (Checkpoint 2).
- **Admin Home:** the Absent and Late tiles take the registration colours.
- New coursework can be given a topic (optional) when the teacher creates it.
- New coursework now defaults to the term today is in, else the latest term that has started (it used to pick the last term in the list, which could be a future term; decision 203).

Already done in Checkpoint 2 and unchanged: attendance rings and rates, the parent's Home registration pill, the primary Overview, the warning list on Admin Home.

## Database

New migration `supabase/migrations/20261227000400_ck5_progress.sql` (old ones untouched):

- `assessments.topic`: optional topic, 1 to 80 characters.
- `set_assessment_topic(assessment, topic)`: the subject's teacher or an admin only.
- `family_progress(student)`: for the child's guardians or the student only. Returns the school, the term, the school's cut-offs, the term average, the trend, every subject with its released work and topics (weakest first), this term's attendance and the spotlight comment. Only released marks; each call is logged (`list_open`).
- Tests: `supabase/tests/database/30_ck5_progress.test.sql`, 53 checks (who may call it, unreleased marks hidden, the numbers, the trend, topics, the spotlight rules, cut-off changes, other terms left out, the audit log).
- Demo (`supabase/seed/demo.sql`): three demo pieces of work per subject with topics for classes 7A and 9A, "(DEMO)" in every title, released 35 to 75 days ago, and three short demo teacher comments (decision 206). The early warning list is unchanged by them.

## The preview

New layer V29: `scripts/demo-parts/v29.js`, `scripts/demo-parts/v29.css`, `scripts/demo-v29-patches.py`, wired into `scripts/build-polished-demo.py` after V28. The parent's Progress tab and the student's More, then Marks show the same Progress screen and subject sheet with the preview's demo marks (the topic names are made up for the preview). The gradebook, report card and attendance page show the number and word beside the colour. The "Demo data – not real" pill stays.

## Tests

Run on the build machine:

- Type check: passed. Unit tests (vitest): 223 passed (new `src/lib/progress.test.ts`, 9).
- `checks:tokens`, `checks:strings`, `checks:syntax`: 0 problems.
- Database (pgTAP, all files): 1711 passed, 0 failed.
- Browser tests, phone project (whole suite): 174 passed, 126 skipped (picture and audit specs that only run when asked); the 14 that failed on the first run were fixed or explained below and then passed on a re-run (41 passed).
- New `e2e/ck5-progress.spec.ts` (7): ring colour is the band of the number shown, no gradient on the ring or bars, the legend from the cut-offs, the line, words next to colours, the subject sheet with weak topics, Back, an admin cut-off change recolours, Reduce Motion, the student's view, unreleased marks hidden, the teacher's mark entry and register colours.
- New `e2e/ck5-shots.spec.ts` (pictures, only with `CK5_SHOTS=1`).
- Preview sweep at 390 px, Day and Night, every tab of the parent, student, teacher and admin, every subject sheet: no console errors, no sideways scroll; Reduce Motion: nothing moving, the final number at once.

The 10 Checkpoint 4 map tests failed on the first local run only because the run had no path to the Supabase tool (`SUPABASE_BIN`, which CI sets); with it they passed. Nothing in them changed.

### Tests changed, and why

- `e2e/journeys.spec.ts`, "parent reads marks with keyboard only": it checked the old Marks page (title "Marks", child tabs). The owner's Checkpoint 5 design replaced that page with Progress. The test now checks the Progress title ("Term N · Name") and switches child with the keyboard on the glass child pill (Arrow Down), then checks the title changes. Keyboard-only use is still tested.
- `src/screens/grades/Marks.tsx` lost its screen (the Progress screen replaced it); its two helpers that unit tests use (`bySubject`, `gradeText`) are kept unchanged, so no unit test changed.

No test was skipped, weakened or deleted.

## Pictures (390 × 844 at 2×, Day and Night)

`docs/design/ck5/`: `app-` and `preview-` pictures of Progress, the subject sheet with weak topics, the gradebook (mark entry), the report card and attendance health; `app-progress-full-*` (the whole scroll); `compare-progress-vs-reference-day.png` and `-night.png` (reference | preview | real app).

## Gaps and things for the owner

- **"Positive" comments:** the app does not record whether a comment is positive, so the Spotlight uses the newest comment on a Good mark (decision 204). If you want teachers to mark a comment for the Spotlight, that is a small later change.
- **Topics need teachers to type them.** Existing coursework has no topic and shows as "Other work" until a teacher sets one.
- **Trend before mid-term:** early in a term "Up N%" is left out until both halves of the term have released work (decision 201).
- **The reference picture's ring number is bigger than 44 px;** 44 px keeps the addendum's 4-size type scale (decision 212).
- **Preview trend** compares with the first test of the term (the preview has no first-half marks).
- The phone-app haptic is a no-op on the web, as before.
