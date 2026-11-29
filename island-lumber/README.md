# Island Lumber Company, Inc. · website (v3)

Marketing site for Island Lumber Company, the family-run lumber yard at 1 Polpis Road, Nantucket,
founded 1965. A pitch from Steven Scale Solutions to the owner, built to the v3 "prestige" brief.

Five static pages, built with Vite from Nunjucks templates. GSAP (ScrollTrigger, SplitText,
DrawSVG, CustomEase, Draggable, Inertia) and Lenis drive the motion, and one shared WebGL2 canvas
draws the end-grain rings and the photo planes. The lightbox does its FLIP measurement itself. Only the real photos, the two image sequences and the
media supplied for the project are used, every photo graded through the house LUT.

**Before launch, read [PLACEHOLDERS.md](PLACEHOLDERS.md):** the owner checklist, consent for every
photo of a person, and the files from part 3 of the brief that have not arrived yet (the seal SVGs and
the merch renderings; the site uses stand-ins until then).

---

## Pages

| URL | What's there |
|---|---|
| `/` | Preloader (the seal draws, the yard is sawn open), hero on the 61 rings, the walk-in, Our Years (odometer), The Yard (horizontal index), Pro Desk with the quote form, Delivery ("Free."), the people, the seasonal block, Wear the yard (drag rail), reviews, careers, Visit (the island map) and the last line |
| `/products/` | "Every list, on one page." All nine categories with the full lists |
| `/pro/` | The Pro Desk at full length, with the quote form |
| `/careers/` | Careers |
| `/404.html` | "This board isn't in the yard." (served automatically by Netlify, Vercel and Cloudflare Pages) |

## Run it

Needs Node 22 or newer.

```bash
npm install
```

```bash
npm run dev
```

Opens on http://localhost:5173. The first `npm run dev` or `npm run build` grades and encodes the
media (a few minutes: AVIF is slow); later runs skip anything already done.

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

Run it after `npm run build` (it uses the graded media). Writes `standalone/island-lumber-home.html`:
the home page as one self-contained file (about 13 MB)
that opens straight from disk or an email attachment, with no server. Script, fonts, photos, the
sequence frames and the sound are all inside it; links to the other pages go to the same content on
the home page. Use it to show the site; deploy `dist/` for the real thing (the single file carries one
size of each image and the 540 x 960 sequence frames).

```bash
npm test
```

Vitest: the opening hours and live status (`src/js/hours.js`: weekdays, the Saturday noon close,
Sunday, both daylight-saving changes, visitors in other time zones, holiday closures) and the season
switch (`src/js/season.js`: every boundary date and the `?season=` override). 25 tests.

## Deploy (static)

Any static host serves `dist/` as it is. Either upload the folder (Netlify drag-and-drop,
`npx wrangler pages deploy dist`, `npx vercel deploy dist`), or connect the repository and use:

| Setting | Netlify | Vercel | Cloudflare Pages |
|---|---|---|---|
| Root / base directory | `island-lumber` | `island-lumber` | `island-lumber` |
| Build command | `npm run build` | `npm run build` | `npm run build` |
| Output / publish directory | `dist` | `dist` | `dist` |
| Node version | 22 (`NODE_VERSION=22`) | 22.x | 22 (`NODE_VERSION=22`) |

The build needs no browser: it grades the photos with `ffmpeg-static` and `sharp`, both installed by
`npm install`. To build without any photos of people (until consent is in), set the environment
variable `SHOW_PEOPLE=false` on the host.

**Caching.** File names under `/assets` and `/media` carry a content hash. `public/_headers` gives them
a one-year immutable cache on Netlify and Cloudflare Pages. On Vercel, add the same rule in
`vercel.json` (`Cache-Control: public, max-age=31536000, immutable` for `/assets/(.*)` and
`/media/(.*)`).

**Domain.** Point `islandlumber.net` at the host. If the final domain differs, change `origin` in
`site.config.js` and rebuild (canonical links, sitemap, Open Graph and JSON-LD use it).

## Switches

| Switch | What it does |
|---|---|
| `SHOW_PEOPLE=false npm run build` | Removes every photo of a person from the pages and from `dist/` (default: on, for the pitch) |
| `?review=1` | Marks every element still waiting for the owner with a small rust dot. For our review only |
| `?season=trees`, `?season=fall`, `?season=summer` | Shows that seasonal block regardless of the date. Without it: trees Nov 15 to Dec 24, fall Sep 1 to Nov 14, summer Apr 1 to Aug 31, nothing the rest of the year |
| `?mode=full`, `touch`, `lite`, `reduced` | Forces a motion tier (for testing; the fps watchdog stays off) |
| `?qa-hold=1000` | Freezes every animation 1000 ms into the preloader (used for the QA screenshots) |

**Motion tiers**, chosen before the first paint:

- `full`: pointer devices with a GPU. Lenis smooth scroll, WebGL rings and photo planes, cursor, pins.
- `touch`: phones and tablets. Native scroll, WebGL at a lower pixel ratio, native horizontal scrollers.
- `lite`: no usable GPU (checked at start-up), Save-Data or a slow connection, few cores, or the fps
  watchdog saw the median frame over 24 ms for two windows. Static rings image, CSS grain, no cursor.
