# Build report: Island Lumber v3 ("prestige" brief)

What was built for each signature moment, what could not be built exactly to spec and why, the file
tree, the measured scores and where every QA file is. Owner items, consent and the files still
missing from the upload are in [PLACEHOLDERS.md](PLACEHOLDERS.md); how to run, build and deploy is in
[README.md](README.md).

## Signature moments (section 3)

| | Moment | What it does now |
|---|---|---|
| 3.1 | Preloader: the seal draws, the yard is sawn open | Fixed `#preloader`, two cream halves clipped at 50 %; the seal (38vmin, 62vmin on touch) is one SVG symbol used in both halves, so one animation draws both and it splits cleanly. DrawSVG draws the four rope rules (staggered), the island and a mask that brings the fills in along the rope; the stars pop. The Plex Mono counter runs 1965 → 2026 on real load progress (fonts, hero, the first walk-in frames, WebGL, the pinned sections); "Nantucket, since 1965." bottom-left. The kerf line cuts across, sawdust flies, the halves part on `CustomEase "saw"` (1.1 s) with fibrous, seeded cut edges, and the hero opens 1.12 → 1.00. A repeat visit in the same session skips the draw; reduced motion shows the seal still for 400 ms, then fades. **Uses a stand-in seal** until the part 3 SVGs arrive. |
| 3.2 | Hero: sixty-one rings | A WebGL fragment shader on the brief's formula: 61 rings to the farthest corner, fbm warp plus the seven-lobed term near the pith, grain. Pointer devices: the year reader follows the cursor (lerp 0.15) and reads the ring under it as a year (1965 at the pith to 2026 at the edge), computed on the CPU from the same formula. Touch: tap ripples and the "Touch the grain." hint. After 8 s idle the rings breathe (time x2 for 3 s). Lite and reduced: the same shader rendered once, graded, as an image. |
| 3.3 | One canvas, many planes | One fixed WebGL2 canvas behind the page on `gsap.ticker`. Every `<img data-gl>` keeps its DOM box (opacity 0) and is drawn as a plane with the scroll-velocity bend (`sin(uv.x·π)·vel·0.12`, clamped), the liquid lens under the pointer (radius 0.22, strength 0.035, 0.6 px chromatic split), a 12-ring end-grain reveal on entry (1.4 s), the time-of-day warmth, grain at 24 fps and the vignette. Draws only when something changes, stops when the tab is hidden. **Raw WebGL2 instead of three.js** (see deviations). |
| 3.4 | The walk in | Pinned 320 vh (220 vh on touch). A canvas draws the 74 frames with cover maths: a 26vw 9:16 window on forest (72vw on phones) grows to the full viewport height by 0.35 (the full screen on phones) and, at the end, settles into its place beside the closing text; "Come in." at 24vw, split into characters, slides from 30vw to -60vw, partly behind the window; the captions mask in at their progress points. The first 12 frames load during the preloader, the rest in batches; lite uses every second frame; reduced shows three stills with captions. |
| 3.5 | Sixty-one years: the odometer | Pinned 400 vh (300 vh on touch). Four reels (0–9 twice) roll like an odometer through 1965, 1975, 2015, 2024 and 2026 with a caption at each stop; the founder roundel at 1965 (SHOW_PEOPLE); the pull quote's words light up 0.18 → 1, then the attribution. |
| 3.6 | The yard: horizontal index | Pinned horizontal track: 46vw category panels with a 26vw numeral at 8 % (parallax through `containerAnimation`), name, lead and the full list revealing per panel; 34vw photo panels through the plane shader; a 1 px progress rule and "01/09" counter; the track can also be dragged. Touch: a native scroll-snap scroller with 84vw panels and 40vw numerals. |
| 3.7 | Section transitions | Every section declares `data-theme`; one ScrollTrigger per boundary moves `--bg`, `--fg`, `--fg2` and `--label` from 40 vh before the boundary to 20 vh after it, text flipping at the halfway point so it never sits grey on grey. Visit runs dusk → night into the footer. The colours are mixed in JavaScript and only written (no style reads during scroll). |
| 3.8 | Delivery: "Free." | The truck in a 62vh square frame (92vw on phones) through the plane shader, settling from scale 1.10 and 1.5° to rest as it enters; "Free." at 34vw (44vw on phones) slides out from behind the frame with a scroll-linked clip-path wipe. |
| 3.9 | Wear the yard: drag rail | Draggable with inertia on x, bounded, edgeResistance 0.85, snapping to card starts; cards skew with velocity (`clamp(-6, 6, v / -300)`) and settle with `elastic.out(1, 0.6)` over 0.9 s; "Drag" cursor; arrow keys move a card. **Typographic cards** until the part 3 renderings arrive; with them (tested with stand-in files): the images through the planes, the detail on hover, focus or a 300 ms long-press, and the lightbox on a click or Enter. |
| 3.10 | Visit: the island draws itself | DrawSVG draws Nantucket (2.2 s, power2.inOut), then Tuckernuck and Muskeget (0.8 s); the yard pops (0.6 s, `back.out(2.2)`); three rust glow rings loop (scale 1 → 5, opacity 0.5 → 0, 2.4 s, staggered 0.8 s) and pause out of view; the coordinates type in. Map data © OpenStreetMap contributors, credited in the footer. |
| 3.11 | Live status | `hours.js` is a pure function on `Intl.DateTimeFormat` in America/New_York with the exact labels; Plex Mono text and a 6 px dot (forest open, cedar closed); re-checked every 30 s and when the tab regains focus; Vitest covers the edges, Saturday noon, Sunday, both DST changes and visitors in Kingston and London. |
| 3.12 | FLIP lightbox | From the photo to a centred contain-fit view in 0.9 s `expo.inOut`; the backdrop fades to rgba(20,27,43,0.94); the caption masks in after. Esc, a click outside or a swipe down faster than 600 px/s closes it back onto the photo. Focus trap, `aria-modal`, arrow keys and swipes between photos. The FLIP is computed directly (see deviations). |
| 3.13 | Cursor (full only) | An 8 px dot and a 44 px ring (lerp 0.16); over a `[data-cursor]` element the ring grows to 88 px, fills with ink and shows View, Drag, Call, Play or Open; cream on dark sections; magnetic pull on buttons and nav links. |
| 3.14 | Sound | Off by default. Web Audio loop of the supplied ambient file (WebM, MP3 fallback), gain 0 → 0.32 over 1.6 s, plus up to 0.05 with scroll speed; off fades in 0.8 s, then suspends; pauses when the tab is hidden; never autoplays or persists; hidden in reduced motion. |
| 3.15 | Ambient life | Grain and vignette on photos; two light leaks only over the hero and the dusk (screen blend, 60 s Lissajous drift); headlines drift 1.5 % with scroll (never body text); the header seal turns 360° over the page; idle rings breathe. |
| 3.16 | Header and menu | 72 px header, transparent over the hero, then on the page colour; hides after 120 px down (yPercent -100, 0.5 s power3.out) and returns on the way up. The menu is a night sheet that wipes down in 0.9 s `expo.inOut`; links at 9vw (14vw on phones) reveal line by line (stagger 0.06) with a photo preview that follows the cursor; Esc and a focus trap. Between pages: cross-document View Transitions with the header seal as a shared element and a 0.6 s kerf wipe. |

