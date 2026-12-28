# Student QR code and instant parent linking (Monday 28 December 2026)

The owner's request: "Student Unique QR Code & Instant Parent Linking" (recorded in `SPEC.md`). Every change is in both the real app and the preview, unless it says otherwise. Decisions 222 to 240 in `OWNER-DECISIONS.md`.

## What a student sees

- **Me** now starts with **My Parent Code**: a QR code, the code written under it (like `SH-8K4M-92QX-7P`) and a **Copy code** button.
- The code is made for every student the moment their record is made, and it never changes or expires. Students who were already on the system have one too.
- Under it: **Linked Parents / Guardians**, read-only. Each name says how it was linked: "Linked with your code" or "Linked by the school".
- A student can't remove a parent. They can only tap **Request to unlink**. The parent decides, and nothing changes until they do. While the request is waiting, the list says "Unlink requested. Waiting for … to answer."
- The student's app has **no camera and no scanner anywhere**. The tests check this on every student screen.

## What a parent sees

- **My Children** (from the family sheet, the pill at the top of Home) lists every linked child, with their class and school, and a **Remove child** button that asks first.
- **Add child** is on My Children, in the family sheet as **"+ Add child"**, and on Home when no child is linked yet.
- **Add child opens the camera scanner.** It is full screen, like the iPhone camera, with:
  - a white viewfinder frame;
  - **Close**;
  - the **torch**, on phones that have one;
  - **Type code instead**.
- If the camera is blocked or missing, the scanner says so in plain words, for example "Camera access is off. Allow the camera for ScholarHelm JA in Settings, or type the code instead."
- A QR from anywhere else (a shop, a website) gets "That QR isn't a ScholarHelm JA parent code."
- **Type code instead**: the capitals and dashes go in by themselves while you type. It also accepts I or L for 1, and O for 0.
- **Then the child's date of birth**, as the school has it. If both match, the child is linked straight away. There is no wait and no school approval. The child appears in My Children and in the family sheet, and is picked at once.
  - Everything the parent can already see for a child shows for this one too: attendance, timetable, marks and progress, weak topics, teacher notes and the bus. The database's row rules decide all of this, so a parent only ever sees their own linked children.
  - A parent can have children at different schools and switch with one tap. A parent with children at two schools is no longer asked "Which do you want to use?".
- **Wrong tries**:
  - A wrong code and a wrong date of birth get exactly the same answer: "That code and date of birth don't match. Check both and try again." It also says how many tries are left. The answer never names a child, so nobody can find out whether a code exists.
  - After **5 wrong tries, adding a child is paused for 15 minutes**. The server counts tries for each parent account and for each code typed, so one child's code can't be guessed by trying from several accounts.
- **Unlink requests**: when a child asks, the parent gets an alert and a banner on My Children: "[Student name] requested to unlink your account." **Accept** removes the link. **Decline** keeps it, and the student is told either way.

## Safety notice (new)

When a parent links with the code, three groups get an in-app notice: "A new parent account linked to [first name]."
- the student;
- every parent already linked to that child;
- the school's admins.

The notice says to tell the school office if they don't know the person. A wrong link is noticed quickly, and the school can remove it (below).

## What the school admin sees

- **People, Students**: each student row has a new **Parents** button. It lists every linked parent or guardian, how they were linked ("Linked with the parent code" or "Linked by the school") and since when.
- **Unlink guardian** is for emergencies, such as a court order, a custody matter or a wrong link.
  - It needs a reason, which goes in the audit log.
  - It needs the admin's authenticator code (as all admin work does).
  - The parent is told: "The school removed your link to [first name]."
  - It works for links made with the code and for links made by the school.

## How it fits with links the school makes

- There is still **one** list of who may see which child. The school's own links and the code links are in the same table (`guardian_links`), and every existing rule reads that table, so both kinds work the same everywhere.
- A link made with the code is marked "parent code". A link made by the school is marked "school".
- Nothing about school-made links changed.
- Removing a link (by the parent, by accepting a request, or by the school) keeps a record of who did it and how. Nothing is deleted outright, and every change is in the audit log. The code itself is never written to the audit log.

## Demo data (invented, clearly fake)

