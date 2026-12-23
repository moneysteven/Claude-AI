# Meet Conroy: app prototype

A working, installable web app (PWA) prototype of Meet Conroy, built from `MASTER_PROMPT_APP.md` and the owner's logo.
Plain HTML, CSS and JavaScript modules. No build step, no framework, no CDN: everything it needs is in this folder
(Google Fonts is the one outside request).

**The built-in business is demo data**: a made-up salon, Tasha's Beauty Salon. Every number, client and file of it is
labelled sample. A person can also add their own business in Welcome (or Account › Add another business); its screens
start empty and fill with what they make, on this device only. The 3% seller fee (the owner's, 17 December 2026; it was
8%), Whop's processing fee (2.7% + US$0.30 per payment, set by Whop) and the US$9 minimum product price come from
`js/data.js` `WHOP` and are the same everywhere.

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

**CRM & Accounting** (`#crm`, under More in the sidebar and as a tile in Tools) is the CRM: an org chart
of departments and people, "View as" a person, customers, deals, tasks, money in, expenses and bills, reports, the
country's sales tax, and a preview of the cloud computer for filing tax. A person can sign up for the CRM alone
(Welcome › "I only want the CRM"); that business opens on `#crm`. The CRM is US$35 a month for the business until the
cloud computer opens (then US$39), US$14 for each extra person and US$20 for each 10 client companies; Judy Enterprise
is a separate plan (US$400 a month + US$25 a person, 10 to 300 people). Decided by the owner on 23 December 2026
(`docs/design-2026-12-23/pricing-crm-enterprise.md`); every amount comes from `js/crm.js` and `js/advice.js`.
Several accounts (one per email) live side by side: Account › Accounts › "Open another account".

Every Download button makes a real file on the device: PNG, JPG, MP4, PDF, CSV, vCard, SVG, TXT, Markdown and ZIP.
PDFs (jsPDF), ZIPs (JSZip) and QR codes (qrcode-generator, drawn in any style by `js/qr-art.js` and read back with
jsQR to check they scan) are made on the phone; those libraries are in `vendor/` and load only when first needed.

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
| The businesses (the sample salon, the person's own, Remove business: keep or delete everything) | `js/business.js` |
| Conroy's Brain (what Conroy remembers, past conversations, what it is processing) | `js/brain.js`; screen `js/views/brain.js` |
| The Studio style prompt behind every generation | `content/house-style.md`, then `node tools/build_house_style.js` (writes `js/house-style.js`) |
| Languages (20) | `js/i18n.js`; one dictionary per language in `js/i18n/<code>.js` (see "Check it") |
| The background colour a person picks | `js/ground.js` (with the colour circle, `js/color-wheel.js`) |
| Face ID / fingerprint unlock | `js/unlock.js` |
| The app PIN (asked each time the app opens; "Forgot PIN?" changes it with a code by email) and the lock screen | `js/pin.js`, `js/lock.js` |
| Countries: the list, the guess from the device, currencies, sales-tax names, business registry and tax office links, the country picker | `js/country.js` (`[Owner to confirm the official links before launch]`) |
| Conroy's advice rules (digital first, a real salesperson, register when the money comes, honesty, the CRM and Judy Enterprise prices), the register suggestion, Conroy's five-action plan | `js/advice.js` |
| The CRM data (org chart, people and places waiting for a name, the price and the bill, customers, deals, tasks, money in and out) and its screen | `js/crm.js`; screen `js/views/crm.js` |
| Several accounts, one per email | `js/accounts.js` |
| Security notes, the Content Security Policy and the secrets check | `docs/SECURITY.md`, the `<meta http-equiv="Content-Security-Policy">` in `index.html` (QA checks its script hashes) |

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
node tools/shot.js home 375,1440 --pin   # the lock screen (the app PIN on, a new session)
```

QA checks the console, sideways scroll, alt text, button names, 44 px tap targets, the launch, that every
Download button gives a real, non-empty file, the word rule (never "free"), tap-to-screen speed, the background
colours' contrast, onboarding, Account, Arabic (right to left), Face ID / fingerprint, the app PIN (the lock,
wrong tries and waits, "Forgot PIN?" by email), QR codes that scan, the
Business Card, the Storefront and the dictionaries. A full run takes about 15 minutes. Screenshots go to `qa/`
(not committed). It also scans every shipped file for key-shaped text (API keys, tokens, private keys) and checks
that the Content Security Policy in `index.html` still allows its inline scripts.

```bash
node tools/qa.js --r2=r3   # round 3 only: country, no length limits, five-action plan, CRM-only sign-up, register card, View as, cloud computer, vivid colours
```

After changing any words on screen:

```bash
node tools/extract_strings.js            # every English string → content/strings.en.json
node tools/dict_chunks.js <code> <dir>   # the new strings for one language, in chunks to translate (then --build)
node tools/build_dict.js --all --check   # every language covers every string, keeps {placeholders}, never "free"
```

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
js/         app (router), ui, orb, launch, downloads, data, icons, business, brain, ai, house-style, i18n (+ i18n/<code>.js),
            ground, color, color-wheel, made, purge, qr-art, qr-loader, unlock, pin, lock, country, advice, crm, accounts,
            views/<route>.js
vendor/     jspdf, jszip, qrcode-generator, jsqr (with licences)
assets/     brand/, icons/, img/, video/
content/    app.json, house-style.md (the Studio style prompt), strings.en.json (every English UI string)
docs/       VIEW-CONTRACT.md, CHANGES-2026-12-03.md, CHANGES-2026-12-12.md (round 3), SECURITY.md, kit.html
tools/      qa.js, shot.js, navbench.js, unlock_test.js, extract_strings.js, dict_chunks.js, build_dict.js,
            build_house_style.js, fixtures.js, build_preview.py, make_brand.py, make_media.sh, render_samples.js,
            optimize_images.py
brand/      the owner's logo (original copy)
_source/    the logo and the sources for the sample media (not shipped)
```
