# ScholarHelm JA: design guide (Stage 2)

To see it laid out, open `design-guide.html` in this folder in any browser.

## 1. Principles

1. **Plain and calm.** It should look like a trustworthy public service, not an advert:
   - no gradients, glass effects, glowing blobs or animated backgrounds;
   - no emoji in the interface;
   - no slogans on working screens.
2. **Say what it does.** Buttons are verbs ("Take register", "Send to parents"). Headings name the thing ("Homework due this week").
3. **Today first.** Every home screen opens with what matters today for that role.
4. **Never colour alone.** Every status also has an icon and a word, for example "Absent" with a cross icon on red.
5. **Big enough to tap.** Every control is at least 48 × 48 pixels; the driver app's main buttons are at least 72 pixels tall. The brief's minimum is 44.
6. **Built once, reused everywhere.** Components come from one shared folder (`app/src/design/`). No screen invents its own button.

## 2. Brand (kept from the current app and logo)

- **Name:** ScholarHelm JA, written exactly like that. "JA" may be set in gold on dark backgrounds only.
- **Tagline:** Learn · Track · Achieve. It is used only on the sign-in screen and the printed report header, never on working screens.
- **Logo:** the existing ScholarHelm poster crop (`../../../scholarhelm-handover/brand/`). For the app icon we need a clean square version with a plain background. [Owner to fill in: logo, crest and exact brand colours (if the current ones should change)]
- **Credit line** "Powered by Steven Scale Solutions" goes in the About screen and the footer of printed documents. The business is a sole trader, so never write "Limited" or "Ltd".

## 3. Colours