- `reduced`: `prefers-reduced-motion`. No preloader animation, no smooth scroll, pins or scrubbing; the
  sequences become three stills with captions; all content stays.

## Configure

| What | Where |
|---|---|
| Copy, captions, alt text, product lists, reviews, staff | `src/data/content.js` (the brief's section 4, verbatim) |
| Domain, phones, emails, address, map links, social links, form endpoint | `site.config.js` |
| Quote form destination | `formEndpoint` in `site.config.js`. Empty: the form opens an email to kevin@islandlumber.net with every field |
| Opening hours and holiday closures | `HOURS` and `CLOSURES` in `src/js/hours.js` |
| Season dates | `src/js/season.js` |
| Colour grade | `media-source/grade/ilco-polpis-light.cube`, with per-photo tweaks in `scripts/grade.config.json` |

## How it is built

```
island-lumber/
├─ index.html, products/, pro/, careers/, 404.html   page entries (Nunjucks)
├─ site.config.js         SHOW_PEOPLE and the site facts
├─ vite.config.js         multi-page build: templates, media, the inline boot script and CSS
├─ media-source/          the supplied photos, people, videos, sequences, LUT, audio, map; rendered rings
├─ scripts/
│  ├─ grade.mjs           LUT grade and encode (photos, posters, rings, videos, sequences, audio)
│  ├─ build-brand.mjs     seal (stand-in until part 3), island map, favicons, OG image, robots, sitemap
│  ├─ render-rings.mjs    renders the rings shader to media-source/rings (only after shader changes)
│  └─ build-fonts.py      instances the variable fonts to the axes used
├─ src/
│  ├─ data/content.js     all copy
│  ├─ templates/          layouts, partials, sections
│  ├─ css/                tokens, fonts, base, layout, modes, components/
│  ├─ js/                 main.js and one module per moment; gl/ holds the WebGL layer
│  └─ media/              graded output (generated, not committed)
├─ public/                fonts, favicons, og-image.jpg, _headers, robots.txt, sitemap.xml
├─ tests/                 Vitest (hours, season)
└─ qa/                    audit, overflow, screenshots, videos, Lighthouse (scripts and results)
```

**Colour grade.** `scripts/grade.mjs` normalises each photo with sharp (sRGB, orientation, metadata
stripped), applies the 33-point LUT with ffmpeg's `lut3d` (plus the per-photo tweaks), then encodes
AVIF, WebP and JPEG at 480, 768 and 1080 px (1600 and 2400 for the one 4928 px photo; never
upscaled). Both video loops are re-encoded through the same LUT (H.264 and VP9), and their posters are
frame 0, graded. The sequence frames arrived graded and are copied as they are.

**WebGL.** One fixed canvas behind the page, on GSAP's ticker, drawing only when something changes.
The rings shader follows the brief's formula (61 rings, warped toward a seven-lobed pith); the plane
shader mirrors every `<img data-gl>` (each image keeps its DOM box) with the velocity bend, the liquid
lens, the end-grain reveal, the time-of-day warmth, grain and vignette. It is raw WebGL2 rather than
three.js: three's renderer alone is 114 KB gzipped, and with GSAP's plugins that breaks the 160 KB
JavaScript budget before any site code. The canvas is `aria-hidden` and every image it draws is also
in the DOM.

**Weight.** JavaScript: 71 KB gzipped on first load, plus the drag rail (15 KB), the WebGL layer
(5 KB), the lightbox (2 KB) and the form (1 KB), each loaded when needed. CSS: 10 KB gzipped, inlined
in each page. Fonts: Newsreader roman and IBM Plex Mono preloaded; Newsreader italic loads after the
first paint.

## Quality checks

Run against the production build (`npm run build`, then `npm run preview` in a second terminal). The
browser checks use Playwright with its Chromium (`npm i -D playwright`, then
`npx playwright install chromium`; not needed for building).

| Command | Output |
|---|---|
| `npm run qa:audit -- http://localhost:4173 path/to/brief.txt` | `qa/audit.txt`: copy against the brief's section 4, banned words, em dashes, owner notes, headings, alt text, graded media, contrast |
| `npm run qa:overflow` | `qa/overflow.txt`: no horizontal overflow at 360, 390, 768, 1024, 1440 and 1920 px; 44 px touch targets |
| `npm run qa:shots` | `qa/screenshots/{normal,reduced,nogl}/`: the moments listed in the brief at 1440 x 900 and 390 x 844 |
| `npm run qa:video` | `qa/video/`: full scroll-throughs, desktop 1440 x 900 and mobile 390 x 844 |
| `npm run qa:lighthouse` | `qa/lighthouse/summary.md` and one report per page and form factor, plus an interaction run for INP |

The screenshots and videos show overlay scrollbars (as on macOS and phones). The page reserves the
scrollbar's space (`scrollbar-gutter: stable`) so locking the scroll never shifts the layout; headless
Chromium hides the scrollbar but would leave that strip empty, so the QA scripts switch it off.
