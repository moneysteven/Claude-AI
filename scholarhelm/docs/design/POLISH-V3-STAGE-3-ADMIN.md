# Polish prompt v3, Stage 3: school admin, Ministry Reports and gate security

8 December 2026. One line BEFORE and one line AFTER for each screen. The screenshots are side by side in `POLISH-V3-STAGE-3-ADMIN-compare.html` (school admin) and `POLISH-V3-STAGE-3-MINISTRY-compare.html` (Ministry Reports).

## School admin

**Today (home)**

- BEFORE:
  - A large "Today" title, with the red "Emergency broadcast" button under it.
  - Four number cards came first. "Here today" read "No data yet" in very large text over two lines.
  - Then "Registers not taken", then "Waiting for you" with five grey "0" counters running under the bottom bar.
- AFTER:
  - The same compact greeting card as the other roles: "Tuesday 8 December 2026", "Good afternoon, Paula" and "1 thing needs your attention". The red "Emergency broadcast" button stays straight under it.
  - Then a "Today" list with status dots:
    - Bus SOS: red when open.
    - Registers not taken: orange, naming the classes.
    - Absence notes, reported messages, data requests (with the next due date) and incidents: orange when waiting, green when clear.
  - Then "Attendance" with the four number cards. "Here today" shows "–" until a register is taken.
  - Then "Last broadcast".
  - A bus SOS still shows a red alert at the top with "Open now".

**People**

- BEFORE: The "Find" button sat out of line with the search box, because of the help line under the box.
- AFTER: The label says what to type ("Find a student by name or number"). The button lines up with the box and is the same 52 px height.

**Fees**

- BEFORE: The three totals sat side by side on a phone, so "J$240,000.00" was cut off ("J$240,0"). The search box had the same misaligned "Find" button.
- AFTER: On a phone the totals stack one under another and are shown in full. They sit side by side on wider screens. The search box matches People.

**Fees: one student**

- BEFORE: The same cut-off totals.
- AFTER: The totals stack on a phone.

**Attendance, Alerts, Emergency broadcast, Register, Notices, Messages, School settings**

- BEFORE: Labels, drop-down lists and date boxes did not match the rest of the app.
- AFTER: They now match. This was done in the teacher step and shows here too.

**More, Notifications, Settings, Security, Devices, Privacy, Help, About**

- BEFORE and AFTER: No change. They use the shared parts fixed in Stages 1 and 2.

## Ministry Reports

**Overview, Attendance, Schools, More, Help**

- BEFORE and AFTER:
  - No layout change. The screens already use the shared cards and number cards.
  - The Attendance date boxes repeat the date in words (from the teacher step).
- The privacy note about hidden small groups stays under every table.

## Gate security

- **Not available yet.** The original demo has a gate security version that logs visitors with the name and TRN or ID number from their ID. The real app has no gate security role.
- I have not built it, because it would store ID numbers of members of the public. What may be collected, how it is shown, and how long it is kept is a legal question.
- [Owner to fill in: whether to add gate security, what it may see and record, and how long the visitor log is kept, attorney to confirm.]
- The final demo file shows a gate security page marked "Not available yet" with this reason.

## Tests

- Type check: passed.
- Unit tests: 63 passed.
- Browser tests (fresh demo data): 43 passed, 22 skipped (the same as before).
