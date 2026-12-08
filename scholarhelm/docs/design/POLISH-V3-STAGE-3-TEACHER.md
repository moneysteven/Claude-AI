# Polish prompt v3, Stage 3: teacher screens (including dean and guidance)

8 December 2026. One line BEFORE and one line AFTER for each teacher screen. The screenshots are side by side in `POLISH-V3-STAGE-3-TEACHER-compare.html`.

Dean and guidance are not separate logins. They are teachers with an extra permission (behaviour lead or counsellor), which adds Welfare work. Their screens are the teacher screens, so the fixes below cover them too.

## Screen by screen

**Today (home)**

- BEFORE: A large title ("Good afternoon, Marcia") that wrapped onto two lines, with the date and no weekday. Then the form class card, the lessons, and "Waiting for you" with grey count badges (0, 0) at the bottom, below the bottom bar.
- AFTER:
  - The same compact greeting card as parent and student home: "Tuesday 8 December 2026", "Good afternoon, Marcia" and "1 thing needs your attention".
  - The form class card with "Take the register" stays first. Taking the register is the main job of the morning.
  - Then a "Today" list with status dots: absence notes to review (orange when there are some, green when none) and unread messages (blue when there are some).
  - Then "Your lessons today".

**Take the register**

- BEFORE: On a phone the pupil names were squeezed into a narrow column ("Kemar Demofa…", "Sasha-Kay" over three lines). Three separate outlined buttons per pupil.
- AFTER:
  - The full name sits on its own line, with Present, Absent and Late in one grey segmented control below it, like the demo. Each button is at least 44 px tall.
  - On a wider screen the name and the control share one line again.
  - The save bar keeps the large rounded corners of the other cards.

**Register list, Classes, Enter marks, Notices, Messages, Fees**

- BEFORE: Field labels were bold body text; drop-down lists had faint borders and a different height to the text boxes.
- AFTER:
  - Every label uses the same small grey label style as the sign-in and parent screens.
  - Every drop-down list and text box is 52 px tall with the same darker border (3.26 : 1 contrast) and the same blue focus ring.
  - Date boxes repeat the date in words underneath ("Tuesday 8 December 2026"), because the phone's own date box shows the month first.

**Welfare (dean and guidance)**

- BEFORE: "When it happened" showed only the phone's date box ("12/08/2026, 08:13 PM"), which reads month first.
- AFTER: The date and time are repeated in words underneath: "Tuesday 8 December 2026, 8:13 pm". Labels, lists and text boxes match the other screens.

**Homework (setting homework), Ministry attendance**

- BEFORE: The plain date box only.
- AFTER: The date repeated in words underneath, as above.

**Timetable, Notifications, More, Settings, Security, Devices, Privacy, Help, About**

- BEFORE and AFTER: No change in this step. They already use the shared cards and rows that were fixed in Stages 1 and 2.

## Tests

- Type check: passed.
- Unit tests: 63 passed.
- Browser tests (fresh demo data): 43 passed, 22 skipped (the skipped ones are for the wider-screen and offline projects, as before).
- No database change, so the database and API tests were not run again.

## Still open

- Driver, admin and gate security are next.
- Gate security does not exist in the app yet. [Owner to fill in: should gate security be a new role, and what may it see?]

## For you to decide

- **Register as the first tab.** You asked for the register first. I kept "Today" as the first tab and put the register card first on Today, so the bottom bar is the same for every teacher. If you want "Register" as the first tab instead, say so and I will swap it.
