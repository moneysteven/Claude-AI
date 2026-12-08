# Latitude Restaurant & Lounge: website + owner dashboard

A fast, one-page website for Latitude Restaurant & Lounge (Latitude Bar & Grill), Bogue, Montego Bay, plus a phone-friendly
**owner dashboard** where the owner changes the menu, prices, photos, specials, hours and the WhatsApp number.
Every order, table request and question from the website opens WhatsApp to **+1 (876) 582-8898** (changeable in the dashboard).

No frameworks, no build step, no npm packages. HTML, CSS and vanilla JavaScript, with a tiny Node server for the dashboard.

## What's where

| Path | What it is |
|---|---|
| `index.html` | The website. Sections: intro, hero video, welcome, "What's cooking" cards, Tuesdays promo + specials, food menu with search and filters, drinks (bar menu and soft drinks tabs), vibe tabs, photo/video gallery, visit (hours, map, directions), footer. |
| `css/styles.css` | All styles. Colours are at the top (`--brand`, `--gold`, `--ink`, ...). |
| `js/main.js` | Intro, menu, order builder, WhatsApp links, gallery, hours/Open-now (Jamaica time). |
| `content/site-data.json` | **The editable data**: menu, prices, photos, specials, banner, hours, WhatsApp number. The dashboard edits this. |
| `content/business.json` | The facts used to build the site, where each came from, and what's still `missing`. |
| `admin/` | The owner dashboard (`/admin/`). |
| `server.js` | The dashboard server (sign in, publish, history, photo uploads). Node 18+, zero dependencies. |
| `assets/img`, `assets/video`, `assets/fonts` | Optimised photos (WebP + JPG), hero/intro/gallery videos, self-hosted fonts. |
| `tools/` | Scripts to rebuild media and pre-render content, plus the QA script. |
| `_source/` | The client's original photos and stills (the large .mov originals are kept out of git). |

## The owner dashboard

