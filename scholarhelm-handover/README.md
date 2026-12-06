# ScholarHelm JA: complete handover

ScholarHelm JA is a school app demo for Jamaican schools, built for Steven Scale Solutions. It covers six sign-in roles: parent, student, teacher (with Dean of Discipline and Guidance Counsellor), bus driver, school admin or principal, and gate security. **It is a single-file browser demo with fake data and no server. It is not secure and must not hold real data.** See `docs/STAGE-1-AUDIT.md`.

Handover date: 6 December 2026. Source: the live version of https://claude.ai/artifact/Qp3q9fkt4WGpUPNHfm6YsM, published 3 November 2026.

## What is in this folder

| Path | What it is |
|---|---|
| `source/ScholarHelm-JA.html` | **The complete app, unchanged**: one 8.8 MB HTML file (10,358 lines) with all HTML, CSS, JavaScript, embedded map data and images. Open it in any modern browser. |
| `source/parts/01…19` | The same file split into 19 numbered parts, nothing removed: 01 head and icons, 02 styles, 03 body shell, 04 to 09 embedded JSON data (school directory, Jamaica outline, highways, roads, street labels, bus routes), 10 to 18 the app script in 1,000-line parts, 19 the closing tags. |
| `source/rebuild-from-parts.sh` | Joins the parts and proves they rebuild the original byte for byte (`./rebuild-from-parts.sh`). |
| `source/SHA256SUMS` | Checksums of the full file and every part. |
| `source/build-role-versions.py` | Makes the six single-role versions (each is the same file with `ROLE_LOCK` set). |
| `source/tour-page/index.html` | The presentation player page (plays four video parts with chapters). The videos are in `../school-connect/videos/`. |
| `brand/` | App icon (384 px), favicon (180 px) and the full poster recovered from the video. |
| `docs/01-roles-and-sign-in.md` | Every role, how it signs in, every demo ID, PIN, phone and email. |
| `docs/02-screens-buttons-forms.md` | Every screen, tab, button and form, by role. |
| `docs/03-features.md` | Every feature and how real it is (works locally, simulated, AI, static). |
| `docs/04-data-and-storage.md` | Where data lives, every local storage key, real versus sample data. |
| `docs/05-design-and-brand.md` | Name, logo, every colour (hex) and font. |
| `docs/06-known-bugs-unfinished-placeholders.md` | Known bugs, unfinished parts and placeholders. |
| `docs/STAGE-1-AUDIT.md` | The Stage 1 audit requested in the launch brief (sections A to H, security severities, top 10, plan). |
| `docs/APPENDIX-A-actions.md` | All 349 button and action types and the code each runs (generated). |
| `docs/APPENDIX-B-forms.md` | All 64 forms and their handlers (generated). |
| `docs/APPENDIX-C-screen-text.md` | Every heading, button, tile and label in all 171 screen functions (generated). |
| `tests/audit-impersonation.js`, `tests/audit-xss-probe.js` | The two security tests run for the audit (Playwright). |

## How to run the demo

1. Open `source/ScholarHelm-JA.html` in Chrome, Edge, Safari or Firefox. No build step and no server are needed.
2. Pick a role and sign in with the demo details in `docs/01-roles-and-sign-in.md`. The quickest are:
   - parent `876-555-0101` (code shown on screen);
   - teacher `DHS-11B` with PIN `2468`;
   - principal `ADM-DHS-01` with PIN `9753` (code shown on screen);
   - gate security `GATE-DHS-01` with PIN `1470`.
3. Outside claude.ai these features are switched off, and the app falls back without errors:
   - the AI features;
   - the shared cloud record;
   - the download confirmation.

To run the audit tests: `npm install playwright` (or use an existing install), then `node tests/audit-impersonation.js` and `node tests/audit-xss-probe.js`.

## How the code is organised

The file has no build system or framework. The script (`app.js` in these docs: HTML lines 1472 to 10356) is one large closure:
- **State:** one object `S`, built by `freshState()` (app.js line 532), holds the whole demo school.
- **Rendering:** `render()` redraws the current tab by calling `views[S.tab]()`, which returns HTML strings.
- **Tools:** each tool is a function named `xxxHtml()`, opened in a panel by `openTool(kind)` and listed in `toolHtml()` (line 3242).
- **Events:** delegated `click`, `change`, `input` and `submit` listeners on `document` read `data-*` attributes (Appendix A) and form ids (Appendix B).
- **Roles and tabs:** `ROLES` (line 1499); `tabsFor()` decides each role's tabs.
- **Escaping:** `esc()` escapes text inserted into HTML.
- **Time:** dates use Jamaica time (`TZ = "America/Jamaica"`, with `jmISO`, `todayISO` and `jmMins`), except `todayWd()` (bug B6).
- **claude.ai capabilities:**
  - `sample`: AI;
  - `db`: shared activity record;
  - `downloads`: file saves.

  All are optional and checked for `null`.

## Related code elsewhere in this repository

- `school-connect/`: an **earlier, separate prototype** called "School Connect" (Node.js, Express, EJS pages) with parent SMS/WhatsApp alerts, an SBA tracker and live bus tracking with a door QR scanner. It is not the current app and was not audited here.
- `school-connect/reference-data/`: confirmed coordinates of real Jamaican schools by parish, used to build the `CONFIRMED` list in the app.
- `school-connect/videos/`: the 19-minute presentation video (HD 59 MB and small 31 MB).
- The repository root holds an unrelated hardware store site.

## Not included, and why

- **The original poster image** (768×1360) uploaded in the chat is not on disk any more; `brand/scholarhelm-poster-from-video.jpg` is a lower-resolution copy taken from the video.
- **The previous test suite** (37 Playwright scripts covering sign-in, every tool panel, layout overflow in light and dark mode, offline, Face ID, gate, games and more) and **the video and voiceover scripts** were kept in a temporary folder that was cleared when the session moved to a new container. They were never committed. They can be rewritten; the rebuild in Stage 3 onwards will have its own test suite.
- **Six single-role artifact links** exist on claude.ai (parent, student, teacher, driver, admin, gate). They are generated from the main file, and five of them are one version behind (see bug B2).
