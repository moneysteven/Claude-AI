# Trucking Website

A one-page, cinematic website for a heavy-truck seller in Jamaica: an opening intro, a video hero, featured trucks, the full list of 11 trucks with every published spec, a "pick your rig" spotlight, a photo gallery with a viewer, a contact section and a "Get a quote" pop-up.

Plain HTML, CSS and JavaScript. No build step: open `index.html`, or upload the folder to any static host.

## What's where

```
index.html               the page (all text and sections)
css/styles.css           colours, fonts and layout (tokens at the top)
js/main.js               the DATA block (trucks, prices, contact, hours) + all behaviour
assets/img/              photos (WebP in 3 sizes + JPG fallback), hero poster, share image, favicon
assets/video/            hero.mp4/.webm, intro.mp4/.webm, intro-mobile.mp4/.webm
content/business.json    the facts the site is built from (edit this first)
content/media.json       every photo's role, alt text and caption, plus rejected files
tools/                   prep_sources.py, optimize_images.py, make_intro.py, build_data.py, qa.js
_source/roles/           the photos used, cropped and renamed by role (inputs for the tools)
```

The original photos are in `../../foton-trucks/images/` (copied to `_source/original/` when you run the tools; that copy isn't committed).

## Add your prices, phone, WhatsApp and hours

Everything lives in **one place**: `content/business.json`. Then run:

```bash
python3 tools/build_data.py
```

That rewrites the `DATA` block at the top of `js/main.js`. You can also edit the `DATA` block directly.

- **Prices**: set `"price"` on each truck, numbers only, e.g. `"18500000"`. It shows as `JMD $18,500,000`. Blank shows "Price on request". (To show USD instead, set `"currency": "USD"`.)
- **Phone / WhatsApp / email**: fill `phone`, `whatsapp` (e.g. `"(876) 555-1234"` or `"18765551234"`) and `email`. The quote pop-up, the contact card, the footer and the green WhatsApp button on phones switch on automatically.
- **Address**: fill `address`. It appears in the contact card and the quote pop-up.
- **Hours**: fill `hours`, e.g. `"mon": [["08:00","17:00"]]`. An hours table and an "Open now / Closed" badge (Jamaica time) appear automatically.
- **Trucks**: each truck has `name`, `desc`, `price`, `category`, `tag`, `image` and `specs` (label/value pairs). Don't invent specs; leave them out if unknown.

Also update the JSON-LD and the `<!-- TODO -->` notes in `index.html` once you have a domain, phone and address.

## Change text and colours

- Text: edit `index.html` directly (each section has an eyebrow, a headline and one or two sentences).
- Colours: change `--brand` (orange), `--gold` (yellow) and `--ink`/`--char` (charcoal) at the top of `css/styles.css`. `--brand-dark` is the darker orange used on the light section, for readable contrast.
- Fonts: Oswald (headings) + Inter (body), loaded from Google Fonts in `index.html`.

## Swap photos and the hero video

1. Put new photos in `_source/original/`, add them to `ROLES` in `tools/prep_sources.py`, and run it.
2. Run `python3 tools/optimize_images.py _source/roles assets/img`.
3. Add each photo's alt text and caption to `content/media.json`, and update the `<picture>` tags in `index.html`.

The hero video is built from three photos (`tractor-galaxy-highway`, `tractor-galaxy-headon`, `tractor-galaxy-sunset`) with slow push-ins and crossfades (master prompt stage 5C). If you get a real video, follow stage 5B: cut 8–12 s, encode to `assets/video/hero.mp4` + `hero.webm`, and make a new `assets/img/hero-poster.jpg`.

## The opening intro

A 4.2 s cut of nine photos plays full screen, then the name shows, then the site reveals itself (about 5.5 s in total). It plays once per visit, never with reduced motion or data saver, and "Skip intro" or Esc skips it.

- Rebuild it: edit `SHOTS` in `tools/make_intro.py` and run `python3 tools/make_intro.py`.
- Turn it off: delete the `<div class="opener">…</div>` block and the two small scripts that mention `opener` in `index.html`.

## Check it

```bash
node tools/qa.js . qa      # screenshots at 375/768/1440 px; fails on errors, broken images, overflow
```

## Deploy

- **Netlify Drop**: drag this folder onto app.netlify.com/drop.
- **Vercel**: `npx vercel` in this folder.
- **GitHub Pages**: push the folder, then Settings → Pages.

## Still needed before launch

Phone, WhatsApp, email, address or yard location, opening hours, a selling price for each truck, a logo, social links, your own photos of the 3546 tipper, 3640 mixer and EST-A tractor, and written permission to use the manufacturer's official photos (or your own photos to replace them; the official photos show the maker's name on the cabs).
