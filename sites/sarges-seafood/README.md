# Sarge's Seafood: website

A one-page site for Sarge's Seafood: opening intro, video hero, menu, gallery, visit card and an order popup.
Plain HTML, CSS and JavaScript. No build step. Open `index.html` or upload the folder to any static host.

## What's where

```
index.html                 the page (all text you see is here, except the menu, hours and contact details)
css/styles.css             design: colours and fonts are at the top (:root)
js/main.js                 behaviour + THE DATA BLOCK at the very top (phone, WhatsApp, address, hours, menu)
assets/img/                photos (WebP in 480/960 px + a JPG fallback), logo, posters, share image (og.jpg)
assets/video/              intro, hero, "Craving" band and gallery videos (MP4 + WebM)
content/business.json      every fact we have about the business + the list of what's missing
content/media.json         what each photo/video is and where it's used
tools/                     scripts that rebuild the media and test the site
_source/                   the original photos and videos (not used by the page, not in the zip)
favicon.ico, favicon-32.png, apple-touch-icon.png
```

## Fill in the missing details (phone, WhatsApp, address, hours, menu, socials)

Open `js/main.js` and edit the `SITE` block at the top. Everything else updates by itself:

| Set this | And the site gets |
|---|---|
| `phone: '(876) 555-1234'` | tap-to-call row in the order popup, CALL NOW button in Visit, phone in the footer |
| `whatsapp: '18765551234'` | "Order on WhatsApp" with a pre-written message; the phone floating button becomes WhatsApp |
| `address` + `mapQuery` | the address, a GET DIRECTIONS button and a live Google Map (replaces the night photo) |
| `hours: { fri: [['12:00','22:00']] }` | the hours table, today's row highlighted, and an OPEN NOW / CLOSED NOW badge (Jamaica time) |
| `orderLinks: [{ label, note, url }]` | delivery/order app rows at the top of the order popup |
| `socials` | Instagram / Facebook / TikTok icons in the footer |
| `menu` | the searchable menu. Add `price: 'JMD $1,800'` to show prices with dotted leaders |

Then also update, in `index.html`:
- the hero eyebrow (`Sarge's Seafood · Now open` → the town and parish),
- the Visit heading (`Come see us.` → `Find us in [Town].`),
- the JSON-LD block in `<head>` (add `telephone`, `address`, `openingHoursSpecification`, `url`, `sameAs`),
- `<link rel="canonical">` and `og:url` once the domain is known.

Search for `TODO` to find every spot.

## Colours and fonts

Top of `css/styles.css`. The page is bright and sunny: sections alternate `--bg` (warm white), `--bg-sky` (pale sky)
and `--bg-sun` (pale sunshine), and the footer is `--brand` (building yellow). `--sea` (building blue) colours the accent
words, `--coral` (logo red) the small labels, `--fg` the text. Only the video areas (intro, hero, "Craving" band) keep a
dark tint, set by `--shade`, so white text stays readable. Fonts: Anton (headlines) + DM Sans (text), from Google Fonts.

## Swap photos or videos

1. Put the new originals in `_source/`, named by what they show (e.g. `product-curry-lobster.jpg`).
2. Photos: `python3 tools/optimize_images.py _source/product-curry-lobster.jpg assets/img`, then copy an existing
   `<picture>` block in `index.html` and change the file names, width/height and alt text.
3. Hero, "Craving" band and gallery videos: edit the times/crops in `tools/make_media.sh` and run `bash tools/make_media.sh`.

## The opening intro

It plays once per visit: the girl holding up the keys (real speed), then quick cuts (NOW OPEN sign, the boat,
the lobster, the foil trays, the seafood plate, opening night), then the logo, then the site wipes in. About 6 s.
Skip intro button and Esc skip it. It never plays with reduced motion, data saver or JavaScript off.

- Rebuild it: edit `SHOTS` in `tools/make_intro.py` and run `python3 tools/make_intro.py` (needs ffmpeg).
- Turn it off: delete the `<div class="opener">…</div>` block and the small `<script>` right after it in `index.html`.

## Test

`node tools/qa.js . qa` serves the site, scrolls it at 375 / 768 / 1440 px, saves screenshots to `qa/`
and fails on console errors, missing files, broken images, images without alt, broken #links or sideways scrolling.

## Walkthrough video

`node tools/record_walkthrough.js . walkthrough desktop` records the site from start to finish (intro, every section,
a few clicks) and saves `walkthrough-desktop.mp4` at 1920x1080. Use `phone` instead of `desktop` for a 1080x1920
vertical version for Instagram / WhatsApp status. Needs Playwright and ffmpeg. Takes about 2 minutes.

## Deploy

- **Netlify Drop:** drag this folder onto https://app.netlify.com/drop
- **Vercel:** `npx vercel` in this folder
- **GitHub Pages:** push the folder to a repo, then Settings → Pages

## Footer credit

The footer uses the text credit "Website by Steven Scale Solutions" because `done-by-sss.jpg` wasn't in the repo or
the uploads. To use the image: put it in `brand/` (or `_source/`), run
`python3 tools/optimize_images.py _source/done-by-sss.jpg assets/img`, and replace the `credit--text` link in the
footer with the `<a class="credit">…<picture>…</picture></a>` block from the master prompt.