- **Real app** (local demo):
  - Kemar Demofamily's code is `SH-7KQM-4XR2-9D` (born 2 February 2013). Sign in as `demo.student@demohigh.example` to see it.
  - **Kai Testington** at Demo Primary School is not linked to the demo parent. As `demo.parent@demohigh.example`, add him with code `SH-8K4M-92QX-7P` and date of birth 3 March 2019. He is the second child, at another school.
  - A new demo co-parent, `demo.coparent@demohigh.example` (Dwayne Demofamily), is linked to Kemar with the code and has a waiting unlink request from Kemar, to try Accept and Decline.
  - All demo logins use the usual demo password.
- **Preview**:
  - Every invented student has a code and a date of birth on their record.
  - The student's Me shows the code and QR.
  - Add child shows a "Try it in this preview" line with one child's code and date of birth.
  - The computer has no QR in front of its camera, so the scanner offers "Scan [name]'s code (preview)".
  - My Children has "Show a sample unlink request".
  - The 15-minute pause has a "Testing only: clear the pause" link.

## Free tools only

- The QR on the student's phone is drawn by `qrcode-generator` (MIT licence), the same small library the authenticator set-up already uses.
- Reading QR codes: the phone's own QR reader where it has one. Otherwise `jsQR` (Apache 2.0 licence), loaded only when the scanner opens, so the app's first download did not get bigger.
- No paid service. Nothing leaves the phone except the code and date of birth sent to our own server.

## For the owner to know or decide

- **Younger pupils with no login** have no Me screen, so they can't show a code. For now the school links their parents as before. A school "Show or print the parent code" option could be added later (decision 233).
- **Someone who knows a child's code** could pause that code for 15 minutes by typing wrong dates on purpose. That is a nuisance, not a leak; the parent can try again later or type the code again after 15 minutes.
- **Bus settings page and the admin screen for bus trackers and routes** (your answer 4): agreed for before Checkpoint 8. They were not built in this task.
- Your other answers of 28 December are recorded as decisions 235 to 240.

## Checked

- **Type checks and unit tests.** The new tests cover:
  - the code: format, the 32 symbols, typing it any way;
  - reading a code out of a QR;
  - drawing a QR and reading it back with the scanner's decoder;
  - the date-of-birth check;
  - camera problem messages;
  - that no student screen imports the camera or scanner;
  - that only parents can open the scanner pages.
- **Text, colour, syntax and package checks.** The `npm audit` of the app's own packages finds no problems.
- **Database tests**: a new file with 120 checks. All 1,869 database checks pass. It covers:
  - codes are unique (20,000 made, all 32 symbols used), permanent, and remade on a clash;
  - a new student gets one;
  - nobody else can read a code;
  - the same answer for a wrong code and a wrong date;
  - the 5-try lock, per parent and per code (a made-up code too), and the pause lifting after 15 minutes;
  - linking across schools makes the child's marks and attendance visible, while another parent sees nothing;
  - a student can't remove a parent;
  - request, decline, the next-day wait, and accept;
  - Remove child;
  - the admin's emergency unlink: other schools, missing authenticator, teachers and an empty reason are all refused;
  - the notices and the audit log.
- **API tests**: a new set of 19 over the real web address (`scripts/api-qr-linking-test.mjs`). All the API test sets pass.
- **Browser tests** (`e2e/qr-linking.spec.ts`), using Chromium's test camera playing a video of Kai's QR:
  - a real scan from "+ Add child", a wrong date, then linked, Kai in the family sheet, Remove child;
  - Type code instead, a wrong code, 5 tries, then paused;
  - the student's code with no camera and no scanner;
  - Request to unlink;
  - the co-parent's banner, Decline and Accept;
  - the admin's emergency unlink with a reason in the audit log.
- **Preview** checked at 390 px, Day and Night, for student, parent and school admin: no errors, no sideways scrolling, and no camera call on any student screen.
- **Pictures** (390 by 844, Day and Night) in `design/qr-linking/`: `app-` and `preview-` versions of:
  - the student's My Parent Code and linked parents;
  - the parent's scanner;
  - typing the code;
  - the date-of-birth step;
  - linked;
  - the family sheet with the new child;
  - My Children;
  - the Remove child sheet;
  - the unlink request banner;
  - the admin's guardian list and emergency unlink.
