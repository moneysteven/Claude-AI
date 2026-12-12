# ScholarHelm JA (rebuild v11)

Demo build. All names and data are invented. No real student, parent, staff or visitor data may go in until the attorney has reviewed the privacy notice, consent forms and data-sharing terms.

This folder is the rebuild from the v11 brief. It is separate from the rest of this repository, which it does not touch.

## Stage 0: what is here

- **The design-system page** (`#/design`): colours with their contrast ratios, the five type sizes, spacing, radii and shadows, every icon used, every component, every state, the four chart kinds, and the six mockup screens beside their mockups, in light and dark mode.
- **The six mockup screens** as real components: Sign In, Parent Today, Child detail, Bus, Teacher Register and Admin Today.
- **A working demo of every role** (your request of 11 December 2026): sign in with an invented account, then use the parent, student, teacher, admin and driver apps and every More tool. Everything is SIMULATED and stays on the phone; see `DECISIONS.md`, decision 4.
- **Proposals waiting for a yes:** the five Ministry viewer screens (demo totals only).
- **A static export** of the design page: `design/scholarhelm-design-system.html`. One file that opens from disk with no server and no network.

Stack: Preact 11, TypeScript, Vite. Web only for now; there are no android or ios folders yet.

## Running it

You need Node 22.12 or later.

```bash
npm install
```

```bash
npm run dev
```

Then open the address Vite prints, for example `http://localhost:5173/#/design`.

## Routes

| Address | What it shows |
| --- | --- |
| `#/` | Sign In |
| `#/s/<id>` | One screen. The six mockups: `signin`, `parent-today`, `child-detail`, `parent-bus`, `teacher-register`, `admin-today`. The rest of each role's app: `parent-children`, `child-aaliyah`, `parent-messages`, `parent-more`, `parent-settings`, `student-today`, `student-timetable`, `student-work`, `student-grades`, `student-bus`, `student-more`, `student-settings`, `teacher-classes`, `teacher-marks`, `teacher-messages`, `teacher-more`, `teacher-settings`, `admin-people`, `admin-transport`, `admin-notices`, `admin-more`, `admin-settings`, `driver`, `driver-settings`, and each role's notifications (`parent-notifications`, `student-notifications`, `teacher-notifications`, `admin-notifications`, `driver-notifications`). The Ministry proposal: `ministry-overview`, `ministry-attendance`, `ministry-transport`, `ministry-safety`, `ministry-reports`. The full list is `src/screens/registry.tsx`. |
| `#/t/<id>` | One tool from a More list, for example `#/t/fees`. The lists are `src/tools/tools.tsx` and, for the tools that connect the roles, `src/tools/platform.tsx`. |
| `#/p/<id>` | One student's record for staff, for example `#/p/stu-10b-kemar-campbell`. |
| `#/m/<id>` | One message conversation, for example `#/m/th-reid`. |
| `#/design` | The design-system page |

Add `?theme=light` or `?theme=dark` to force a mode, for example `#/s/admin-today?theme=dark`. Add `?chrome=1` to draw the preview status bar used in the comparisons.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the development server. |
| `npm run build` | Type-checks, then builds the app into `dist/`. |
| `npm run typecheck` | Type-checks only. |
| `npm test` | Runs the unit tests (tokens and contrast, no stray values in CSS, date and money formats, every headline against its rows, the PIN and secrets search, escaping). |
| `npm run export:design` | Builds the single-file design page into `dist-export/` and copies it to `design/scholarhelm-design-system.html`. |
| `npm run export:app` | Builds the app alone as one file, `dist-app/scholarhelm-app.html`, without the design page or its mockup images. It opens on Sign In, so the intro plays. This is the file behind the app link. |
| `npm run search:build` | After `build` and `export:design`: searches the built files for demo PINs, PIN keys, browser storage, private keys, tokens and passwords. |
| `npm run shots -- http://localhost:5199/` | With the dev server running on that address: screenshots of every screen at 390×844 in light and dark mode, the side-by-side comparisons with the mockups, the laptop-size screens at 1280×800, and the full design page. |
| `npm run a11y -- http://localhost:5199/` | With the dev server running: axe-core (WCAG 2.2 AA tags) on every route at 390×844 and 1280×800, light and dark. Fails on any violation. |

The two browser scripts use the Playwright and Chromium that come with the build machine. They are not installed by `npm install`.

## Where things live

| Path | What it holds |
| --- | --- |
| `src/design/tokens.ts` | The only place colours, type, spacing, sizes, radii, shadows, chart sizes, motion and the GUESS defaults are set. CSS reads them as custom properties. |
| `src/design/` | The design-system page, its styles and its notes (differences from each mockup, the REAL / SIMULATED / NOT AVAILABLE list, the owner's questions). |
| `src/screens/` | The screens. `registry.tsx` lists them. |
| `src/components/` | Buttons, chips, lists, rows, the sheet, the switch, the register control, the tab bar and the other shared parts. |
| `src/charts/` | The ring, line, bar and progress charts, each with a text summary and a table view. |
| `src/lib/views.ts` | Works out every figure a screen shows from the demo rows. |
| `src/lib/demo/` | The invented demo data, and the Ministry totals built from it. |
| `src/lib/school.ts` | The demo school as one connected system: who is told about what (notifications), homework, notes, notices, exams, attendance history, feedback, report cards, timetables, terms, staff and the bus. |
| `src/lib/store.ts`, `src/lib/session.ts` | What the demo accounts did this visit (in memory only), and who is signed in. |
| `design/mockups/` | The six approved mockups. |
| `design/screens/`, `design/compare/`, `design/wide/` | Screenshots from `npm run shots`. |
| `tests/unit/` | The unit tests. |
| `scripts/` | Screenshots, the accessibility check, the single-file export and the build search. |
| `LAUNCH.md` | The launch-readiness checklist, updated at the end of every stage. |
| `DECISIONS.md` | Your decisions that change the brief, dated, so later stages follow them. |

## Fonts

The app downloads no fonts. It uses the phone's own system font. The build machine has no iPhone font, so screenshots use Inter as the stand-in, the same font the mockups were drawn with.
