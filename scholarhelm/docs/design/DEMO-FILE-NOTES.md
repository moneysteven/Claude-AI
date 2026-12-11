# ScholarHelm JA demo file: notes (polish prompt v3, final deliverable)

8 December 2026.

**The file:** `docs/design/ScholarHelm-JA-demo.html`. It is one self-contained file of about 10.3 MB. It opens in any browser with no sign-in and no internet connection.

**How it is made:** `scripts/build-polished-demo.py` builds it from the owner's original demo (`scholarhelm-handover/source/ScholarHelm-JA.html`). The original is never changed. The script checks the original's SHA-256 before it starts.

- Every patch is an exact text replacement that must match the expected number of times, or the build stops.
- New CSS and JS are added in two blocks at the end of the stylesheet and of the app script.
- Each patch is commented with the prompt item it covers.
- To rebuild: `python3 scripts/build-polished-demo.py` (add `-v` to list every patch).

**The rule followed:** refine, don't redesign. The layout, pastel background, logo, iOS look, tab bars, screen order and wording style are the owner's. Everything shown is invented demo data.

## Demo accounts

Every sign-in screen, and the welcome screen, has a clearly visible **Demo accounts** button under the title.

- It opens a sheet headed "Invented demo logins — not real".
- Every row has a **Use** button that signs in straight away.
- The same details can also be typed on the normal sign-in screens. Sign-in still works exactly as before.
- This sheet is the only place demo logins appear.

