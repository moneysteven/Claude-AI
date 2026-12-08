# Polish prompt v3, Stage 3: parent screens

8 December 2026. One line BEFORE and one line AFTER for each parent screen. The screenshots are side by side in `POLISH-V3-STAGE-3-PARENT-compare.html`.

You said "go" without choosing. So I followed the prompt's own direction for each open choice:

- **Greeting card:** made compact (option a).
- **Wide screens:** the left sidebar stays.
- **Accent:** blue only.
- **Dots:** stay bright.

Each of these is easy to change.

## Screen by screen

**Today (home)**

- BEFORE: A tall greeting card with a sky, hills and a sun. Then "Needs you", then "Today" with a card per child that repeated today's register, then alerts.
- AFTER: A compact greeting card, about half the height, with a slim strip of hills and no sun. Then one "Today" list: each child's register for today with a status dot, consent requests and low attendance. Then "Your children's day" (attendance this term and the bus), then alerts. Today's register now shows only once.

**Attendance**

- BEFORE: "First day away" and "Last day away" used the phone's own date picker, which can show month-first. The note photo was the browser's raw "Choose File / No file chosen". Photos are switched off, so parents could not see it yet.
- AFTER: Each date field repeats the chosen date in words underneath ("Tuesday 8 December 2026"). The photo field has two styled buttons, "Take Photo" and "Choose Photo", and a "Remove" button once a photo is chosen. Photos are still switched off until the attorney approves.
  - It says "Choose Photo", not "Choose Photo or PDF", because the app only accepts photos. PDFs were never accepted.

**Bus**

- BEFORE: The map key said "Green: the bus". The bus marker has been blue since Stage 1.
- AFTER: The key says "Blue: the bus. Red: your stop." The markers and the map corners match the new sizes.
- The map shows only this child's bus and stop. That was checked and is unchanged.
- The map pictures come from OpenStreetMap, and their street labels are part of the pictures. The app adds no labels of its own that could run off the edge.

**Fees**

- BEFORE: "Pay at the school office by cash, cheque, bank transfer or card."
- AFTER: "Pay at the bursary by cash, cheque, bank transfer or card. Ask for a receipt. It shows here once the bursary records it."
- No card or online payment is offered. [Owner to fill in: payment provider]

**Privacy**

- BEFORE: The data protection contact was one long line (name · email · phone) that could be cut off on a phone.
- AFTER: Name, email and phone each sit on their own line, and the email wraps if it is long. The email is a link.
- [Owner to fill in: data protection officer name and contact]

**Messages**

- BEFORE: The clock and "Report" icons were 12 px.
- AFTER: They are 16 px, the same as the icons inside badges.

**Every date on every screen**

- BEFORE: "7 December 2026".
- AFTER: "Monday 7 December 2026", in Jamaica time. This is a shared setting, so it also applies to the other roles.

**Marks**

- No change.
- There are no sparklines, no class position and no extra badge colours, so the section 3 grades fixes don't apply here.

**More, Notices, Notes from the school, Alerts, Settings, Help, About, Where you're signed in, Password and sign-in code**

- No change in this stage beyond what they inherit from the shared parts in Stage 2 (sizes, corners and colours).
- The screenshots show each one.

## Complete changed files

All are in the repository on `claude/kind-pasteur-r8y0c3`, commit "Stage 3 parent: …":

- `app/src/screens/home/FamilyHome.tsx`
- `app/src/screens/attendance/FamilyAttendance.tsx`
- `app/src/screens/bus/FamilyBus.tsx`
- `app/src/screens/fees/Fees.tsx` (one sentence)
- `app/src/screens/account/Privacy.tsx` (the contact block)
- `app/src/screens/messages/Messages.tsx` (two icon sizes)
- `app/src/design/controls.tsx` (new `DateField`) and `app/src/design/index.ts`
- `app/src/lib/format.ts` (weekday in dates)
- `app/src/styles.css` (flatter greeting card)
- `app/src/lib/__tests__/lib.test.ts` and `app/src/screens/__tests__/learning.test.ts`: the expected date text now has the weekday. No other test logic changed.

## Also in this step

- Page titles no longer show a blue ring when a screen opens. The app still moves focus to the title for screen readers. Keyboard focus rings everywhere else are unchanged.
- The screenshot script now forgets the "Student" choice before signing in as staff. This was a tooling fix, not an app change.

## Test results (8 December 2026)

- Type check: passed.
- Unit tests: 63 passed.
- Browser tests, full run on fresh demo data, including the accessibility, attendance and absence-photo tests: 43 passed, 22 skipped (the usual skips).
