# ScholarHelm JA design audit, Stage 1

Design polish v2, Stage 1. Prepared 8 December 2026 for Steven Scale Solutions.

**Scope.** This stage only looks and reports. No app screen, security rule, permission, database policy, server function, test or offline-cache code was changed. The only changes are:
- the restyled status page;
- a screen-capture script (`app/e2e/catalogue.spec.ts`, which runs only when `CATALOGUE=<folder>` is set, so the normal test run does not change);
- a script that builds the review file (`scripts/build-review-file.py`);
- the review file itself.

**How it was checked.**
- Every screen for every role was captured at phone size (390 × 844) with the demo data, and the screens were reviewed as contact sheets.
- The styles and components in `app/src` were read.
- Every colour pair was measured with the WCAG contrast formula.

**Review file (all screens, no sign-in):** `scholarhelm/docs/design/ScholarHelm-app-review-before.html`.
- It holds 93 screens and works offline in any browser.
- Use the Role and Screen menus at the top. Tick "Wide screen" to see the computer layout.
- Links inside a screen work. Buttons are switched off.

---

## 1. The 12 problems from the status page: where they appear in the app

| # | Problem | In the app? | Where |
|---|---|---|---|
| 1 | Manrope web font | **No** | The app already uses the phone's own system font (`--font-sans` in `styles.css`). The status page used Manrope; that is now fixed. |
| 2 | Heavy 800 headline at 48px | **Partly** | No 800 weight anywhere. Page titles are 24px **bold (700)** (`PageHeader` in `design/surfaces.tsx`), not 600. `font-bold` is used 10 times in total. |
| 3 | Yellow number tiles, oversized numbers | **Yes** | The stat tiles use 30px bold numbers: admin home (Present, Absent, Late, Registers "1 of 4"), Ministry home (Schools 1, Students counted 40), family attendance, Fees (the numbers overflow at phone width: "J$6,00…"), and Broadcast. The bright yellow #FED100 demo banner is on every screen. |
| 4 | Palette | **Yes** | Cool grey page (#F3F4F6), bright flag green (#006B2C), bright yellow (#FED100). This is close to the national flag, not an institution's palette. |
| 5 | Automatic dark mode | **No** | The app has no dark mode. |
| 6 | Route graphic numbered out of order | **No** | Not in the app. The status page now uses a plain list from 1 to 5. |
| 7 | Pill badges (99px corners) | **Yes** | `rounded-full` on the Badge component, the Toggle switch, the "This device" label (Devices), the registers-not-taken chips (admin home), and the bus status (`FamilyBus.tsx`). |
| 8 | Black numbered circles | **Partly** | No black circles. But the red notification count ("9+", "1") on the bell is a filled circle with a number. |
| 9 | Developer detail on owner screens | **Minor** | About shows a version string. Devices lists every test session with browser names. No branch or commit names. |
| 10 | Overstated readiness | **No** | The app makes no readiness claims. The status page wording is now fixed. |
| 11 | Phone layout: uneven tiles, small table text | **Yes** | The Fees tiles overflow. On the driver roster, "Running late" and "Route" wrap onto two lines. On driver home, "Check children on and off" wraps. Small text is 14px (`text-caption`), which is acceptable, and nothing is smaller. |
| 12 | Contrast failures | **No text failures** | Every text pair in the app passes AA (table in section 5). The hairline #D1D5DB on white is 1.47:1, which is fine for decoration but is also used as the only edge of some cards. |

**"Driver phone secret stored on the phone", in plain words.**
- When a driver signs in on their own phone, the app can remember that phone, so they don't need the six-digit code on every trip.
- It does this by keeping a long random secret in the phone's browser. The server keeps only a scrambled fingerprint of it (a one-way SHA-256 hash), never the secret itself.
- The secret ends after 30 days, and guesses are limited to 10 an hour. It is never kept on a computer marked "Shared computer". "Forget remembered phones" or "Sign out everywhere" cancels it.
- Misusing it would still need both the unlocked phone and the driver's password.
- The secret is not encrypted on the phone. The attorney is asked to confirm this is acceptable.

---

## 2A. Every screen, by role

There are 93 captured screens. Every one appears in the review file.

| Role | Screens |
|---|---|
| Sign-in (5) | Sign in (staff and parents) · Sign in (students) · Forgot password · Six-digit code · First-run welcome |
| Student (13) | Today · Timetable · Homework · Marks · Me · Notices · Notifications · Settings · Security · Devices · Help · Privacy · About |
| Parent (16) | Today · Attendance · Marks · Bus · Fees · Messages · Notices · Welfare · More · Notifications · Settings · Security · Devices · Help · Privacy · About |
| Teacher (18) | Today · Register · Register (one class) · Classes · Class detail · Timetable · Messages · Welfare · Fees · Notices · More · Notifications · Settings · Security · Devices · Help · Privacy · About |
| School admin (19) | Today · Attendance · Register · People · Fees · Fee detail · Messages · Alerts · Broadcast · Notices · School settings · More · Notifications · Settings · Security · Devices · Help · Privacy · About |
| Driver (11) | Today · Roster · Roster (one child) · More · Notifications · Settings · Security · Devices · Help · Privacy · About |
| Ministry viewer (11) | Today · Schools · Attendance (all schools) · More · Notifications · Settings · Security · Devices · Help · Privacy · About |

**Shared states.** The empty, offline, error and loading states come from `design/states.tsx`. They appear inside the screens above wherever the demo data is empty; for example, the Notifications screens for some roles.

**Printable documents: none exist yet.** There is no report card, attendance letter or notice for printing. These are new work for Stage 4 and will need new code (print styles, a print layout and a reference number). [Owner to fill in: which documents the pilot school needs first.]

---

## 2B. Generic or "AI-made" tells, screen by screen

Honest list. "All roles" means the shared shell and components.

**All roles**
- Bright yellow demo banner across the top. It reads as a warning tape, not as a calm "demo" label.
- A heavy black box appears around every page title when the screen opens. This is the keyboard-focus outline, triggered because the title is focused for screen readers. It is correct for accessibility, but it should be a quiet underline, not a 3px box.
- Red filled circle with a count on the bell.
- 12px rounded cards with drop shadows everywhere. This is the most common generic app look.
- Pill-shaped badges and toggles.
- Icons at mixed sizes (12 to 48px), with the default heavier stroke.
- Bold page titles (700).
- Off-grid spacing: 12px is used 133 times, plus 2, 6, 10 and 20px.

**Sign-in, forgot password, code**
- Deep green band with a big white card floating inside it.
- The slogan "Learn · Track · Achieve" is generic marketing copy.
- "Powered by Steven Scale Solutions" reads like a template footer.
- The brand mark has a rounded square, a gold dot and a coloured "JA". There is no crest slot.
- "Confirm it's you" is common app phrasing; "Enter your six-digit code" is plainer.

**First-run welcome**
- "Welcome, parent" uses the role word, not the person.

**Student: Today, Timetable, Homework, Marks, Me**
- Card stacks with a large icon in each. Dates are short ("Tue 8 Dec").
- The "Due tomorrow" label compares against a date built with `toISOString` (UTC), so after 7 pm Jamaica time it can name the wrong day. The same pattern is in `ministryShared.tsx` and `attendance/data.ts`. To be checked and fixed in Stage 3; it is a small code change, not only styling.

**Parent: Today**
- A very large red "53.3%" with "Below the school's 85% target" in red. This is alarming styling for a parent; it should be a plain figure with a calm note.

**Parent: Attendance**
- "Last 60 days" here, but "this term" on Today. The two screens disagree.

**Parent: Bus**
- A broken-image icon when the map tiles can't load (offline, or in the review file).
- A pill status.

**Parent: Fees** and **Admin: Fees**
- The tiles overflow at phone width.
- Money is not consistently shown as J$12,500.00.

**Parent: Marks, Messages, Notices, Welfare**
- Generic cards, with no hierarchy between the subject and the detail.

**Teacher: Register**
- The sticky save bar casts a heavy dialog shadow.
- The Present, Absent and Late buttons are good-sized; their colours come from the flag palette.

**Teacher: Classes, Timetable, Welfare**
- The welfare date field shows the US format "12/08/2026, 03:23 PM", because it uses the browser's own date input.

**School admin: Today**
- Stat tiles with filler values (Absent 0, Late 0).
- "1 of 4" in brown.
- On a wide screen, the "Registers not taken" card stretches across the page with little in it.
- Pill chips.

**School admin: People, Alerts, Broadcast, School settings**
- Broadcast repeats the tile pattern.
- The other screens are mostly plain forms, which is fine.

**Driver: Today and Roster**
- "Check children on and off" wraps onto two lines.
- The roster's "Running late" and "Route" buttons wrap.
- The roster date is raw: "2026-12-08".
- The main actions are 48px. The new specification asks for at least 64px.

**Ministry viewer: Today, Schools, Attendance**
- Tiles showing "Schools 1" and "Students counted 40". Single numbers in large boxes look like a dashboard template.

**Settings, Security, Devices**
- The Devices list shows every test session. This is not a style problem in real use, but the list needs a quieter layout.

**Help, Privacy, About**
- Plain text. Mostly fine. About shows a version string.

**Empty and error states**
- Centred with a 40px icon. This is the stock "empty state" pattern.
- The error wording ("You're offline.") is fine.

**Wording.** No emoji, no exclamation marks, and sentence case is used almost everywhere. This is already good.

---

## 2C. What the code actually uses today

**Font**
- The system font stack, with no download. Keep it.

**Type sizes (px, size/line height)**
- 14/20 caption, 16/24 body, 18/28 lead, 20/28, 24/32 title, 30/36 display, and 22/28 for driver text.
- Weights are 400, 500 (some labels), 600 and 700.
- Tabular numbers are used only in some places.

**Colours**
| Token | Value | Used for |
|---|---|---|
| ink | #111827 | Main text |
| ink-600 | #4B5563 | Secondary text |
| ink-500 | #6B7280 | Input borders |
| line | #D1D5DB | Hairlines |
| page | #F3F4F6 | Page background |
| white | #FFFFFF | Cards |
| helm | #006B2C | Primary buttons, links, selected tab |
| helm-dark | #00561F | Pressed |
| deep | #0B3D1E | Sign-in band |
| flag | #009B3A | Decoration |
| gold | #FED100 | Banner |
| gold-ink | #7A5C00 | Dark gold text |
| gold-50 | #FEF9E6 | Light gold background |
| danger | #B91C1C on #FDECEC | Errors |
| warn | #92400E on #FFF4E5 | Warnings |
| ok-50 | #E7F3EC | Success background |

**Shape and depth**
- Corners: 8px on controls, 12px on cards, and full pills on badges and toggles.
- Two shadows: a card shadow and a dialog shadow.

**Spacing**
- The Tailwind 4px scale, with 12px the most common gap. It is not on the 8-point grid.

**Icons**
- Lucide, at sizes 12 to 48px, with the default stroke of 2.

**Navigation**
- At most 5 bottom tabs on phones (drivers have 3, the Ministry 4).
- A side list on wide screens.
- The active tab has a green top rule and green text.

**Dates and money** (`lib/format.ts`)
- Short dates ("Tue 8 Dec"), with some raw ISO dates.
- Money is "J$" plus the amount, without a fixed format of two decimals.

**Not present**
- No dark mode, no web fonts, no print styles, no crest.

---

## 2D. Top 10 visual problems, ranked

1. **Card-and-shadow everything.** 12px rounded cards with shadows on every screen are the single biggest "template" tell. Use hairline-bordered 8px panels, or plain ruled sections.
2. **Stat tiles with large bold numbers** (admin, Ministry, fees, family attendance, broadcast). They overflow on phones and show filler zeros. Use a ruled table of plain tabular figures.
3. **The palette.** Flag green, bright yellow and cool grey. Move to the navy ink, warm paper and deep green tokens. Gold is for thin rules only.
4. **Bright yellow demo banner and red bell count.** They shout on every screen. Use a quiet info strip and a small dot or plain number.
5. **Heavy focus box around every page title.** It looks like a bug. Replace it with a calm focus style that still meets WCAG 2.2 focus visibility.
6. **Pills** on badges, toggles and chips. Use 6px corners, or coloured text with a small icon.
7. **Alarming red on the parent home** (the 53.3% figure). Use a plain figure and a calm note.
8. **Inconsistent dates.** Short, raw ISO, US format, and a possible wrong-day bug from `toISOString`. Use "Tuesday 8 December 2026" and 12-hour am/pm times everywhere.
9. **Driver buttons that wrap, and a 48px size.** Make the main actions at least 64px and keep labels short.
10. **Sign-in screen.** A generic slogan, a floating card on a green band, and "Powered by". Make it a calm school-branded page with a crest slot, [Owner to fill in: crest artwork].

Smaller issues: off-grid spacing, mixed icon sizes and strokes, bold titles, inconsistent money format, the wide-screen empty card stretch, and "Last 60 days" against "this term".

---

## 3. Contrast table for the proposed tokens

Measured with the WCAG 2.2 relative-luminance formula. AA needs 4.5:1 for normal text, and 3:1 for large text and for the edges of controls.

| Pair | Ratio | Result |
|---|---|---|
| text #14202E on paper #FAF8F3 | 15.51 | Pass |
| text #14202E on surface #FFFFFF | 16.46 | Pass |
| ink-900 #0F2A43 on surface | 14.66 | Pass |
| text-2 #4A5565 on surface | 7.56 | Pass |
| text-2 #4A5565 on surface-2 #F1EEE6 | 6.52 | Pass |
| text-3 #5F6B7A on surface | 5.43 | Pass |
| text-3 #5F6B7A on paper | 5.11 | Pass |
| text-3 #5F6B7A on surface-2 | 4.68 | Pass (lowest text pair) |
| green-700 #1F6B45 on surface (links) | 6.47 | Pass |
| white on green-700 (primary button) | 6.47 | Pass |
| white on ink-900 | 14.66 | Pass |
| success #1E7A46 on #E6F4EC | 4.71 | Pass |
| warning #7A4F00 on #FFF4D6 | 6.51 | Pass |
| error #B3261E on #FDECEA | 5.72 | Pass |
| info #1B3A5C on #E8EEF5 | 9.95 | Pass |
| focus ring ink-700 #1B3A5C on paper | 10.95 | Pass |
| **line-strong #B9B2A1 (as specified) on surface** | **2.11** | **Fails 3:1 for input borders** |
| line-strong #B9B2A1 on paper | 1.99 | Fails |
| **Proposed line-strong #8C8675 on surface** | 3.63 | Pass |
| Proposed #8C8675 on paper | 3.42 | Pass |
| Proposed #8C8675 on surface-2 | 3.13 | Pass |
| line #D9D4C7 on surface | 1.48 | Decoration only, never the only edge of a control |
| gold rule #C9A227 on paper | 2.28 | Decoration only (the title underline) |

---

## What changed in Stage 1

**Status page** (https://claude.ai/artifact/Ge265nrQ4Guk87zrxpKjuR)
- Restyled with the new tokens. The page is light only.
- It uses the system font: page title at 24/32 weight 600 with a 2px gold rule, and nothing smaller than 14px on phones.
- The key figures are a ruled table, not tiles.
- The route is a list numbered 1 to 5, with Done, Next, Blocked and Later shown on 6px corners.
- Developer detail is removed.
- It uses the honest headline.
- It includes the plain explanation of the driver phone secret.

**New files**
- The screen-capture script, the review-file builder, the "before" review file and this audit.

**Nothing else changed**
- No change to the app's screens, security, policies, tests or offline cache.

## Still open

- Stages 2 to 4, which wait for your "go".
- Printable documents don't exist yet (Stage 4, new code).
- Two code bugs found during the audit should be fixed during Stage 3. Both are display-only, and both need small code changes beyond styling:
  - the possible wrong-day date from `toISOString`;
  - the US-format welfare date field.

## Decisions for you

1. **Input border colour.** The specified `--line-strong` #B9B2A1 fails contrast for form fields. **Recommended:** use #8C8675 (passes on every background).
2. **Dark mode.** The app has none today. **Recommended:** keep it off (none) for now.
3. **Crest and school colours.** [Owner to fill in: crest artwork for Demo High School, or a plain placeholder]. Real school crests come only with real schools.
4. **Slogan.** Remove "Learn · Track · Achieve"? **Recommended:** remove it.
5. **Demo banner.** Change it from bright yellow to a quiet info strip ("Demo: invented data only")? **Recommended:** yes. It stays on every screen.
6. **Driver button height.** Raising the main actions to 64px makes the roster rows taller (fewer children visible without scrolling). **Recommended:** yes, for gloves and sunlight.
