# Island Lumber Company, Inc. · website

Marketing site for Island Lumber Company, the family-run lumber yard at 1 Polpis Road, Nantucket,
founded 1965. A pitch from Steven Scale Solutions to the owner.

Static, fast and accessible: plain HTML from templates, modern CSS, about 27 KB of JavaScript
(gzipped), and only the real photos and videos supplied for the project.

**Before launch, read [PLACEHOLDERS.md](PLACEHOLDERS.md):** files missing from the upload, the 15
owner notes still on the pages, consent for photos of people, and every fact to confirm.

---

## Pages

| URL | What's there |
|---|---|
| `/` | Hero with the seal drawing itself and the aisle video, proof strip, About and timeline, the nine-category product index, services, Pro Desk with the quote form, delivery, the pinned "Inside the store" scene, the seasonal banner, people, gallery with lightbox, merch rail, reviews, careers, visit (hours, phones, map) |
| `/products/` | All nine categories with full lists and brands |
| `/pro/` | Contractor desk: contact card and quote request form |
| `/careers/` | Benefits, how to apply, Equal Opportunity statement |
| `/404.html` | Not-found page (served automatically by Netlify, Vercel and most static hosts) |

## Run it

Needs Node 22 or newer.

```bash
npm install
```

```bash
npm run dev
```

The first `npm run dev` or `npm run build` processes the images (about 2 minutes for AVIF); later runs
skip files that are already done. Open http://localhost:5173.

```bash
npm run build
```

```bash
npm run preview
```

`npm run build` writes the deploy-ready site to `dist/` (already built and committed here).
`npm run preview` serves `dist/` at http://localhost:4173.

```bash
npm run standalone
```

Writes `standalone/island-lumber-{home,products,pro,careers}.html`: single-file copies of the built
pages with every photo, font, video and script embedded, so they open straight from disk or an email
attachment (keep the four in one folder; they link to each other). Use them to show the pitch; deploy
`dist/` for the real site (the single files carry one image size each and the home page is about 10 MB).

```bash
npm test
```

Vitest: opening hours (weekday, Saturday noon close, Sunday, both DST changes, holiday closures),
the seasonal banner (Nov 15 and Dec 24 boundaries, all in America/New_York), the quote form rules,
and a check that the CSS motion tokens match the JS ones. 38 tests.

## Deploy

Any static host. Upload `dist/`, or connect the repository and use:

| Setting | Value |
|---|---|
| Base directory | `island-lumber` |
| Build command | `npm run build` |
| Publish directory | `island-lumber/dist` |
| Node version | 22 |

`public/_headers` sets long cache lifetimes on Netlify for the hashed files in `/media` and `/assets`.
On other hosts, set `Cache-Control: public, max-age=31536000, immutable` for those two paths.
Then point `islandlumber.net` at the host and update `origin` in `site.config.js` if the domain differs.

To deploy without any photos of people (until consent is in): `SHOW_PEOPLE=false npm run build`.
That removes them from the pages and from `dist/` entirely.

## Configure

| What | Where |
|---|---|
| Photos of people on or off | `SHOW_PEOPLE` in `site.config.js` (default `true`), or the `SHOW_PEOPLE` environment variable |
| Quote form destination | `FORM_ENDPOINT` in `src/js/config.js`. A Formspree or Netlify Forms URL makes the form post there (with the file). Until then it opens an email to kevin@islandlumber.net. |
| Domain, phones, emails, map links, reviews and application links | `site.config.js` |
| Opening hours and holiday closures | `HOURS` and `CLOSURES` in `src/js/hours.js` |
| Seasonal banner dates | `src/js/season.js` |
| Product lists, services, reviews, staff, captions, alt text | `src/data/content.js` |
| Page titles and descriptions | `PAGES` in `vite.config.js` |

## How it is built

