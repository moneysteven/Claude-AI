# The life pass: room to breathe, a little more life, and your school's own name (28 December 2026)

Your words (recorded in `SPEC.md`): the Homework screen "looks a bit clustered and flat", the app "needs a little more life ... It's bald", and "I don't want the D in a shield. I rather you put maybe like a mini school icon there, and make sure that ... whatever school that they have selected, that's the school that shows. So even if it's primary school, it shouldn't show high school."

Nothing else changed: no feature, no wording, no order of things on a screen, no navigation. Done in the real app and in the preview file (layer v36). Decisions 297 to 302 in `OWNER-DECISIONS.md`. Pictures in `design/life-dec28/` (each picture has a `before-` and an `after-` copy).

## The school mark at the top

- The shield with a letter in it is gone. In its place is a **small school building** (a roof, four columns and a step) on a **rounded emerald tile**, like a tiny iPhone app icon. It is drawn inside the app, so nothing is downloaded and it is sharp at every size.
- The name beside it is **always the person's own school**, read from their account. A parent, teacher or admin at Demo Primary School sees "Demo Primary School"; someone at Demo High School sees "Demo High School". Nothing in the app writes a school name in by hand.
- The same building is used in the parent's school pill on Home, and the same name source is used in the top bar, Settings (More), School Settings and the primary Overview.
- In the preview, the building and the name of the school picked on "Find your school" now show in the top bar on every main screen (before, only the shield with the school's letters showed there). A primary pick shows the primary school's name, never "High".

Pictures: `after-app-header-primary.png`, `after-app-header-high.png`, `after-preview-header-primary.png`, `after-preview-header-high.png` (and the `before-` copies).

## Homework: room to breathe

- Each piece of homework is now **its own card**, with 16 points of space between cards instead of thin lines in one crowded box.
- Each card has a **small subject tile** with the subject's icon in a quiet colour (Maths ochre, languages clay, sciences green, social studies sand, the rest sea teal), then the **title**, then the **subject**, then the **due date**.
- **Due today or tomorrow** shows in solid Apple orange with a dot and a solid orange bar down the card's left edge; **late** in solid red; **done** in solid green. No gradients on any bar.
- **Mark done** and **Add your work** sit side by side under a hairline at the bottom of the card. Same buttons, same words.
- Cards rise in gently one after another the first time the screen opens; with Reduce Motion they simply appear.

Pictures: `before-app-homework-day.png` and `after-app-homework-day.png`, the Night copies, and the preview's `homework-day` and `homework-night`.

## A little more life everywhere

- **Soft light behind every screen**: a very faint emerald glow at the top right and a warm gold glow at the bottom left, on the ivory canvas (Day) or the obsidian canvas (Night). Very low contrast, so writing reads exactly as before.
- **A sky band on Home** for students, teachers and admins that follows the time in Jamaica: warm morning sun, a crisp midday sky, soft afternoon amber, dusk in the evening (deep night colours in Dark Mode). The parent's Home keeps its own sunlight.
- **The top bar is clear** at the top of a screen, so the light runs up behind the school name, and frosts as soon as the page scrolls (as on an iPhone).
- **More air in lists** (Notices, Notes, Settings): a little more space around each row and between groups, rows rise in gently, and each notice has a small megaphone tile that is emerald while the notice is new.

Pictures: `home-day`, `home-night`, `teacher-home-day`, `notices-day`, `settings-day`, `primary-parent-notes-day` (app) and the preview's `home`, `notices`, `settings` and `primary-teacher-home-day`.

## Kept as it was

- Colour tokens, the brand emerald, the SF Pro system fonts, and AA contrast (checked by the screen audit).
- High contrast mode turns the glows and sky off and keeps solid cards with black edges. Reduce Transparency (on the phone) turns the glows off. Reduce Motion turns every entrance off.
- Everything is CSS and small drawings: no pictures, no extra downloads, nothing that moves the layout.

## Tests

- New: `app/e2e/life-dec28.spec.ts` (a primary parent sees Demo Primary School and the building, with no crest, shield or letter; a high school student sees Demo High School; homework cards, their subject tiles, the 16-point gap and solid due colours) and `app/e2e/life-dec28-preview.spec.ts` (the same in the preview, Day and Night, no page errors). Unit tests: `app/src/lib/life.test.ts` (due colour, subject colour, time of day) and `app/src/lib/schoolName.test.ts` (the school name source).
- Changed, because you replaced the thing it checked: `e2e/design.spec.ts` "crest shown in top bar" checked for the shield crest named "Crest of Demo High School". It now checks the school building badge named "School: Demo High School".
- The store screenshots in `store/` and their overviews in `design/ck8/` were taken again so they show the new look.
