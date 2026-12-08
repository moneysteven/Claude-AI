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
