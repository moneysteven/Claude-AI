# Polish prompt v3, Stage 3: driver screens

8 December 2026. One line BEFORE and one line AFTER for each driver screen. The screenshots are side by side in `POLISH-V3-STAGE-3-DRIVER-compare.html`.

The screenshot set now also covers the running route, the SOS check and the roster with a route running. Before this, the screenshots only showed the screens before a route starts.

## Screen by screen

**Route (not started)**

- BEFORE: "Your route" with the date, the route card and the big blue "Start route" button.
- AFTER: No change. The big start button stays at the top, as asked. Nothing is shown above it: the app has no "Face ID next time?" or "New sign-in" banners that could push it down.

**Route (running)**

- BEFORE: "Check children on and off", "End route" and the red "SOS" button were stacked straight after each other, with the same gap between them.
- AFTER:
  - A green dot and "Route running since 3:17 pm" show that the route is live.
  - SOS sits in its own part of the card, below a dividing line, under the small label "Emergency only". It is clearly apart from the everyday buttons.

**SOS check**

- BEFORE and AFTER: No change. "Send SOS?" explains who is alerted, with a large red "Send SOS" and a large "Cancel".

**Roster (route running)**

- BEFORE:
  - The date was in computer form ("2026-12-08").
  - "Running late" wrapped onto two lines, and the "Route" button had no icon.
  - Each child sat in a box inside the stop card. "Emergency contact" was underlined.
  - "Stop reached" was plain blue text.
- AFTER:
  - The date is in words: "Tuesday 8 December 2026".
  - "Running late" (clock icon) and "Route" (route icon) both fit on one line, each with an icon and text and no emoji.
  - The children are separated by thin lines instead of boxes inside boxes. Each child's status has a dot: green for on the bus, orange for off or not at the stop, grey for not checked yet.
  - "Emergency contact" is a plain blue link with a phone icon.
  - "Stop reached" is green with a tick.
  - The On and Off buttons keep their 72 px height.

**Roster (no route running)**

- BEFORE and AFTER: No change. It explains that the roster opens once the route is running, with a "Go to Route" button.

**More, Notifications, Settings, Security, Devices, Privacy, Help, About**

- BEFORE and AFTER: No change in this step. They use the shared parts fixed in Stages 1 and 2.

**Every role**

- Button icons no longer shrink when the text is long. This is a one-line change in the shared button that every role uses.

## Tests

- Type check: passed.
- Unit tests: 63 passed.
- Browser tests (fresh demo data): 43 passed, 22 skipped (the same skipped ones as before).
- No database change, so the database and API tests were not run again.

## Still open

- Admin and gate security are next.
- Gate security does not exist in the app yet. [Owner to fill in: should gate security be a new role, and what may it see?]

## For you to decide

- **Greeting card on the driver screen.** I left the driver screen without the greeting card that parents, students and teachers now have, so "Start route" stays as high as possible. If you want the card there too, say so.
