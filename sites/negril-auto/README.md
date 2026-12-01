# Negril Auto: website

A one-page site for Negril Auto Sales & Rentals (used vehicles, auto parts, servicing). Plain HTML, CSS and JS with no build step: open `index.html` or upload the folder to any static host.

## What's where
| Path | What |
|---|---|
| `index.html` | All page content and copy (sections are commented and in page order) |
| `css/styles.css` | Design. Colours and fonts are the variables in `:root` at the top |
| `js/main.js` | **`BIZ` data block at the top: name, phone, WhatsApp, email, address, hours, socials, catalog.** Everything else reads from it |
| `assets/img/` | Photos (WebP at 480 and 960 px, plus a JPG fallback), posters, favicon, OG image |
| `assets/video/` | `hero.*` (header video), `intro*.*` (opening intro), `loop-*.mp4` (gallery tiles) |
| `assets/fonts/` | Archivo (expanded, for headings) and Manrope (body), self-hosted |
| `content/` | `business.json` (facts and the list of what's missing), `media.json` (where each clip came from) |
| `tools/` | `optimize_images.py`, `make_intro.py`, `qa.js`, `intro_test.js` |

## Common edits
- **Contact details and hours:** fill in `BIZ` at the top of `js/main.js`. The modal, the visit card, the footer, the floating button, the Open now / Closed badge and the Google Map all switch on automatically. For example: `phone: '(876) 555-1234', tel: '18765551234', whatsapp: '18765551234'`, `hours: { mon: [['08:00','17:00']], ... }`.
- **Business name:** replace "Negril Auto" in `index.html` (title, meta, logo, headings, footer) and in `BIZ.name`.
- **Catalog:** edit `BIZ.catalog`. Each item is `{ name, desc, category, tag?, price? }`. Categories become the filter chips. If you add a `price`, it replaces the "Ask" button.
- **Colours:** change `--brand` (safety orange), `--gold` (yellow) and `--steel` in `css/styles.css`.
- **Photos:** drop new files in a folder and run `python3 tools/optimize_images.py <folder> assets/img`, then update the `<picture>` paths in `index.html`.
- **Hero video:** replace `assets/video/hero.mp4` and `.webm` and `assets/img/hero-poster.jpg` (see stage 5B of the master prompt for the ffmpeg commands).
- **Opening intro:** plays every time the page is opened or reloaded (skipped only for visitors with reduced motion or data saver turned on; add `?nointro` to the URL to skip it while testing). To change it, edit `SHOTS` in `tools/make_intro.py` and run `python3 tools/make_intro.py` from this folder. To turn the intro off, delete the small `<script>` that adds `opener-on` in `<head>`.

## Media
All photos are Negril Auto's own (vehicles, parts and the yard), from the zip the client supplied; originals and their credits are in `_source/negril/` (git-ignored). The hero and intro videos are built from those photos. To rebuild the intro, edit `SHOTS` in `tools/make_intro.py`. The site's HTML was generated once from these photos; edit `index.html` directly now.

## QA
`node tools/qa.js . qa` (screenshots at 375, 768 and 1440 px, plus checks for errors, broken images, alt text, anchors and overflow) and `node tools/intro_test.js qa` (intro timing, skip, Esc, reduced motion, blocked video).

## Deploy
- **Netlify Drop:** drag this folder onto app.netlify.com/drop.
- **Vercel:** run `npx vercel` in this folder.
- **GitHub Pages:** push the folder, then go to Settings → Pages.
After deploying, add the canonical URL and absolute `og:image` in `<head>` (marked TODO).
