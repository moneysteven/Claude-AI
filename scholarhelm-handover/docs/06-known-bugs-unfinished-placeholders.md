# 6. Known bugs, unfinished parts and placeholders

"Verified" means it was reproduced or confirmed in the code during this handover (6 December 2026). "Reported" means it was found earlier in the project and is believed still true.

## 6.1 Bugs and broken behaviour

| # | Problem | Status | Where | Effect |
|---|---|---|---|---|
| B1 | **Demo student IDs change every year.** `makeNo` builds the ID from the current year (`todayISO().slice(2, 4)`). From 1 January 2027, `STA-001-26-0001-1` no longer exists; Shanique becomes `STA-001-27-0001-<new check digit>`. The docs, the video and the hints all quote the 2026 ID. | Verified | app.js line 474 | Demo student sign-in with the documented ID fails in 2027. |
| B2 | **Five of the six single-role versions are out of date.** Parent, Teacher, Bus Driver, School Admin and Gate Security were last published before Brain Break, so they lack the games and the "‹ Games" back button. Only the main app and the Student version are current. | Verified (diff) | Role artifacts | Inconsistent behaviour between links. |
| B3 | **Everything resets on reload.** All school data lives in memory (`S`). Consent, attendance, marks, messages, visitors and the rest disappear when the page reloads. | Verified (by design) | `freshState` | Demo only; no persistence. |
| B4 | **Shared cloud record silently fails for everyone except the owner.** The `db` rule allows writes only for the artifact's owner and editors; other visitors' `cloudSave` calls are rejected and ignored. | Verified (rule) | `cloudSave`, app.js line 4402 | S Automation's "school's record" only contains the owner's own activity. |
| B5 | **Teachers can see every student, not just their classes.** The Students tab (`myPeople`) and the student-profile picker (`kidOpts`) list the whole school for any teacher. Search does limit results to the teacher's classes, so the app is inconsistent. | Verified | app.js lines 3169, 4511 | Access-control gap (also in the audit). |
| B6 | **Weekends are treated as Monday.** `todayWd()` returns Monday on Saturday and Sunday, so timetables, the teaching day and the morning briefing show Monday's lessons at weekends. It also uses the phone's local clock, not Jamaica time, unlike the rest of the app. | Verified | app.js line 2257 | Wrong "today" at weekends and for phones outside Jamaica's time zone. |
| B7 | **Pinch-zoom is disabled.** The page sets `maximum-scale=1, user-scalable=no`. | Verified | HTML line 8 | Fails accessibility (WCAG 1.4.4 resize text); partly offset by the in-app text size setting. |
| B8 | **Heavy page.** The single file is 8.8 MB, including 5.97 MB of road data and two ~99 KB base64 icons, all parsed on load. | Verified | HTML lines 3, 4, 1469 | Slow first load on cheap phones and slow data; contradicts "low data use". |
| B9 | **External script in the head.** `qrcode-generator` loads from cdnjs before the app; with no connection the ID-card QR shows "Scan code" text instead. | Verified | HTML line 6 | Blocks rendering briefly; fails offline. |
| B10 | **Dead code from the removed gate QR poster.** `gateHtml`, `loadQr`, `visitors()` and the `vis-form` handler are still in the file but no longer reachable (the admin's "Front Gate" now uses `gateAdminHtml`). | Verified | app.js ~5410 to 5430, 8635 | Maintenance noise. |
| B11 | **Room-booking grid is wider than a phone screen** (it scrolls sideways on purpose; the layout check flags it). | Verified | `bookingHtml` | Usable but awkward on small phones. |
| B12 | **Seating plan swap needs two seats that exist**; in small demo classes the later seat numbers don't exist. | Reported | `seatingHtml` | None in practice. |
| B13 | **Simple mode hides by position**, using CSS `nth-child(n+5)` on tiles and tool rows, so which options disappear depends on their order, not their importance. | Verified | CSS | A needed option can be hidden. |
| B14 | **Text size uses CSS `zoom`**, which older Firefox versions ignore. | Verified | CSS | No effect on those browsers. |
| B15 | **Help escalation does not send email.** The question is saved on the phone (`sc-tickets`) and a mailto link is offered; nothing reaches info@stevenscalesolutions.com automatically. | Verified (by design) | `supportEmail` | Owner never receives questions unless the person taps the link. |
| B16 | **Location and microphone don't work inside claude.ai** (blocked by the viewer), so the parish is picked by hand and voice input falls back to keyboard dictation. | Reported | location prompt, `voiceInput` | Demo limitation. |
| B17 | **Face ID inside claude.ai is a 2-second demo screen that always succeeds.** | Verified | `demoBio` | Not real authentication. |
| B18 | **"Search: late this week" and lateness counts are estimates** from a seeded random function, not from saved registers. | Verified | `searchRun`, `deanHtml` | Numbers are made up. |
| B19 | **Parish comparison, board pack and analytics figures** are derived from random seed data. | Verified | various | Not meaningful. |
| B20 | **The demo bus moves on a timer along a pre-computed route**; no real GPS is shared. | Verified | `mountBus`, trip simulation | Demo only. |

## 6.2 Unfinished or partial features

- No backend, database, real authentication or authorisation (everything is in the browser).
- No real SMS, WhatsApp, email, push notifications, payments, Apple/Google sign-in or GPS sharing.
- No PDF output (report cards, board pack, letters are on-screen, copy, CSV or HTML only).
- No real offline support (no service worker or installable PWA); "offline" is simulated with a switch and the `online` event.
- No conflict handling for offline changes.
- No Ministry or regional view, no school nurse role.
- Grading scale and the 85% PATH threshold are hard-coded; term dates are not configurable.
- Absence notes are marked "Excused" automatically; there is no teacher approval step.
- Notices and announcements to parents have no read receipts (staff notices do).
- Messaging has no school-hours limit, no moderation queue and no report button; students can send free-form messages to the school.
- The devices list is invented; "Sign Out" on a device only removes the row.
- Two-step, lockout, PIN reset and trust are stored in the browser and can be bypassed (see the audit).
- Past papers, career guidance and professional development are static sample content.
- Fee payments, the school subscription and receipts are simulated.

## 6.3 Placeholders and invented content

- "Demo High School", every person's name, every 876-555-xxxx number and every email address.
- Families attached to real schools (invented people, real school names).
- Domain `scholarhelm.jm` and `https://scholarhelm.jm/visit/demohigh` (not registered).
- `info@stevenscalesolutions.com` as the support address (owner-supplied; confirm it works).
- Data protection officer default: "Mrs. Paulette Henry (Principal)", dataprotection@demohigh.edu.jm, 876-555-0100.
- CPFSA contacts (owner-supplied; must be re-confirmed before real use).
- Fees: J$6,000 auxiliary fee; subscription J$50,000 setup and J$20,000 a month. These are the owner's demo prices, not confirmed commercial terms.
- "Sent to your phone at 7:00 am" (morning briefing) and "Sent every Friday at 4:00 pm" (weekly summary): nothing is scheduled or sent.
- "What ScholarHelm JA does behind the scenes" (encryption, daily backups, hosting, outside security testing, automatic updates) is a list of **commitments for launch**, marked "Launch"; none of it exists yet.
- Seeded vote counts, staff notice read receipts, visitor log entries, lost items, two "away" staff.
- Presentation-only text: "Prepared for Mr. Garfield James" on the tour page.
- No "lorem ipsum" was found.

## 6.4 Lost in the move to a new container

The Playwright test scripts (about 40 files), the video recording scripts, the text-to-speech setup and the earlier backup copies lived in a temporary folder of the previous session and were **not** committed, so they are gone. The app itself, the presentation videos (`school-connect/videos/`) and the school coordinate files (`school-connect/reference-data/`) are safe. The tests can be rewritten; their coverage is described in `../README.md`.
