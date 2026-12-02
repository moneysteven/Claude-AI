# Meet Conroy: app prototype

A working, installable web app (PWA) prototype of Meet Conroy, built from `MASTER_PROMPT_APP.md` and the owner's logo.
Plain HTML, CSS and JavaScript modules. No build step, no framework, no CDN: everything it needs is in this folder
(Google Fonts is the one outside request).

**Everything in it is demo data** for a made-up business, Tasha's Beauty Salon. Every number, client and file is
labelled sample. The 8% seller fee and the US$9 minimum product price are not changed anywhere.

## Run it

```bash
cd apps/meet-conroy
python3 -m http.server 8080     # or: npx serve .
```

Open http://localhost:8080. It must be served over http(s); opening `index.html` as a file will not load the modules.

- First open shows the launch (about 4.5 s, once per session, Skip or Esc to jump in) and then Welcome.
- To see the launch and Welcome again, clear the site's storage (or open a private window).
- Reduced motion or Data Saver on the phone skips the launch.

## The screens

Tabs: **Home · Conroy · Create · Library · Tools** (a sidebar on screens 1024 px and wider).
Every route is listed in `content/app.json` and `js/app.js` (`ROUTES`).

Every Download button makes a real file on the device: PNG, JPG, MP4, PDF, CSV, vCard, SVG, TXT, Markdown and ZIP.
PDFs (jsPDF), ZIPs (JSZip) and QR codes (qrcode-generator) are made on the phone; those libraries are in `vendor/`
and load only when first needed.

## Change things

| What | Where |
| --- | --- |
| Demo business, hours, prices, clients, invoices, posts, notes, chat | `js/data.js` (the one block in `buildDemo`) |
| Things still open for the owner (`[Owner to fill in]`) | `js/data.js` (`MISSING`) and `content/app.json` (`missing`) |
| Colours, fonts, sizes, motion (Night and Day themes) | `css/tokens.css` |
| Shared components (buttons, cards, Download sheet, tab bar) | `css/components.css`, `js/ui.js`; live reference in `docs/kit.html` |
| One screen | `js/views/<route>.js` and `css/views/<route>.css` (see `docs/VIEW-CONTRACT.md`) |
| The Conroy mark (living logo) | `js/orb.js` |
| The launch | `js/launch.js` and the `.launch` block in `index.html` |
| File making and saving | `js/downloads.js` |

### Swap the media

- **Logo:** replace `_source/logo-full.jpg` (1024 × 1024; a copy of the original is in `brand/`) and run
  `python3 tools/make_brand.py`. It remakes the emblem, wordmark and app icons in `assets/brand/` and `assets/icons/`.
  A transparent PNG or vector logo gives sharper icons.
- **Everything at once:** `bash tools/make_media.sh` rebuilds the brand files, the sample promo and e-book (from the
  HTML in `_source/`, through `tools/render_samples.js`), the promo clip (ffmpeg) and the optimised images.

## Check it

```bash
node tools/qa.js          # every route at 375, 768 and 1440 px; must end with "QA: no problems found"
node tools/shot.js home   # one screenshot
```

QA checks the console, sideways scroll, alt text, button names, 44 px tap targets, the launch, and that every
Download button gives a real, non-empty file. Screenshots go to `qa/` (not committed).

## Deploy

It is a static folder, so any static host works. Serve it over HTTPS so it can be installed and work offline.

- **Netlify Drop:** drag the `meet-conroy` folder onto https://app.netlify.com/drop.
- **Vercel:** `cd apps/meet-conroy && npx vercel`.
- **GitHub Pages:** publish the folder from a branch (Settings › Pages). It works from a sub-path.

The service worker (`sw.js`) makes it work offline after the first visit. It only runs over HTTPS, and is switched
off on `localhost` and inside frames so it never gets in the way while editing.

### Private preview on claude.ai

`python3 tools/build_preview.py` writes `_preview/index.html` (the page without the doctype/html/head/body tags,
the manifest or the service worker) and prints the `files` map. Publish it as a private Artifact with
`capabilities: {"downloads": true, "sample": {}}`. Inside that preview:
- Downloads ask the viewer to confirm, then save the real file.
- Conroy can answer for real once the viewer allows it (it uses the viewer's own Claude usage). Otherwise Conroy
  gives labelled demo replies.

## Folders

```
index.html  manifest.webmanifest  sw.js
css/        tokens, base, components, views/<route>.css
js/         app (router), ui, orb, launch, downloads, data, icons, views/<route>.js
vendor/     jspdf, jszip, qrcode-generator (with licences)
assets/     brand/, icons/, img/, video/
content/    app.json
docs/       VIEW-CONTRACT.md, kit.html
tools/      qa.js, shot.js, build_preview.py, make_brand.py, make_media.sh, render_samples.js, optimize_images.py
brand/      the owner's logo (original copy)
_source/    the logo and the sources for the sample media (not shipped)
```
