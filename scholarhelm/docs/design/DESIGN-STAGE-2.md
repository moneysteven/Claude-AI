# ScholarHelm JA design polish v2, Stage 2: tokens, contrast and components

Prepared 8 December 2026 for Steven Scale Solutions.

**Scope.** This stage adds the new design system **next to** the current one. No screen uses it yet, so the app looks and behaves exactly as before. Stage 3 moves the screens over one role at a time. After that, the old components are deleted.

**Not changed:** security rules, permissions, database policies, server functions, existing tests, and the offline saved-copy code.

**What to look at:** `scholarhelm/docs/design/ScholarHelm-components-stage-2.html`
- It opens in any browser with no sign-in and no internet.
- It shows every component with invented demo data.
- It has working switches for "Larger text" and "High contrast".
- Narrow the window to see the phone layout.

## Decisions taken (the recommended options from Stage 1)

| Decision | Taken |
|---|---|
| Input border colour | `--line-strong` is **#8C8675**, not the brief's #B9B2A1 (which fails 3:1) |
| Dark mode | None |
| Crest | Placeholder slot: [Owner to fill in: crest artwork, or keep plain] |
| Slogan "Learn · Track · Achieve" | To be removed in Stage 3 (sign-in and the opening screen) |
| Demo banner | Quiet blue strip "Demo. Invented data only." (`DemoStrip`) |
| Driver main buttons | 72 px high (the brief asks for at least 64 px) |

You can still change any of these. Say which, and Stage 3 will follow it.

## Files