Foundations also built to the brief: the LUT colour grade at build time (2.4), the time-of-day clock
and light (2.5), the four motion tiers with the fps watchdog (2.6), placeholders as HTML comments
with `?review=1` (2.7), the date-driven seasonal block with `?season=` (4.9), JSON-LD with the
verified fields only (6).

## Deviations from the brief, and why

1. **Raw WebGL2 instead of three.js (2.1, 3.3).** three's renderer alone is 114 KB gzipped; with
   GSAP's plugins and Lenis that is over the 160 KB budget before any site code. Both shaders are
   custom anyway, so the canvas, planes and render loop are written directly (5 KB gzipped).
2. **Stand-ins for part 3.** The part 3 zip (seal SVGs, merch renderings, posters, FACTS.md) was not
   in the upload. The seal is a stand-in drawn from the brief's description; the merch cards are
   typographic. Dropping the real files in and rebuilding switches both (PLACEHOLDERS.md, section 3).
3. **Lightbox without the Flip plugin (3.12).** The same FLIP motion (thumbnail to contain-fit,
   0.9 s expo.inOut, back again on close) is computed directly with GSAP tweens of transform and
   clip-path, which keeps the photo's crop exact during the flight.
4. **Merch detail (3.9).** Once the renderings exist, the detail cross-fades in the DOM (0.9 s) rather
   than through the end-grain ring mask.
5. **Section order.** Careers sits before Visit so the dusk can run unbroken from Visit through the
   last line into the night footer.
6. **Video loops.** Re-encoded through the LUT as asked, but at 720 px wide (`scale=720:-2`): with
   `-2:720` the portrait clips would shrink to 406 px wide. No v3 section places them (the walk-in
   and the trees are image sequences), so they are not shipped.
7. **LCP element on phones.** At the brief's minimum headline size (56 px on a 390–412 px screen)
   the two short H1 lines cover less area than the four-line sub-line under them, so Chrome reports
   the sub-line as the LCP element. Both are hero text in the same first frame (never the canvas).
   On a desktop with a GPU the H1 is the LCP element.
8. **Typography.** Curly quotes and apostrophes are used for the section 4 copy; the copy audit
   compares with quotes normalised. Interface labels the brief implies but does not spell out (for
   example "Skip to content", "Close", "Previous", "Next", "Sound on") are kept in one list in
   `src/data/content.js`.

## Scores

Lighthouse 13 on the production build (`vite preview`), in headless Chromium **without a GPU**: the
site detects that at start-up and runs its lite tier there (static rings image, no WebGL), so these
numbers are for that path. Full table: `qa/lighthouse/summary.md`.