Open `/admin/` (there's also a small "Owner login" link in the footer). On a phone it works like an app.

- **Menu:** the site has three menus: the **food menu**, the **bar menu** and the **soft drinks**. Every category belongs to
  one of them (change it with the category's drop-down). Add, edit or delete dishes and drinks; change prices inline; pick or
  upload a photo; mark an item **Sold out** for the day; star dishes to show them as the big photo cards; reorder items and
  categories; rename categories. Each bar and soft-drinks category has a **photo** (the small picture at the start of its
  row in Categories): it shows at the top of that group on the drinks menu, with the group's name across it. Tap it to pick
  another photo, upload one, or choose "No photo".
- **Specials & banner:** the announcement over the hero video, the big promo section, and the specials list.
- **Opening hours:** up to 3 time ranges a day, closing after midnight is fine (6 PM to 2 AM counts as the same night).
  While every day is empty the site says "Hours coming soon"; once set, it highlights today and shows **Open now / Closed now**.
- **WhatsApp & settings:** the WhatsApp number that receives every order and request (with a *Send a test WhatsApp* button),
  the phone number shown, the currency, the price note and the ways to order (Delivery, Pick-up, Dine-in).
- **History:** every publish keeps the version before it (last 30), so any mistake can be rolled back.
- **Undo**, **Preview on website** (see your unpublished changes on the real site, with a "preview" bar) and **Publish**.

### Two ways to run it

**1. With the server (recommended: Publish updates the site instantly).**
```bash
ADMIN_PASSWORD='choose-a-long-password' node server.js      # or: npm start
# website: http://localhost:3000     dashboard: http://localhost:3000/admin/
```
| Variable | Meaning |
|---|---|
| `ADMIN_PASSWORD` | Required to sign in and publish. Without it the dashboard is read-only. |
| `PORT` | Default `3000`. Hosts usually set this for you. |
| `DATA_DIR` | Where the live menu, history and uploaded photos are kept (default `./data`). **Must be on a persistent disk.** |

On the first start the server copies `content/site-data.json` into `DATA_DIR`; from then on the live data lives there.
Sign-in is rate-limited, sessions last 12 hours, saves are atomic, and two people publishing at once can't overwrite each
other (the second is asked to reload).

Hosting that works:
- **Render:** New → Web Service from this folder/repo · Runtime Node · Start command `node server.js` · add a **Disk**
  mounted at `/var/data` · env vars `ADMIN_PASSWORD` and `DATA_DIR=/var/data`.
- **Railway:** deploy the folder, add a **Volume** mounted at `/data`, set `ADMIN_PASSWORD` and `DATA_DIR=/data`.
- **Any VPS or cPanel "Setup Node.js App":** start `server.js`, set the same variables, keep `DATA_DIR` outside the
  deploy folder so redeploys don't wipe it. Put it behind HTTPS.

**2. As plain static files (Netlify Drop, Vercel, GitHub Pages).** The website works fully. The dashboard opens in
**preview mode**: no sign-in, edits are kept in that browser, *Preview on website* shows them, and **Export** downloads the
new `site-data.json`. To make the changes live, replace `content/site-data.json` with the exported file, run
`python3 tools/build.py` (optional, refreshes the pre-rendered HTML) and redeploy. Photo uploads need the server.

## Editing by hand

- **Menu, prices, hours, specials, WhatsApp:** use the dashboard, or edit `content/site-data.json` and run
  `python3 tools/build.py` from this folder. That copies the data into `js/main.js` (so the site also works from `file://`)
  and pre-renders the cards, menu, specials and gallery into `index.html` for search engines and slow phones.
- **Text** (headlines, about, visit details): edit `index.html`. Unconfirmed facts are marked `<!-- TODO -->`.
- **Colours:** the variables at the top of `css/styles.css`.
- **Photos:** put the original in `_source/`, run `python3 tools/optimize_images.py _source/<file>.jpg assets/img`, add an
  entry to `content/images-manifest.json`, then `python3 tools/build.py`. The new photo then appears in the dashboard's photo picker.
- **Hero video:** `tools/build_hero.sh` (wide + mobile, MP4 + WebM, ≤ 6 MB, with posters).
- **Gallery loops:** `tools/make_loops.sh`.
- **Photo clean-up:** `tools/clean_photos.py` (needs `pip install opencv-python-headless pillow` and ffmpeg) re-cuts the
  Latitude wall from the sharpest video frame, paints out the napkin and the Instagram icon, and
  lifts colour and contrast. It writes masters to `_source/web/`; run `tools/optimize_images.py` on them afterwards.
  It also builds the Drinks photo: the bar TV shows a screen made from their logo and blue cocktail
  (`tools/tv-screen.html`; render it with `node tools/render_tv.js` first), fitted to the TV in perspective.
- **Seafood boil photo:** `python3 tools/place_boil.py` takes the studio shot (`_source/seafood-boil-studio.jpg`, on white),
  cuts the tray out and sets it on a dark wooden table with a soft shadow, then run `tools/optimize_images.py` on
  `_source/web/seafood-boil.jpg`.
- **Drinks menu photos:** the photo at the top of each drinks group is a free stock photo from Unsplash (Unsplash License:
  free for business use, no credit needed). They are **not** photos of Latitude's own drinks; swap in real ones from the
  dashboard whenever you have them. Where each came from is in `content/stock-photos.json`. The downloads are in
  `_source/stock/`; `python3 tools/crop_stock.py _source/stock` crops them to 4:3 (keeping the glass in frame), then run
  `tools/optimize_images.py` on `_source/web/stock-*.jpg`.
- **Section backgrounds:** `python3 tools/make_backgrounds.py` makes the blurred `assets/img/bg-*.webp` photos behind the
  dark sections (which photo goes where is listed at the top of the script). The CSS darkens them, pins them behind the
  content while scrolling and adds the gold globe lines (`assets/img/globe-lines.svg`). See "section atmosphere" in
  `css/styles.css`.

## The opening intro

A short cinematic intro (food footage → logo) plays once per visit, then the site appears (about 5.5 s). It is skipped on
reload, with reduced motion, with Data Saver, without JavaScript, and if the video fails to load. "Skip intro" and Esc
end it at once.

- **Rebuild it:** edit the shot list at the top of `tools/make_intro.py` and run `python3 tools/make_intro.py`.
- **Turn it off:** in `index.html`, change `if(!seen&&!still&&!save)` in the first `<script>` of the `<head>` to `if(false)`.

## Deploying

- **Netlify Drop:** drag this folder onto app.netlify.com/drop (static: dashboard in preview mode).
- **Vercel:** `npx vercel` in this folder (static: dashboard in preview mode).
- **GitHub Pages:** push the folder, then Settings → Pages (static: dashboard in preview mode).
- **Render / Railway / VPS:** see "With the server" above (live dashboard).

Before going live: set the real domain in the `canonical`/`og:url` tags (marked TODO in `index.html`).

## Quality checks

```bash
node tools/qa.js . qa     # serves the site, scrolls it at 375 / 768 / 1440 px, saves screenshots to qa/,
                          # fails on JS errors, missing files, broken images, missing alt text, broken #links, sideways scroll
```

## Still needed from the client

See `missing` in `content/business.json`: opening hours, street address / map pin, menu prices and exact dish names,
confirmation of the drinks list and drink prices, the exact name of "Straight Vibes",
confirmation of the Instagram handle (@latitude_bar) and any Facebook/TikTok, email (optional), delivery area and fee,
and real customer reviews.

---
Website by [Steven Scale Solutions](https://stevenscalesolutions.com).