| Role | Demo login (invented) |
|---|---|
| Parent | Marcia Williams: phone 876-555-0101, then the code shown on screen. Or email marcia.williams@example.com. |
| Parent (Manning's High) | Michael Forbes: phone 876-555-0405, then the code shown on screen. |
| Student | Tajay Brown, Demo High: his student ID, PIN 1234. |
| Student (Manning's High) | Daniel Forbes: his student ID, PIN 1234. |
| Teacher | Mr. Campbell (11B): Staff ID DHS-11B, PIN 2468. |
| Dean of Discipline | Staff ID DHS-DEAN, PIN 2468, then the code shown on screen. |
| Guidance Counsellor | Staff ID DHS-GUIDE, PIN 2468, then the code shown on screen. |
| Bus Driver | Mr. Davis (Bus 12): phone 876-555-0201, then the code. Or Driver ID PE 4521, PIN 1357. |
| School Admin | Mrs. Paulette Henry: Admin ID ADM-DHS-01, PIN 9753, then the code shown on screen. |
| Gate Security | Mr. Leroy Grant: Gate ID GATE-DHS-01, PIN 1470. |
| Ministry Reports | A tool inside School Admin: Overview, then Principal's tools, then Ministry reports. Its **Use** button signs in as admin and opens it. It shows totals only, never names. |

All drivers still share one demo PIN inside the demo. It is never shown on any screen other than this sheet. In the real build, each driver gets their own sign-in.

## Section 2: consistency

- **2a Font sizes.**
  - All 407 CSS font-size declarations were mapped onto the scale 12, 13, 15, 17, 20, 22, 28 and 34 px. Nothing is below 12 px, including inline styles.
  - Kept: 40, 44 and 52 px. These are the big display numbers (ETA, fee total, J$ price), not text styles.
- **2b Corner radius.**
  - Every radius is now 8, 12, 16 or 22 px, or fully round (111 declarations changed).
  - Kept: the iPhone mock-up frames (`.device` 60 px and `.screen` 50 px). They are pictures of a phone, not UI.
  - Kept: chat-bubble "tails" of 4 to 6 px.
- **2c Spacing.** Not changed. The side margin was already 16 px. Re-spacing every screen is a redesign-sized job, best done in the real build.
- **2d Shadows.**
  - There are now two tokens: a soft card shadow and a sheet shadow.
  - Removed: the green glow under the logo, the red glow under SOS, and the glows on the ID card, Billing card, Start button, greeting card, shortcut icons and avatar button.
  - Focus rings are kept.
- **2e Gradients.**
  - Flat fills replace:
    - the blue-to-purple ID card
    - the orange "Time to leave" card
    - the green banner and app icons
    - the green Start button
    - the dark green Billing card
    - the icon gloss
    - the button sheen
  - Kept: the pastel aurora background and the greeting card's sky and hills.
- **2f Background.**
  - The aurora moves once on load (6 seconds), then stays still.
  - With reduce motion on, it does not move at all. The existing reduce-motion switch still stops every animation.
  - The decorative "nudge" loop on the leave card is removed.
  - The meaningful loops (live bus dot, Face ID scan, recording) are unchanged.
- **2g Icons.**
  - One stroke width (1.9) for the line icons. The disclosure chevron keeps its heavier iOS weight.
  - Shortcut tiles use one blue tint.
  - Not changed: the two-size rule (20 and 24 px). Icon sizes are set in many places.
- **2h Emoji.**
  - Removed: every emoji the owner listed, plus ✅ 👍 🏃 🏫 🔒 ☀️ and the lost-and-found emoji. Line icons replace them where a picture helps.
  - The wellbeing check uses five simple face icons, each with a word (Great, Good, Okay, Not good, Bad).
  - The feedback options are words only.
  - ✓ ticks are kept. The ⚠ inside S Automation's own output text is kept, because it marks answers to check.
- **2i Contrast.**
  - Secondary grey is #6a6a72.
  - Blue is #0066d6 for buttons and blue text.
  - Text in green, orange and red uses #1f7a3a, #b45309 and #c0281e. This is a sheet-wide pass over every `color: var(--red/orange/green)`.
  - The red Emergency and destructive buttons use #c0281e.
  - The bright shades stay for dots, icons and fills.
  - The contrast table is in `POLISH-V3-STAGE-2.md`. The same values are used here.
- **2j Zoom.** The `maximum-scale=1, user-scalable=no` viewport is removed. Pinch to zoom works.
- **2k Accent picker.**
  - Blue only, the same choice as the build. The picker is removed from Settings.
  - Light, Dark and Automatic are kept.
  - [Owner to fill in: blue only, or blue plus one high-contrast option]
- **2l Logo.**
  - The small header icon is now a round crop of the graduate's face from the same artwork. The full logo is used only at 96 px on the sign-in screens.
  - Not changed: the cut-off corner badges. They are cut off in the 384 px source file itself.
  - [Owner to fill in: high-resolution original logo file, at least 1024 px]
- **2m Wording.**
  - Exclamation marks are removed from the interface ("Well done!", "Excellent!", "Keep it up!", "Everyone is here!", "Correct!", "Time to leave now!" and others).
  - The "Demo:" hints on sign-in screens are gone (see section 5).
  - The navbar pill now reads **"Demo data – not real"** and shows on every screen. On phones it sits just under the bar.
  - Not changed: the "(Demo: shown here)" notes on simulated texts and emails. These explain that the sign-in code appears on screen instead of arriving by text. They are needed to use the demo.

## Section 3: screens

**Welcome and role picker**

- The header school name now fits: smaller text, on up to two lines.
- The six role cards are shorter: the name and one short line, with the icon beside the name. "Sign in" sits higher as a result.

**Sign-in (all roles)**

- Every role says "Sign In". The student screen said "Hi there".
- "Use my own phone number and email" is now a plain, fully visible text link.
- No ID or PIN is pre-filled or printed anywhere. Demo logins are only on the Demo accounts sheet.

**Home**

- **Banners:**
  - At most one banner shows at a time: "New sign-in" first, otherwise the Face ID offer. Both are smaller.
  - Neither shows on the driver screen, so "Start School Run" stays at the top.
- **Greeting card:** compact. It is about half the height and keeps the sky and hills, the date and the greeting.
- **Parent and student home order:**
  - The order is now: Today, Needs you, the child's day, Shortcuts. The weekly summary, "Keep … on track" and School life come after that.
  - "Today" is no longer used twice. The second section is now "Shanique's day", "Your children's day" or "Your day".
- **Teacher first tab:** not changed. It is already "Register", and it opens the register screen.

**Bus**

- The student screen says "Your Bus".
- A student or parent now only ever sees their own bus and family.
- The cause of the "student saw Bus 9 and Daniel and Danielle Forbes" bug:
  - The student's bus was only synced when no demo trip was running.
  - The family list in the bus view held every family on that bus.
- The fixes:
  - The bus and family are now forced to the student's own on every render.
  - The family list is filtered to the viewer's own family.
- Checked in Playwright: Tajay Brown sees Bus 12 only.
- **Map labels:** not changed. The labels are drawn by the map engine and are part of the map, not page text.

**Driver**

- "Report Delay" has a warning icon and text, not ⚠️.
- **Emergency** sits in its own section, below a divider, under the label "Emergency only".
- The SOS options use icons, not 🔧 💥 🩺 🚨.

**Grades**

- Sparklines use one quiet grey line. The change shows as ▲ or ▼ with the number.
- Class position is hidden behind a school setting (`SHOW_CLASS_POSITION = false`). [Owner to fill in: show class position to parents and students, yes or no]
- Not changed: the badge colours.

**School tab**

- The filter chips (Homework, Documents, Messages, Teachers, Contact) wrap instead of running off the edge.
- Absence Notes has styled "Take Photo" and "Choose Photo" buttons instead of the raw file input. It accepts photos only, as before.

**Teacher**

- The Messages tab opens "Messages". The segment label "Texts" is now "Messages".
- "Reset Demo" is removed from Messages. It is now in Settings for every role, marked demo only.
- The "Student Sign In" button is removed from the Students screen.
- The timetable line (`Mrs. Clarke · Language Room · Period 6`) now wraps.
- The S Automation suggestion chips now wrap.

**Admin**

- People segment: "Attendance" is now "Absence", so it fits.
- The search box border matches the other fields.
- Transport no longer shows a PIN.
- The admin row and the "added" banners no longer show PINs. They say "They choose their own PIN".
- **Data protection officer:** the name, email and phone are each on their own line and wrap. [Owner to fill in: data protection officer name and contact]
- **Billing:** a flat card in the app's style. [Owner to fill in: subscription prices; J$20,000 a month, J$50,000 setup and "Visa ending 4821" are demo values]
- **Ministry Reports:** stays a tool inside admin and shows totals only. Not changed.

**Dates and times**

- Long dates read "Tuesday 8 December 2026", in Jamaica time.
- Times read "10:00 am".
- Under every native date or time box, the chosen value is repeated in words. The phone's own picker may show month-first or "am 10:00", and the page cannot control that.
- The page language is set to en-JM.

**Not changed**

- **Desktop width:** the owner's choice is pending (centred column or sidebar).
- **Empty, loading and error states across every list:** the demo has no network loading.
- **Gate security:** still works. Its PIN hints are removed. Its visitor form is unchanged.

## Section 4: make everything work

- **Listen:** shown only when the browser can speak and has at least one voice. It appears as soon as voices load.
- **Apple and Google sign-in:** the sign-in screens and the account picker say they are simulated in this demo. [Owner to fill in: Apple and Google sign-in, yes or no]
- **Claude-only features:** the file never calls `window.claude`. The AI features say "Coming later … not available in this demo file". [Owner to fill in: AI provider and budget; attorney to confirm sending student data to an AI service]
- **Payments:** "Pay by card through Fygaro or WiPay" is now "Pay at the bursary". The "Pay Online" button is removed. [Owner to fill in: payment provider]
- **Texts, WhatsApp and email:** still simulated, as decided.

### Dead, broken or Claude-only buttons found, and what was done

| # | Button or feature | Problem | What was done |
|---|---|---|---|
| 1 | Study Assistant: explain, mark, ask (non-Maths) | Needed Claude ("Open in the Claude app") | "Coming later" note. Maths practice still works. |
| 2 | Lesson Plans: AI activities and quiz | Needed Claude | The local outline still works, with a "Coming later" note |
| 3 | Question Papers (non-Maths) | Needed Claude | "Coming later" note. Maths papers are still generated and marked. |
| 4 | S Automation: AI questions and photo marking | Needed Claude | "Coming later" note. Grade calculation, report comments and school figures still work locally. |
| 5 | Report comments | Part of S Automation | Work locally. No change needed. |
| 6 | Cloud "db" activity saving | Needed `window.claude.use("db")` | Removed. Shows "Kept on this page only · cloud saving is coming later". |
| 7 | Translate weekly summary | Needed Claude, failed quietly | "Coming later: translation is not available in this demo file" |
| 8 | Help chat (support) | Tried Claude first | Answers from the built-in guide only. This already worked. |
| 9 | Downloads: activity CSV, "Copy of my child's data" (JSON), "Add to calendar" (.ics), board pack | Saved only inside Claude; elsewhere copied to the clipboard | Now save a real file in any browser |
| 10 | Continue with Apple / Google | Simulated, said "can't open inside claude.ai" | Labelled "simulated in this demo" |
| 11 | Face ID | Simulated, said "claude.ai doesn't let this page…" | Labelled "Simulated in this demo file" |
| 12 | Listen | Did nothing where no voice is available | Hidden unless the browser can speak |
| 13 | Pay Online (Fygaro / WiPay) | Payments switched off | Removed. "Pay at the bursary" instead. |
| 14 | Excel marks import (.xlsx) | Loaded SheetJS 0.18.5 from a CDN (known flaws), and failed offline | CSV only in this file, with a clear message. See section 5. |
| 15 | PDF homework and note check | Loaded pdf.js from a CDN, and failed offline | pdf.js is bundled and works offline |
| 16 | Gate visitor QR code | Loaded qrcode-generator from a CDN, and failed offline | Bundled |
| 17 | Seating plan (Dean and Guidance) | **Crashed** (a script error), because they have no classes of their own | Fixed. They see the school's classes. |
| 18 | Reset Demo | Only on the teacher's Messages screen | Moved to Settings (every role), marked demo only |

## Section 5: security

- **Hard-coded PINs:** gone from every screen, banner, hint and Transport line. They remain only in the code that checks sign-in, and on the Demo accounts sheet marked "Invented demo logins — not real".
- **Personal data that looked real:** the gmail.com addresses are now example.com (9 places).
- **Public school contact details:** these are kept. The Westmoreland school directory, the moey.gov.jm addresses, the school-directory phones and the CPFSA reporting numbers are institutional contacts that the original copied from public sources. None of them is a private person. [Owner to fill in: confirm the CPFSA numbers before any real use]
- **"sc-offline":**
  - The offline copy is now kept in memory only. Nothing personal is written to the phone, and any old "sc-offline" entry is deleted when the page opens.
  - The "use my own details" feature ("sc-mine") also keeps the visitor's name, phone and email in memory only, and deletes any old copy.
- **pdf.js 3.11.174:**
  - Bundled inline, with no CDN.
  - `isEvalSupported: false` is set on its only `getDocument` call, which deals with CVE-2024-4367. The build checks that every `getDocument` call has it.
  - The script and its worker are stored as inert text and become blob scripts only when a PDF is opened.
  - Source: the npm registry tarball `pdfjs-dist-3.11.174.tgz`, checked against the registry's sha512.
- **qrcode-generator 1.4.4:** bundled inline from the npm tarball (sha512 checked). The CDN fallback is removed.
- **SheetJS:**
  - The official 0.20.3 file at cdn.sheetjs.com could not be fetched. The network refused the host, and also refused cdnjs, jsdelivr, unpkg and git.sheetjs.com.
  - Keeping a CDN tag with an integrity hash was not possible. A correct sha384 needs the real file, and the only copy reachable was the flawed 0.18.5.
  - So SheetJS is removed from this file. The marks import reads CSV and says how to save an Excel file as CSV.
  - The file now loads nothing from outside, apart from the map tiles.
  - **To restore Excel import:** put the official `xlsx.full.min.js` 0.20.3 in `scripts/vendor/` as `xlsx-0.20.3.full.min.js`, add its SHA-256 to `scripts/vendor/SHA256SUMS`, and rebuild. The script then bundles it inline.
- **Security & Privacy screen:** it no longer claims "All data is encrypted on the way and when stored". The first line now says this is a demo with invented data, that nothing is sent or encrypted, and that the real app's protection is confirmed before launch.
- **Vendor files:** they are in `scripts/vendor/` with `SHA256SUMS` and the pdf.js licence. The build refuses a file whose hash does not match.

## Playwright check (8 December 2026)

Each role was signed in from the Demo accounts sheet in a fresh browser. The check opened every tab, Settings, and every tool row on the first tab.

| Role | Screens opened | Errors |
|---|---|---|
| Parent | 5 tabs, Settings and 9 tools | None |
| Parent (Manning's High) | 5 tabs, Settings and 9 tools | None |
| Student | 5 tabs, Settings and 9 tools | None |
| Student (Manning's High) | 5 tabs, Settings and 9 tools | None |
| Teacher | 5 tabs, Settings and 27 tools | None |
| Dean | 3 tabs, Settings and 14 tools | None, after the seating fix |
| Guidance | 3 tabs, Settings and 14 tools | None, after the seating fix |
| Driver | the run screen and Settings | None |
| Admin | 5 tabs, Settings and 30 tools | None |
| Gate security | 2 tabs and Settings | None |
| Ministry Reports | the panel, plus all of admin | None |

- No screen showed 9753, 1357, 1470, "PIN 1234" or 2468 in its visible text. The bus plate "PY 2468" was allowed.
- The bundled pdf.js opened and drew a test PDF with its worker on `file://`.

**Errors that were already in the original**

- The Seating plan crashed for Dean and Guidance. This is fixed.
- The CDN script failed to load offline or behind a proxy. It is now bundled.
- "New sign-in on this This device" read wrongly on unknown devices. The wording is fixed.

**Errors this work caused**

- One, found and fixed during testing: the date-in-words helper caused an observer loop.

## Round 5 (owner, 9 and 10 December 2026)

All of this is built by `scripts/build-polished-demo.py` from the untouched original. The bigger pieces live in `scripts/demo-parts/`: `motion.js/.css`, `glass.js/.css`, `timetable-week.js/.css`, `grades.js/.css` and `bus.js/.css`. They are added at the end of the app script and the stylesheet.

**1. Movement everywhere.** Nothing jumps any more.
- When a screen redraws in place (a segmented control, a filter, a switch, opening or closing a section, a list that changes), only the parts that changed fade and rise into place. Unchanged parts stay still. Tools in the full-screen panel do the same.
- The thumb of every segmented control glides from where it was to the new choice.
- Every button, row, tile and card shrinks a little when pressed and springs back.
- Sheets and panels slide up with the iPhone curve and slide down when closed, and are only removed after they have finished moving. Toasts slide down from the top and back up.
- The first time a screen shows, its big numbers count up and its rings and bars draw in. The greeting card on Home tilts a little (at most 4 degrees) under a mouse or pen, or with the phone's tilt where the browser allows it without asking.
- Only position, size and see-through-ness are animated, 200 to 450 ms, with iPhone curves. With Reduce Motion (phone setting or Settings in the app) things only fade, or don't move at all.

**2. Liquid glass.**
- The tab bar is frosted glass with a bright top edge, a thin light rim, a light streak along its edge and a soft shadow. The selected pill is a glass "lens". Press it and drag it along the bar: it follows your finger, the icons near it grow (up to 1.3 times) and lift, and what is under it is bent like glass. Let go and it springs to the nearest tab and opens it. A plain tap still works, the phone gives a tiny buzz as the lens crosses each tab (where the phone allows it), and the arrow keys move between tabs.
- The header (once you scroll), sheets, panels, alerts, toasts, segmented controls and cards are glass too. Cards stay mostly white so text keeps good contrast. A soft pastel wash sits behind the app so the glass has something to show.
- In Chrome and Edge, the tab bar, the lens and the header bend what is under them at their edges (an SVG displacement filter). Other browsers get plain blur. A browser without blur gets solid bars.

**3. Timetable as a week.** The Timetable now opens on a week grid: Monday to Friday across the top, the periods down the side, break and lunch as thin rows. Each lesson is a small coloured block with a short subject name and the room. Today's column is blue and the lesson on now has a blue outline. Tap a block for the subject, teacher, room and time. The old day timeline is still there under "Day", and teachers still ask for changes there. It fits a 390 px phone without sideways scrolling.

**4. Grades, calmer.** Parents and students see one summary at the top (the average, big, with a small ring), then one row per subject with the mark, a small up, down or level arrow and a chevron. A subject opens on its own page (it slides in) with a simple chart of last term, the three tests and this term, the class average as a dashed line, and every assessment listed. Everything else is under "More": the full report (strengths, trends, test scores, the form teacher's comment), the report card, attendance and missing work, homework, and exams. Nothing was removed. Students keep the Marks / SBAs switch. Teachers' Grades screen has a quieter head, and "Import marks from a spreadsheet" moved below the class list.

**5. Auxiliary fee removed.** The parent's fee card and "Pay Online" sheet, the principal's "Auxiliary fees" tool and its row, its search result, its title, the "Fees and balance" parent tool, the reminder and "Paid at Bursary" buttons, the weekly-reminder switch, the "Finance" part of the board pack (the sections are renumbered 1 to 4) and the mentions in the help text are all gone. The word "auxiliary" no longer appears in the file. Kept: the general "Fee reminders & meetings" tool under Notices (its example is now "Field trip fee", J$1,500) and the school's own ScholarHelm billing.

**6. Bus tab (parents and students): just tracking.** The whole screen is the map, under the glass header and tab bar. The bus moves along its route (simulated, smooth, with a small arrow showing which way it is heading). A glass sheet at the bottom can be dragged between a small peek and half the screen. It shows only the bus and route, how far the bus is from your zone ("About 3 min from your zone · 1.2 km"), and when it last updated. With no zone it says the bus is on route and asks you to set your zone. "Set My Zone": tap the map to place a circle, then size it from 100 m to 2 km (or drag it). The zone is kept only in this browser (demo). When the bus enters your zone you get an alert at the top of the screen, a buzz where the phone allows it, and a phone notification if you allowed them. "Follow bus" keeps the map on the bus; moving the map yourself stops following. The child's stop, the stop list, the driver/parent phone frames, boarding and "on and off" lists are no longer on the parent or student Bus tab. Each person still only sees their own bus. The map is the app's own drawn map, so it works offline. The driver's screens are unchanged (they had no scanning or QR codes; the QR code in the app is the front-gate poster).

**Playwright check (10 December 2026, 390 x 844).** Every demo account was signed in from the Demo accounts sheet. Every tab was opened; the week timetable, a lesson sheet (opened and closed), the grades list, a subject page and the full report were opened where they exist; a panel was opened and closed; the lens was dragged from the first tab to the last, and the last tab opened. This was run in light mode and again in dark mode with Reduce Motion. No page errors and no console errors for any role. No page scrolled sideways.

**Not done / to know**
- The bending glass needs Chrome or Edge. Safari and Firefox show plain frosted glass.
- The bus arrow turns with the bus; the bus picture itself stays upright so it never shows upside down.
- Parent and student Home cards that mention the bus were not changed in this round.

## Round 6 – primary schools (owner, 10 December 2026)

The app now looks different for a primary school. It is built the same way as before: `scripts/build-polished-demo.py` adds `scripts/demo-parts/primary.js` and `primary.css`, plus 19 small patches marked "r6" that link the new screens into the original app. Demo High and Manning's High work exactly as before.

**The invented school.** "Demo Primary School", Constant Spring, St. Andrew, grades 1 to 6. It has 14 classes (1 Blue, 1 Yellow, 1 Red, 2 Blue, 2 Yellow, 3 Blue, 3 Yellow, 3 Red, 4 Blue, 4 Yellow, 5 Blue, 5 Yellow, 6 Blue, 6 Yellow), each with a class teacher, and 84 invented children. The office number is 876-555-0160. Every name, number and email is made up (876-555-01xx and example addresses).

**No student sign-in.** Young children don't have phones. The student sign-in and sign-up school lists no longer show primary schools, and they say "Primary school students don't sign in — your parent or guardian uses the app." A primary school has only three versions: Parent, Class teacher and School admin. It has no bus and no student tools.

**Demo accounts.** The Demo accounts sheet has a new "Demo Primary School" group:

| Role | Demo login (invented) |
|---|---|
| Parent · Demo Primary | Mrs. Keisha Powell, mother of Amani (Grade 3 Blue) and Jaheim (Grade 1 Yellow): phone 876-555-0170, then the code shown on screen. |
| Teacher · Demo Primary | Mrs. Sharon Whyte, class teacher of Grade 3 Blue: Staff ID DPS-3B, PIN 2468. |
| Admin · Demo Primary | Mrs. Hyacinth Barrett, Principal: Admin ID ADM-DPS-01, PIN 9753, then the code shown on screen. |

You can also type these details on the normal Parent, Teacher and School Admin sign-in screens.

**Parent (tabs: Home, Progress, Messages, School).**
- **Home:** a warm, simple home. Each child has a card showing:
  - their class ("Grade 3 Blue") and teacher
  - today's attendance (present, late or absent, with the time)
  - the teacher's latest comment
  - the latest progress report
  New reports and register messages appear at the top under "New for you".
- **Progress:**
  - one switch per child
  - an overall grade (A Excellent, B Good, C Satisfactory, D Needs support)
  - every subject with its grade and the teacher's comment
  - the teacher's overall comment
  - attendance this term
  - every progress report the teacher has sent. Tap one to read the full report.
- **Messages:** threads with each child's class teacher and with the school office.
- **School:**
  - call or email the office (simulated)
  - message the office
  - message each class teacher
  - dates coming up

**Class teacher (tabs: My Class, Register, Marks, Messages).**
- **My Class:**
  - children at school today and the class average
  - the class list (average, attendance, today's mark)
  - a large **Send progress to parents** button
- **Send progress to parents:** with one tap, the app builds a report for each child. The report has:
  - attendance this term
  - each subject's grade
  - the teacher's comment for each subject
  - the teacher's overall comment
  - a note to every family (optional)
  The report goes to that child's parents. A confirmation lists every child with "Sent". The report then appears in the parent's Progress tab and as a "New for you" notification, with a pop-up when the parent next signs in. To send to one family only, choose that child in "Send to", or tap a child and use "Send progress to … 's parents".
- **Register:** Present, Late or Absent for each child, plus an "Everyone present" button. When the teacher saves, the parents of any child marked absent or late get a message.
- **Marks:** choose a subject (or "Overall comment"), then type each child's mark and comment. The grade letter updates as you type.

**School admin (tabs: Overview, Classes, Messages, Class names).**
- **Overview:**
  - attendance across the whole school today
  - number of children and classes
  - the school average
  - every class with its teacher, how many children are in today, and its average
  - children who need attention (attendance under 90%, an average below C, or a subject below 50%)
  - progress the teachers have sent
- **Classes:** tap a class to see its children. Tap a child to see their profile: marks, comments, attendance, parents' contact details and the reports sent.
- **Messages:** messages from parents to the office.
- **Class names:** rename any class (for example 1 Blue, 1 Yellow, 1 Red, or "3 Hummingbird"). Quick buttons offer colours. You can change a class's teacher, add a class to any grade from 1 to 6, or remove an empty class. A class that still has children cannot be removed. New names appear everywhere straight away: the teacher sees "Grade 3 Hummingbird" and so does the parent. Class names are a school setting with nothing personal in them, so they are kept on this device (`sc-prim-classes`). Reset Demo puts them back. Children's records, reports and messages stay in memory only, like the rest of the demo.

**Playwright check (10 December 2026, 390 x 844).**
- **Every account:** all 14 demo accounts were signed in from the Demo accounts sheet in a fresh browser: the 11 old accounts and the 3 new primary accounts. Every tab and Settings was opened. There were no page errors and no console errors, and no page scrolled sideways. The three primary accounts passed again in dark mode with Reduce Motion.
- **Primary flow, in one page:**
  1. The admin renamed 3 Blue to "3 Hummingbird", then added and removed a 6 Red class.
  2. The teacher saw "Grade 3 Hummingbird", saved the register, changed a mark and sent progress to the whole class (8 reports, 8 families, 9 parents). She then sent progress to one child's parents.
  3. The parent saw "Grade 3 Hummingbird" and the pop-up "New progress report for Amani". The new report was in Progress. It had the teacher's note and the new mark, and the parent replied to the teacher.
  4. Typing the primary teacher's Staff ID and PIN on the normal sign-in screen also worked.
- **Student school list:** St. Andrew offers Demo High but not Demo Primary.

**Not done / to know**
- The secondary parent's "add a child" flow can still pick Demo Primary School as a school, but it finds no children there. Primary families are linked by the school.
- No bus tracking for the primary school (none was asked for).
- "Grade" letters (A to D) and their cut-offs are fixed in the demo. Only class names can be changed. [Owner to fill in: each primary school's own grading words, if wanted]

## 10 December 2026: school picker and bus map

- **Parish to school in one screen:** after you pick your parish, the same screen turns into the school list, with **Primary** and **High school** sections. This works on the student sign-in card, student sign-up, and a parent adding a child. Pre-schools, institutes and colleges are left out of the high school list. A student who taps a primary school is told primary students don't sign in, with a button to the parent sign-in.
- **Bus map is always your own school's bus:**
  - It shows your own route. If you aren't on a route, it shows your school's buses. It never shows another school's bus.
  - The map flies from the whole island to your route in your parish, then follows the bus.
  - The sheet names the parish, for example "Bus 9, Negril – Manning's · Westmoreland".
  - If your school has no buses yet, the map opens on your school and says so.
- **Top corner:** students and parents now see their own school's name there, not "Demo High School".
- **Demo accounts:** once you've picked a school or parish, that school's demo accounts are listed first, marked "Your school" or "Your parish".
- **Checks:** Westmoreland parent and student, St. Andrew parent and student, and a new student at a Westmoreland school with no bus (no Bus tab). Every role was opened, with no page errors.
- **The app follows the school you pick (later the same day):**
  - The Demo accounts sheet only offers the parent and student at the school you picked, and says which school and parish.
  - Demo High and Manning's High use their own demo families.
  - ~~For any other school, an invented student (Jordan Campbell) and parent were made at that school.~~ **Removed in v10 Stage 1:** real schools never get invented people. A real school now shows a note that it has no demo data.
  - Home, the corner name and Bus are then all that school's.
  - The bus panel shows three boxes: Parish, School, Bus. Other parishes' names are faded on the map.

## 10 December 2026: v10 Stage 1 (critical fixes)

The full report, with test results and before/after pictures, is in `docs/design/V10-STAGE-1-REPORT.md`.

- **Real schools carry no invented people.** Manning's High and the other real schools keep only name, parish, type and place. The Westmoreland demo family (Michael Forbes, Daniel and Danielle) and Bus 9 now belong to the invented **Demo Westmoreland High**. Every bus at a real school was removed.
- **No PINs anywhere in the demo.** Sign in with the Demo accounts sheet. Nothing secret is kept in the browser.
- **Bus routes follow rules R1–R8,** and the admin sees them on the "Ready to drive" checklist. Bus 12 runs St. Catherine → Kingston → St. Andrew as an approved cross-parish route. Maps show only your own school.
- **Directory problems:** the admin home lists 30 real schools whose map pin sits in a different parish from the one listed. Nothing was moved; each needs checking.
- **Timetable:** no teacher is ever in two places at once (0 clashes across 38 classes × 5 days × 8 periods). Each block of eight classes has its own subject teachers. Other schools never show Demo High's teachers.
- **Attendance** comes from a register for every school day this term (late counts as present; lates are shown on the report card). The same figure is used everywhere.
- **Calendar** events have fixed dates in 2026–27. Adding an event on a weekend, a public holiday or outside term gives the admin a warning.
- **Marks** a teacher types or imports are drafts until they tap Release. Families see only released marks, and each release is logged.
- **Fees and balance** are back (no "auxiliary" wording). Parents see each child's items, payments and receipts. The admin records payments at the bursary, and receipts are numbered in order per school (DHS-000001…). Amounts are kept in cents. No card payments in the app.

## 11 December 2026: owner comments on the teacher home

- **Today card:** things that need you come first, as rows with a count or icon and a plain status ("Act now", "Keep an eye on it"). Items that are fine share one short green line. The colour key went, because each row says its status in words. Same items, same taps. This applies to every role's Today card.
- **Your classes today:** a timeline with each subject's colour, start and end times, "Now" with a progress bar and minutes left, "In 25 min" for the next lesson, and "Done". Tap a lesson for the timetable.
- **Quick actions panels:** every tool panel now opens with one plain line under its title, not a big icon, the title repeated and a paragraph. The five teacher panels (Homework, Lesson plans, Question papers, Alerts, Staff room) have new plain lines with no "the app writes it for you" wording.
- **Register:** coloured initials, a coloured Present / Late / Absent switch, and the row tints orange or red. The tally is three coloured counters.
- **Lunch removed everywhere:** the Lunch section and alerts, the Lunch tool row, the Lunch stat, the Lunch line on student profiles and children's cards, and lunch in other text. "PATH (free lunch)" is now "PATH programme". The lunch break on the timetable stays, because it is part of the school day.
- **Today at a glance:** three coloured tiles in one row.