| Page | Mobile: Performance / Accessibility / Best practices / SEO | Desktop: same four |
|---|---|---|
| Home | 98 / 100 / 100 / 100 | 97 / 100 / 100 / 100 |
| /products/ | 100 / 100 / 100 / 100 | 100 / 100 / 100 / 100 |
| /pro/ | 100 / 100 / 100 / 100 | 100 / 100 / 100 / 100 |
| /careers/ | 100 / 100 / 100 / 100 | 100 / 100 / 100 / 100 |

| Budget (section 5) | Target | Measured |
|---|---|---|
| LCP, mobile | under 2.5 s, hero text | 1.04 s on the home page (the hero sub-line, see deviation 7); 0.79–0.84 s on the other pages |
| CLS | 0 | 0.000 on every page, mobile and desktop |
| INP | under 200 ms | 91 ms (mobile run on the home page: menu open and close, lightbox open, next, close, sound on and off) |
| TBT | under 200 ms | 28 ms at most (home, mobile) |
| Lighthouse mobile | 85 or more, aim 90+ | 98 to 100 |
| Accessibility, Best practices, SEO | 100 | 100 on every page |
| JavaScript | 160 KB gzipped in total | 73 KB on first load; 98 KB with every lazy chunk (drag rail 16, WebGL 5, lightbox 2, form 1) |
| CSS | under 35 KB gzipped | 10 KB, inlined in each page |

Desktop home LCP is 1.21 s because, without a GPU, the static rings image is the largest element;
with a GPU the rings are drawn by WebGL and the H1 is the LCP element.

**Not verifiable here: 55 fps on real hardware.** This lab renders WebGL in software (SwiftShader),
so frame rates at 4x CPU throttle on a real GPU could not be measured. The fps watchdog is in place:
if the median frame time over 2 s exceeds 24 ms twice in a row, the page drops to the lite tier on
its own.

Other checks: Vitest 25 of 25 passed; the copy and media audit passed every check (148 copy strings
found verbatim in the brief); no horizontal overflow on any page at 360, 390, 768, 1024, 1440 and
1920 px; the screenshot runs (normal, reduced motion, WebGL off; desktop and mobile) logged no
console errors.

## QA files

| What | Where |
|---|---|
| Copy, media, headings, alt text, owner notes and contrast audit | `qa/audit.txt` |
| No horizontal overflow at 360, 390, 768, 1024, 1440, 1920; 44 px targets | `qa/overflow.txt` |
| Screenshots of every listed moment, 1440 x 900 and 390 x 844 | `qa/screenshots/normal/` (full and touch tiers) |
| The same with `reducedMotion: "reduce"` | `qa/screenshots/reduced/` |
| The same with WebGL disabled (`--disable-gpu --disable-webgl`) | `qa/screenshots/nogl/` |
| Screenshot run logs (overflow per shot, console errors) | `qa/screenshots/checks-*.txt` |
| Scroll-through videos | `qa/video/desktop-1440x900.webm`, `qa/video/mobile-390x844.webm` |
| Lighthouse summary and reports | `qa/lighthouse/summary.md`, `qa/lighthouse/home-mobile.html`, `qa/lighthouse/home-desktop.html`, `qa/lighthouse/home-interactions-flow.html` |
| Unit tests | `tests/hours.test.js`, `tests/season.test.js` (`npm test`) |

## File tree

```
island-lumber/
├─ README.md  PLACEHOLDERS.md  REPORT.md
├─ index.html  products/index.html  pro/index.html  careers/index.html  404.html
├─ site.config.js  vite.config.js  vitest.config.js  package.json
├─ media-source/        photos/ people/ video/ sequence/ grade/ audio/ map/ rings/
├─ scripts/             grade.mjs  grade.config.json  build-brand.mjs  render-rings.mjs
│                       build-fonts.py  extract-coastline.py  standalone.mjs  assets/fonts/
├─ src/
│  ├─ data/             content.js (all copy)  nantucket-coast.json
│  ├─ templates/        layouts/base.njk
│  │                    partials/ header menu footer fixed preloader status form jsonld
│  │                    sections/ hero walk years yard pro delivery people season merch reviews careers visit
│  ├─ css/              main tokens fonts base layout modes  components/ (one file per section)
│  ├─ js/               main util scroll themes daylight header menu status cursor sound preloader
│  │                    hero sequence walk years yard drag delivery merch reviews visit reveal
│  │                    lightbox form watchdog hours season  gl/ (probe gl shaders ring-math index)
│  └─ brand/            stand-in seal and map SVGs (generated)
├─ public/              fonts/ brand/ favicons og-image.jpg _headers robots.txt sitemap.xml
├─ tests/               hours.test.js  season.test.js
├─ qa/                  audit.mjs overflow.cjs shots.cjs video.cjs lighthouse.mjs and their results
└─ dist/                the built site (deploy this)
```
