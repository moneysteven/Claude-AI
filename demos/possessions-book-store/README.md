# Possessions Book Store: demo preview site

A one-page, mobile-first **demo** of a website for Possessions Book Store,
Savanna-la-Mar, Jamaica. It is meant to be shown to the owner in person.
It is not the live site: a "Demo preview" tag stays in the corner of every
screen, and the page tells search engines not to index it (`noindex` plus
`robots.txt`).

## Show it

`dist/` is a finished static site. Nothing needs installing to show it.

- **Fastest public link:** drag the `dist` folder onto
  <https://app.netlify.com/drop>. You get a private HTTPS URL to open on a
  phone. The included `_headers` file sets caching and `noindex` there.
- **Locally:**

  ```bash
  cd demos/possessions-book-store
  npm run serve
  ```

  Then open <http://localhost:4173>.
- **Replay the intro:** the intro plays once per visit (per browser tab).
  To see it again, add `#intro` (or `?intro`) to the URL, for example
  `http://localhost:4173/#intro`, or open a new tab.

Phone tilt (the 3D objects follow the tilt of the phone) needs HTTPS, so it
works on a Netlify link but not on a plain `http://` LAN address. On
iPhone, tap an empty part of the header once to allow motion access. Without
tilt, the objects still drift and follow a finger or mouse.

## What's in it

| Part | How it's built |
| --- | --- |
| Intro (about 3 s, Skip button plus Esc) | A CSS 3D leather book with gilded edges: it opens, the pages flutter, gold letters float out and the light fills the screen. Only transform and opacity animate, so it runs on the compositor. |
| 3D header | Three.js. Every object is built in code: book stack, open book with a turning page, pencil, fountain pen, reading glasses, ruler, loose pages and dust motes, all in warm "library lamp" lighting. No model or photo downloads. |
| Wordmark | "POSSESSIONS" (Playfair Display) and "Book Store" (Pinyon Script) are outlined to SVG paths with a gold-foil gradient, an emboss filter, extrusion and a passing sheen. They stay crisp at any resolution and cause no font flash. |
| Sections | About, What We Sell (3D book spines), Back to School (booklist call to action), In Stock (searchable stock list), Visit (Google Map), Contact, Footer. Elements reveal as you scroll using IntersectionObserver. |
| In Stock | A card-catalogue cabinet: school-level index tabs on a mahogany drawer, category chips with live counts, search by title, author, subject, level or ISBN (with suggestions as you type), sorting and "hide out of stock". Results sit on labelled shelves per level. Each card shows the book cover big (or an illustrated cover), the title, author and level, a price line and "Ask if it's in". Code: `src/stock.js`, `src/suggest.js`. |
| My Booklist | Parents tap "Add to list" on any item. A "My booklist" button then opens their list, which they can email to the shop (it pre-fills an email) or copy. The list is kept only in that person's browser (localStorage). It is an invitation to get in touch, not an order or reservation. |

### Content rules followed

The page uses only the verified facts supplied: name, address, the
directions line, the phone number (876) 918-1433 (click to call), the
WhatsApp number (658) 213-0349 (opens WhatsApp via `https://wa.me/16582130349`),
the email address, what the shop is known for, and its services (printing and
laminating, with binding shown as "Coming soon" under What We Sell). It has no
opening times, shop number, social links,
prices, reviews, owner names, founding year, logo or photos of the shop.
Anything not verified is neutral demo copy that makes no factual claims.

The stock list is the shop's real range from the inventory research
(`src/data/possessions-inventory.json`): 153 items, each tagged with a
`confidence` (confirmed / likely / unverified) and a `source`. The live page
shows only the **74 confirmed** titles. Real items never claim stock: they say
"Ask us", every card has an "Ask if it's in" panel (call, WhatsApp, email with
the title filled in) and a price line that reads "Price coming soon" until the
ordering system supplies real prices. No survey prices are used anywhere.

Add `?review=1` to the address (for example `http://localhost:4173/?review=1`)
to see everything, including the 52 likely and 27 unverified items, the 18 old
sample entries and the services still to confirm. Each one has a dashed border,
a tag and a link to its source, so the owner can check them. Nothing from review
mode is in the normal page.

## Updating the stock list

Edit `src/data/possessions-inventory.json`, then run `npm run build`. An item:

```json
{ "id": "sunsong-1-978-0582765559", "item": "Sunsong 1", "author": "Pamela Mordecai, Edited by Grace Walker Gordon", "isbn": "978-0582765559",
  "category": "Literature & Set Texts", "subject": "English Literature", "level": "Secondary (Grades 7–11)",
  "status": "ask", "confidence": "confirmed", "source": "cac-2025", "sample": false,
  "image": "product-images/sunsong-1.webp", "image_match": "exact" }
```

- To show an item on the live page, set `"confidence": "confirmed"`.
- `category` and `level` must match the `categories` and `levels` lists in the
  file (they fill the chips and tabs).
- Covers live in `src/static/product-images/`. Only `"image_match": "exact"`
  covers show on the live page. After changing any cover, run
  `node scripts/check-images.mjs`. It checks every cover against the mapping
  table in `src/data/image-map.md` and prints PASS or FAIL.

With the ordering system (`shop/`), the shop's database replaces the items, and
the owner sets prices and counts in the dashboard instead.

### Performance notes

- No scroll listeners and no timers. Animation runs on `requestAnimationFrame`
  and CSS/WAAPI animations, using transform and opacity only.
- The 3D loop runs at the display's own refresh rate with delta-time
  animation. It pauses when the header is off-screen or the tab is hidden,
  caps pixel ratio at 2 and lowers resolution automatically if frames start
  dropping. 3D setup is split across frames so it never delays first paint.
- With `prefers-reduced-motion`, the intro is skipped, the 3D scene is
  rendered once (frozen) and reveals are instant.
- CSS and the UI script are minified and inlined. The 3D bundle is
  tree-shaken, minified and hashed (about 150 KB gzipped). Only the five font
  weights in use ship, and the first-screen fonts are preloaded.
- Note: iPhone Safari limits web pages to 60 fps by default, whatever the
  screen. Chrome and Android run at the panel's full rate (90/120 Hz).

## Editing and rebuilding

Source lives in `src/`. Rebuild after any change:

```bash
cd demos/possessions-book-store
npm install
npm run build
```

`npm run assets` regenerates the outlined wordmark, ring text, grain texture
and favicon into `src/generated` and `src/static`. You only need it if you
change the wordmark or ring wording.

- `src/index.html`: page structure and all copy
- `src/styles.css`: design tokens (palette and type), layout, intro, reveals
- `src/app.js`: intro timing, nav, mobile menu, scroll reveals, tilt input
- `src/scene.js`: the Three.js header (objects, lighting, layout per screen shape)
- `scripts/`: asset generation, build and a dependency-free preview server

Fonts are self-hosted from Fontsource (SIL Open Font License). three.js is
MIT licensed, and its licence notice is kept in the bundle.