The brand colours are the Jamaican green, gold and black of the current app. The flag green (#009B3A) is too light for text on white (contrast 3.65:1, below the 4.5:1 rule). The app therefore uses a deeper "Helm green" for text and buttons, and keeps the flag green for decoration. Gold is never used for text on white (1.47:1); it is an accent behind dark text only.

| Token | Hex | Use | Contrast (measured) |
|---|---|---|---|
| `green-700` Helm green | **#006B2C** | Primary buttons, links, selected tab, focus on light | 6.69:1 on white |
| `green-800` | **#00561F** | Primary button pressed or hover | 8.93:1 on white |
| `green-900` Deep green | **#0B3D1E** | Top bar on the sign-in screen, printed report header | 12.35:1 with white text |
| `green-500` Flag green | **#009B3A** | Thin flag stripe, large icons, map route line (decoration only, never text) | 3.65:1 (decorative, and over 3:1 for large shapes) |
| `green-50` | **#E7F3EC** | Success and "present" backgrounds | Helm green text on it: 5.87:1 |
| `gold-400` Flag gold | **#FED100** | Accent: active-tab underline on dark, "Demo" badge background, highlight strip | Black text on it: 12.89:1 |
| `gold-700` Gold ink | **#7A5C00** | Gold-coloured text on white, if ever needed | 6.25:1 on white |
| `gold-50` | **#FEF9E6** | Soft highlight background | Ink text on it: 16.82:1 |
| `ink-900` Ink | **#111827** | Main text | 17.74:1 on white |
| `ink-600` | **#4B5563** | Secondary text, captions | 7.56:1 on white; 6.87:1 on grey-100 |
| `ink-500` | **#6B7280** | Input borders, dividers that must be seen | 4.83:1 on white |
| `grey-300` | **#D1D5DB** | Decorative hairlines only | n/a |
| `grey-100` | **#F3F4F6** | Page background behind cards | Ink text on it: 16.12:1 |
| `white` | **#FFFFFF** | Cards, inputs, dialogs | n/a |
| `red-700` Danger | **#B91C1C** | Errors, "Absent", SOS, destructive buttons | 6.47:1 on white |
| `red-50` | **#FDECEC** | Error and danger backgrounds | Danger text on it: 5.66:1 |
| `amber-800` Warning | **#92400E** | Warnings, "Late", "Watch" | 7.09:1 on white |
| `amber-50` | **#FFF4E5** | Warning backgrounds | Warning text on it: 6.52:1 |

- Contrast figures were calculated with the WCAG formula on 7 December 2026.
- Red and amber are only for warnings and problems. Navy and other colours are not used.

**High-contrast mode (required).** It switches to:
- black (#000000) text on white;
- black 2-pixel borders on every control and card;
- underlined links;
- buttons in black with white text;
- status colours kept, with their icon and word.

**Dark mode** is optional (the brief allows skipping it). I recommend leaving it until after the pilot.

## 4. Type

**One family: Inter.** It is free under the SIL Open Font Licence. One variable font file, Latin characters only, is about 50 KB (GUESS until measured). It is served from our own site, not from Google, so no visitor data goes to a third party. Numbers use tabular figures (`font-variant-numeric: tabular-nums`) so columns line up.

| Token | Size / line height | Weight | Use |
|---|---|---|---|
| `text-caption` | 14 / 20 px | 500 | Timestamps, table footnotes only (never body text) |
| `text-body` | **16 / 24 px** | 400 | All body text, inputs, lists (minimum body size) |
| `text-body-strong` | 16 / 24 px | 600 | Labels, list titles |
| `text-lead` | 18 / 28 px | 400 | Short intros, empty-state text |
| `text-title-sm` | 20 / 28 px | 600 | Card titles, dialog titles |
| `text-title` | 24 / 32 px | 700 | Screen titles |
| `text-display` | 30 / 36 px | 700 | Big numbers on home screens (attendance %, ETA) |
| `text-driver` | 22 / 28 px | 700 | Driver app button labels |

The "Large text" setting scales everything by 125% using `rem` units, never CSS `zoom`. Pinch-zoom is never disabled.

## 5. Spacing, shape and depth

- **8-point spacing:** 4 (icon gaps only), 8, 16, 24, 32, 48, 64 px. Screen side margins are 16 px on phones and 24 px on tablets and desktop. Cards have 16 px inside padding on phones and 24 px on desktop.
- **Corner radius:**
  - 8 px for buttons and inputs;
  - 12 px for cards and dialogs;
  - 999 px (pill) for badges only.
- **Shadows:**
  - one for cards (`0 1px 2px rgba(17,24,39,.08), 0 1px 3px rgba(17,24,39,.06)`);
  - one for dialogs and the bottom sheet (`0 10px 30px rgba(17,24,39,.18)`);
  - nothing else.
- **Borders:** 1 px `grey-300` around cards; 1 px `ink-500` around inputs (2 px Helm green when focused).
- **Focus ring:** 3 px `ink-900` outline with 2 px offset on every focusable element. It is always visible for keyboard users.

## 6. Icons

**Lucide** (ISC licence), 24 px in navigation and 20 px inline, 2 px stroke, in the current text colour. Important actions always have a text label next to the icon. An icon alone is allowed only where a text label is visible nearby, or for "close" with a screen-reader label.

Common icons:

| Meaning | Icon |
|---|---|
| Home | `house` |
| Timetable | `calendar` |
| Homework | `book-open` |
| Notices | `bell` |
| Messages | `message-square` |
| Bus | `bus` |
| Attendance | `clipboard-check` |
| Fees | `receipt` |
| Settings | `settings` |
| Help | `circle-help` |
| Present | `check` |
| Absent | `x` |
| Late | `clock` |
| Warning | `triangle-alert` |
| Offline | `wifi-off` |
| SOS | `siren` |
| Lock / confidential | `lock` |

## 7. Components (written once in `app/src/design/`)

| Component | Variants and rules |
|---|---|
| **Button** | `primary` (Helm green, white text), `secondary` (white, Helm green border and text), `danger` (red-700, white text), `ghost` (text only, for low-importance actions). Height 48 px (driver 72 px). Full width on phones for the main action. A loading state keeps the label and adds a small progress bar under it; the button never turns into a spinner. Disabled buttons explain why in text below. |
| **Input / Select / Textarea** | A label is always above the field, never a placeholder used as the label. Help text sits below. The error message is in red-700 with a warning icon and says how to fix it ("Enter a phone number like 876 555 0101"). Height 48 px. |
| **Card** | White, 12 px radius, card shadow, optional title row with one action. |
| **List row** | 56 px minimum, whole row tappable, with a chevron when it opens something. |
| **Table** | For staff on desktop. On phones it becomes stacked cards. The header is sticky; sort controls are buttons. |
| **Tabs** | Underline style; the selected tab has Helm green text and a 3 px underline. Up to 4 tabs; more use a select. |
| **Bottom tab bar (phones)** | At most **5** tabs per role, each with an icon and a label. The current tab is shown by Helm green, bold label and an indicator bar (not colour alone). |
| **Side menu (desktop, 1024 px and wider)** | The same items as the tab bar plus admin pages; the current page is highlighted. |
| **Dialog / bottom sheet** | Title, plain text, at most two buttons (the main action on the right on desktop and on top on phones). Destructive actions ask to confirm by naming the thing ("Delete homework 'Fractions sheet'?"). |
| **Alert / banner** | `info` (ink on grey-100), `success` (green-50), `warning` (amber-50), `error` (red-50), each with an icon and a title. The demo banner is ink on gold-400, at the top of every screen, saying "Demo data - not real". |
| **Badge** | Pill with icon and word: Present, Absent, Late, Excused, Pending, Approved, Paid, Overdue. |
| **Skeleton loader** | Grey-100 blocks shaped like the content, shown for up to 10 seconds. After that an error state with "Try again". No spinner-only screens. |
| **Empty state** | A Lucide icon, one line saying what will appear here, and the action that fills it ("No homework due. New homework from your teachers will show here."). |
| **Error state** | What happened in plain words, what to do next, and a "Try again" button. If offline: "You're offline. Showing what was saved at 7:42 am." |
| **Offline strip** | Ink on amber-50 at the top: "Offline - 3 changes will send when you're back online". |
| **Toast with Undo** | Bottom of the screen, 6 seconds, for reversible actions (for example "Marked absent - Undo"). |

## 8. Navigation per role (at most 5 tabs on phones)

| Role | Tabs |
|---|---|
| Student | Today · Timetable · Homework · Notices · Me |
| Parent | Today · Attendance · Bus · Messages · More (fees, reports, consent, settings) |
| Teacher | Today · Register · Classes · Messages · More (homework, marks, incidents, counselling if the capability is held) |
| School admin | Today · Attendance · People · Alerts · More (notices, broadcast, fees, settings, audit) |
| Driver | Route · Roster · Help (three only, very large) |
| Ministry | Overview · Attendance · Schools · Help |

- Every key task is within 3 taps of the home screen.
- The screen title always shows where you are.
- The back arrow and the phone's back button always return to the previous screen.
- The emergency broadcast is reachable from the admin's Today screen in 2 taps, plus a confirmation.

## 9. Writing style

- **Short and plain:**
  - one idea per sentence;
  - no jargon ("Sign in", not "Authenticate");
  - "you" and "your child".
- **Numbers:**
  - dates as "Mon 7 Dec";
  - times as "7:42 am";
  - money as "J$6,000.00".
  - All times are in Jamaica time.
- **Errors** blame the situation, never the person, and give the next step.
- **No invented facts** about law, the Ministry or school policy anywhere in the interface.