### New
| File | What it is |
|---|---|
| `app/src/design/tokens.css` | The tokens file: every colour (the brief's names, as CSS variables), the type scale, corners, the single shadow, motion times, high-contrast overrides, and the base rules for v2 screens (focus ring, link colour, icon stroke 1.75) |
| `app/src/design/v2/controls.tsx` | Buttons (primary, secondary, danger, text; normal 48 px and driver 72 px; busy bar), ButtonLink, TextField (label above, "Required", help, error with icon when leaving the field), PasswordField, SelectField, TextArea, Toggle (On/Off word, 6 px corners) |
| `app/src/design/v2/surfaces.tsx` | PageTitle (24/32, weight 600, 2 px gold rule), Section, Panel (8 px, hairline, no shadow), Notice (four meaning colours, icon and word), DemoStrip, StatusBadge (icon, word, tint, 6 px), FigureList (ruled figures in place of tiles), KeyFigure (32/40, once per screen), DataTable (sticky header, sorting, numbers right-aligned, stacked rows on phones), Row and RowList, Dialog (safe choice on the left) |
| `app/src/design/v2/feedback.tsx` | SkeletonRows, Empty (one sentence and an optional action, no illustration), LoadError (what happened and what to do), ToastHost and useToast (bottom of the screen, read by screen readers, 7 seconds) |
| `app/src/design/v2/index.ts` | One place to import them from |
| `app/src/design/v2/Specimen.tsx`, `specimen-main.tsx`, `app/specimen.html`, `app/vite.specimen.config.ts` | The component sheet. It is built separately (`npm run build:sheet`) and never goes into the app or onto phones |
| `scripts/inline-sheet.mjs` | Turns the built sheet into one self-contained HTML file |
| `app/src/design/__tests__/contrast.test.ts` | Calculates 31 colour pairs from `tokens.css` with the WCAG formula. The test run now fails if anyone changes a token to a failing colour |
| `app/src/lib/format.test.ts` | Tests for the new date, time, money and reference formats |

### Changed
| File | Change |
|---|---|
| `app/src/styles.css` | Imports `tokens.css`. The "switch off Tailwind's palette" line moved into `tokens.css`. No colour or size of the current app changed |
| `app/src/lib/format.ts` | New, additional functions (nothing existing changed): `formatDate` "8 December 2026", `formatDateLong` "Tuesday 8 December 2026", `formatDateTime` "8 December 2026, 3:23 pm", `dayKeyJm` (the Jamaica calendar day, to replace `toISOString().slice(0, 10)` in Stage 3), `formatReference` "SH-2027-T1-000123" |
| `app/package.json` | The `build:sheet` script |
| `app/.gitignore` | `dist-sheet` |

## The tokens

### Colours
These are the brief's names, defined once in `tokens.css`.

| Token | Value | Tailwind name | Use |
|---|---|---|---|
| `--ink-900` | #0F2A43 | `ink-900` | Headings, top bar |
| `--ink-700` | #1B3A5C | `ink-700` | Selected states, focus ring |
| `--text` | #14202E | `fg` | Body text |
| `--text-2` | #4A5565 | `fg-2` | Secondary text |
| `--text-3` | #5F6B7A | `fg-3` | Hints, captions |
| `--paper` | #FAF8F3 | `paper` | Page background |
| `--surface` | #FFFFFF | `surface` | Panels, tables, forms |
| `--surface-2` | #F1EEE6 | `surface-2` | Table headers, quiet panels |
| `--line` | #D9D4C7 | `rule` | Hairlines (decoration only) |
| `--line-strong` | **#8C8675** | `rule-strong` | Input borders |
| `--green-700` | #1F6B45 | `green-700` | The one action colour |
| `--green-800` | #185636 | `green-800` | Pressed state (added; the brief has no pressed colour) |
| `--green-050` | #E6F1EA | `green-050` | Selected rows |
| `--gold-500` | #C9A227 | `gold-500` | Rules only |
| success | #1E7A46 on #E6F4EC | `success`, `success-bg` | |
| warning | #7A4F00 on #FFF4D6 | `warning`, `warning-bg` | |
| error | #B3261E on #FDECEA | `error`, `error-bg` | |
| info | #1B3A5C on #E8EEF5 | `info`, `info-bg` | |

The Tailwind names for text are `fg`, `fg-2` and `fg-3`, not `text`, so that a class reads `text-fg-2` rather than `text-text-2`. Hairlines are `rule`, because `line` is still used by the current screens.

### Type
These are size / line height in px. Weights are 400 and 600 only.

| Class | Size | Use |
|---|---|---|
| `text-cap` | 12/16 | Captions |
| `text-sec` | 14/20 | Secondary text |
| `text-body` | 16/24 | Body text |
| `text-intro` | 18/26 | Lead text |
| `text-section` | 20/28 | Section titles |
| `text-heading` | 24/32 | Page title |
| `text-figure` | 32/40 | One key figure only |

Tabular numbers are on for the whole page.

### Spacing, shape and depth
- **Spacing:** 4, 8, 16, 24, 32 and 48 only. In Tailwind steps that is 1, 2, 4, 6, 8 and 12.
- **Corners:** `rounded-ctl` is 6 px (controls) and `rounded-box` is 8 px (panels and dialogs).
- **Shadow:** `shadow-float` is the one shadow, used only for dialogs, messages and the bottom bar.

### Motion and focus
- **Motion:** 150 ms colour changes with ease-out. Reduce motion already switches all motion off (existing rule).
- **Focus:** 2 px `--ink-700` ring with a 2 px offset. Page titles show no box when focused for screen readers, because they are not in the tab order. This fixes the heavy black box from the Stage 1 audit.

## Contrast table

Every pair below is calculated with the WCAG 2.2 formula by `contrast.test.ts`, which runs with `npm test`.

| Pair | Ratio | Needs | Result |
|---|---|---|---|
| text on paper | 15.51 | 4.5 | Pass |
| text on surface | 16.46 | 4.5 | Pass |
| text on surface-2 | 14.20 | 4.5 | Pass |
| ink-900 on paper | 13.81 | 4.5 | Pass |
| ink-900 on surface | 14.66 | 4.5 | Pass |
| text-2 on paper | 7.12 | 4.5 | Pass |
| text-2 on surface | 7.56 | 4.5 | Pass |
| text-2 on surface-2 (table headers) | 6.52 | 4.5 | Pass |
| text-3 on paper | 5.11 | 4.5 | Pass |
| text-3 on surface | 5.43 | 4.5 | Pass |
| text-3 on surface-2 | 4.68 | 4.5 | Pass (lowest text pair) |
| green-700 on paper (links) | 6.09 | 4.5 | Pass |
| green-700 on surface | 6.47 | 4.5 | Pass |
| green-700 on green-050 | 5.58 | 4.5 | Pass |
| text on green-050 | 14.21 | 4.5 | Pass |
| success on its tint | 4.71 | 4.5 | Pass |
| warning on its tint | 6.51 | 4.5 | Pass |
| error on its tint | 5.72 | 4.5 | Pass |
| info on its tint | 9.95 | 4.5 | Pass |
| text on error tint | 14.39 | 4.5 | Pass |
| error on surface (field errors) | 6.54 | 4.5 | Pass |
| white on green-700 (primary button) | 6.47 | 4.5 | Pass |
| white on green-800 (pressed) | 8.67 | 4.5 | Pass |
| white on error (danger button) | 6.54 | 4.5 | Pass |
| white on ink-900 | 14.66 | 4.5 | Pass |
| line-strong #8C8675 on surface (input border) | 3.63 | 3.0 | Pass |
| line-strong on paper | 3.42 | 3.0 | Pass |
| line-strong on surface-2 | 3.13 | 3.0 | Pass |
| ink-700 focus ring on paper | 10.95 | 3.0 | Pass |
| ink-700 focus ring on surface | 11.63 | 3.0 | Pass |
| green-700 button edge on paper | 6.09 | 3.0 | Pass |
| *Brief's line-strong #B9B2A1 on surface* | *2.11* | *3.0* | *Fails, so replaced* |
| line #D9D4C7 on surface | 1.48 | n/a | Decoration only; never the only edge of a control |
| gold-500 on paper | 2.28 | n/a | Decoration only (title rule); never text |

## Checks run in Stage 2

| Check | Result |
|---|---|
| Unit tests (`npm test`) | 96 passed. The 63 existing tests plus 33 new ones (28 contrast tests covering 31 colour pairs, and 5 format tests) |
| Type check | No errors |
| Component sheet, automated accessibility check (axe, WCAG 2.2 AA rules) at 390 px and 1280 px | 0 violations |
| Component sheet in a browser | No sideways scrolling at 390 px. No errors. No outside requests. The confirm dialog, the message (it appears and is read out) and the phone-field error on leaving the field all work |
| App build | Builds. Phone code unchanged at 247.09 kB (74.18 kB compressed). Stylesheet grew from 26.15 kB to 32.17 kB (5.89 to 7.06 kB compressed), because the new components' styles are already included. In Stage 3, the old styles are removed as screens move over |
| Browser tests (end to end), after reloading the demo data | 43 passed, 0 failed (22 skipped: the 14 that were skipped before, plus the 8 screen-capture steps, which only run when asked) |

## Still open
- **Stage 3:** move the screens over, in this order: driver, teacher, parent, student, admin, Ministry. The shared top bar, bottom bar and sign-in move with the driver.
- **Two small code fixes, planned for Stage 3:**
  - Replace `toISOString().slice(0, 10)` with `dayKeyJm()` in `Homework.tsx`, `ministryShared.tsx` and `attendance/data.ts`.
  - Show the welfare date as "8 December 2026, 3:23 pm" next to the browser's date field.
  - Both are display-only and change no data rules.
- **Stage 4:** printable documents, the checklist, all tests, bundle size and Lighthouse.