```
island-lumber/
├─ index.html, products/, pro/, careers/, 404.html   page entries (Nunjucks templates)
├─ site.config.js        SHOW_PEOPLE and site-wide settings
├─ vite.config.js        multi-page build; template, media and CSS-inlining plugins
├─ src/
│  ├─ media-source/      the supplied photos/, people/, video/ (posters: frame 0 of each clip)
│  ├─ media/             processed output (generated, not committed)
│  ├─ brand/             seal SVGs, island map, rope divider (generated)
│  ├─ data/              content.js, nantucket-coast.json (GSHHG shoreline)
│  ├─ templates/         layouts/, partials/, sections/, icons.js
│  ├─ css/               tokens, fonts, base, layout, motion, components/
│  └─ js/                main, motion-tokens, lenis, reveal, seal, lightbox, hours, season, form, ...
├─ public/               fonts, favicons, og-image.jpg, JSON-LD images, robots.txt, sitemap.xml
├─ scripts/              build-media.mjs, build-brand.mjs, build-fonts.py, extract-coastline.py
├─ tests/                Vitest
└─ qa/                   screenshots, Lighthouse, interaction tests, audit
```

**Images.** `scripts/build-media.mjs` (sharp) turns every source into AVIF, WebP and JPEG at 480, 768 and
1080 px (1600 and 2400 only for the 4928 px yard photo; never upscaled), strips EXIF/GPS/ICC metadata,
converts to sRGB and applies no filters. File names carry a content hash. Templates write `<picture>`
elements with width, height, real alt text and `loading="lazy"`, except the one LCP image per page,
which gets `fetchpriority="high"`. The hoodie photo was a phone screenshot with black rounded corners,
so 20 px is trimmed from each side; nothing else is cropped in the files.

**Video.** The two loops ship as supplied (H.264, silent, already streaming-ready). They play only on
screen, never with Save-Data, a slow connection or reduced motion (then they wait on the poster with
a play button), and each has a pause control. Only the hero video loads metadata up front; the others
use a lazy `<picture>` poster and `preload="none"`.

**Seal.** The supplied seal SVGs were not in the upload, so `scripts/build-brand.mjs` draws a stand-in
from the brief's description and real coastline data. See PLACEHOLDERS.md, section 1. Drop in the real
files and rebuild; the script picks them up. The same script makes the favicon set, the
apple-touch-icon, the 1200 x 630 Open Graph image (delivery-truck photo, seal and name), the JSON-LD
images, `robots.txt` and `sitemap.xml`.

**Type.** Newsreader (headlines and text, optical size axis), Archivo (labels, nav, buttons, expanded
width), IBM Plex Mono (hours, phones, numbers). Self-hosted Google Fonts files (latin), instanced by
`scripts/build-fonts.py` to the axis ranges the design uses: Newsreader 54 KB (weight 400, opsz 12-72),
Archivo 36 KB (weight 500-600, width 112-118 %), Plex Mono 15 KB. Two files are preloaded. Each has a
metric-matched local fallback (`size-adjust` and ascent/descent overrides computed from the real
fonts), so the swap moves nothing. To rebuild: `pip install fonttools brotli`, then `npm run fonts`.

**Motion.** Tokens live in `src/js/motion-tokens.js` and are mirrored in `src/css/tokens.css` (springs
become CSS `linear()` curves; a test keeps the two in sync). Scroll reveals, parallax, the timeline
line, the pinned store scene, the delivery photo settle and the footer seal use CSS scroll-driven
animations, with a `motion` `scroll()`/`inView()` fallback for browsers without them. Lenis smooths
the wheel on desktop only. Lightbox, menu sheet, disclosures, magnetic buttons and the seal draw-on use
`motion/mini` (WAAPI) springs on motion's single frame loop. Only `transform`, `opacity`,
`stroke-dashoffset` and (for the product lists, as the brief asks) `height` animate. With
`prefers-reduced-motion: reduce` there is no smooth scrolling, parallax, pinning, magnetism or
draw-on; reveals become a 150 ms fade.

**CSS and JS weight.** All CSS is inlined in each page (12.7 KB gzipped). JavaScript: 20.7 KB for
the page, plus the lightbox (3.7 KB) and the form (2.4 KB), each loaded only when needed.

## Quality checks

Run against the production build (`npm run build && npm run preview`, then in a second terminal):

```bash
npm run qa:audit
```

```bash
npm run qa:interactions
```

```bash
npm run qa:screens
```

```bash
npm run qa:lighthouse
```

- **Audit** (`qa/audit.txt`): no banned words, 0 em dashes, every image URL from the processed media,
  alt text on every image, one H1 and no skipped heading levels per page, unique titles and
  descriptions, canonical/Open Graph tags, valid JSON-LD without ratings or prices, WCAG AA contrast for
  every colour pair in use, rope motif three times, and the live list of owner notes.
- **Interactions** (32 checks in Chromium): live status pill, today's row, seal draw-on, video gating,
  seasonal banner, header rule, disclosures, lightbox (open, arrow keys, focus trap, Esc, focus
  return, click beside the photo), form validation and success, interactive map on click only, mobile
  menu sheet (inert page, Esc, focus return, anchor landing), and reduced motion.
- **Screenshots** (`qa/screenshots/`): above-the-fold and full-page for every page at 390, 768 and 1440,
  above-the-fold at 1920 and at 200 % zoom, a reduced-motion run, and the store scene, lightbox and menu
  states. Every capture also asserts no horizontal scroll, one H1, 44 px touch targets and no console
  errors (`qa/screenshots/checks.txt`). Full-page captures pin scroll reveals to their end state.
- **Lighthouse** (`qa/lighthouse/summary.md`): see below.

Lighthouse 13 on the production build. Mobile is Lighthouse's default (Moto G Power, simulated slow 4G,
4x CPU slowdown). Budgets from the brief: Performance 90+, LCP under 2.5 s, CLS 0, TBT under 150 ms,
INP under 200 ms.

| Page | Mobile: Perf / A11y / Best / SEO | Mobile LCP | Mobile TBT | Desktop: Perf / A11y / Best / SEO | Desktop LCP | CLS |
|---|---|---|---|---|---|---|
| Home | 99 / 100 / 100 / 100 | 1.08 s | 115 ms | 100 / 100 / 100 / 100 | 0.62 s | 0.000 |
| Products | 99 / 100 / 100 / 100 | 2.25 s | 29 ms | 100 / 100 / 100 / 100 | 0.49 s | 0.000 |
| Pro Desk | 100 / 100 / 100 / 100 | 0.83 s | 0 ms | 100 / 100 / 100 / 100 | 0.22 s | 0.000 |
| Careers | 99 / 100 / 100 / 100 | 2.18 s | 0 ms | 100 / 100 / 100 / 100 | 0.49 s | 0.000 |

INP, measured in a Lighthouse timespan with real taps on the home page (menu, product list, lightbox):
**120 ms**. Lab numbers move a little between runs (home mobile TBT has ranged from 20 to 115 ms).
Full table: `qa/lighthouse/summary.md`; reports for the home page are in `qa/lighthouse/`.

Not testable in this environment: VoiceOver and real iOS Safari or Android devices (the checks above
use Chromium with mobile emulation and the accessibility tree). Please give the menu, lightbox and
form a VoiceOver pass on an iPhone before launch.

## Credits

- Photos and video: Island Lumber Company.
- Fonts: Newsreader, Archivo, IBM Plex Mono (SIL Open Font License 1.1, licences in `public/fonts/`).
- Shoreline: GSHHG (Wessel and Smith, NOAA/SOEST), LGPL, via `basemap-data-hires` 2.0.0; extraction in `scripts/extract-coastline.py`.
- Libraries: Motion (MIT), Lenis (MIT), Vite, Vitest, sharp, Nunjucks, opentype.js.
- Site by Steven Scale Solutions.
