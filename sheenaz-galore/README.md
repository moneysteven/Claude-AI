# Sheena’z Galore: website

A static website (plain HTML, CSS and JavaScript) for Sheena’z Galore,
Nepaul’s Plaza, Shop #14, Savanna-la-Mar, Jamaica. There is no database and
no card checkout: customers fill a bag on the site and send the order to the
shop on WhatsApp.

## 1. Filling in the shop's details

Everything the owner needs to change is in **one file: `site.config.js`**.
Open it in any text editor (Notepad, TextEdit, or Hostinger's File Manager).

- Anything still written as `[Owner to fill in: ...]` shows on the website as
  a dashed, clearly marked placeholder until it is replaced.
- Change only the text between the quote marks. Keep the quote marks, commas
  and brackets as they are.
- Save the file and upload it again to the same place.

| Setting | What to write |
| --- | --- |
| `SITE_URL` | The website address, e.g. `"https://www.your-domain.com"` (no slash at the end). After setting it, run the sync tool once (section 3). |
| `WHATSAPP_NUMBER` | Digits only, with the country code and no `+`: Jamaican numbers start `1876` or `1658`. Until this is set, every WhatsApp button points to the Contact page and shows a placeholder notice. |
| `PHONE`, `EMAIL`, `OPENING_HOURS` | As you want them shown. |
| `CURRENCY_NOTE` | Shown next to prices. Change `"[Owner to confirm: JMD]"` to `"JMD"` once confirmed. |
| `CURRENCY_CODE` | `"JMD"` once confirmed. Google only receives product prices after this is set: then every piece with a price and a known status gets product data (price, and "in stock" or "out of stock"). |
| `LOGO_SRC` | Leave `""` until the high-resolution logo is uploaded to `assets/logo/`, then e.g. `"assets/logo/sheenaz-galore-logo.png"`. |
| `SHOW_LOGO_PIECES_ON_HOME` | `false` keeps the three bunny-logo pieces out of the home page's own sections: new arrivals, the Neutrals collection tile and the lookbook teaser. Change to `true` to show them. They always show in the shop and the lookbook, and in the home page's Instagram grid, which mirrors her latest posts as they are. |
| `PRODUCTS` | One block per piece: name, `status` (`"available"`, `"sold-out"` or `"unknown"`), `price` (a number such as `6000`, or `null`), sizes and colours. |
| `NEW_ARRIVALS` | The pieces shown first under "New arrivals", newest first (the piece `id`s from `PRODUCTS`). Sold-out pieces follow automatically. |
| `LOOKBOOK_ORDER` | The order of the films on the Lookbook page and in the home page teaser (piece `id`s). Only pieces with a `video` are shown, so the knit romper (photo only) is not in the lookbook. |
| `MARQUEE` | The short lines in the moving ribbon. Only write things that are true. |
| `WHATSAPP_MESSAGES` | The messages that open in WhatsApp. `piece` is used by "Order this on WhatsApp": `{name}`, `{colour}`, `{size}` and `{price}` are filled in from the shopper's choice (e.g. "…the Knit romper in Pink, size M, $6,000."). `bagIntro` starts the bag's order message, which then lists every piece and the total. `backInStock` is for sold-out pieces, `ask` for pieces whose status is still unknown. |
| `image`, `cover`, `video` (in each piece) | The shop card and the quick view use `image`. The quick view plays `video` first, then shows `cover` as a second photo when it is a different shot (a square close-up); a cover the same shape as `image` repeats the video's first frame, so it is skipped. |
| `REVIEWS` | Real customer reviews only, with their permission: `name`, `quote`, and `rating` (1 to 5, or `null` for no stars). Shown on the home and About pages; an empty list `[]` hides the section. |
| `INSTAGRAM_POSTS` | The six tiles on the home page, newest first: the post's `url`, `video: true` for a play mark, and `productId` for the piece whose photo the tile shows. |
| `SIZE_GUIDE` | Bust, waist and hips for S, M and L, in inches and centimetres. Shown on the shop page and in the size guide sheet. |
| `DELIVERY`, `PAYMENT_METHODS`, `RETURNS`, `PICKUP_HOURS` | Your own words; they appear in the FAQ. |
| `ABOUT` | Her story for the About page, in her own words: `ownerName`, `howStarted`, `whyGalore`, `fitBelief`. For the shop photo, upload it to `assets/photos/` and set `shopPhoto` (e.g. `"assets/photos/shop-front.webp"`) and `shopPhotoAlt` (what it shows). |

If a typo ever breaks `site.config.js` (a missing comma or quote mark), the
site keeps working, but products and details from the file won't show.
Undo the last change and upload again.

## 2. Uploading to Hostinger

1. In hPanel, open **File Manager** and go to `public_html`.
2. Upload everything in this folder **except** `tools/`, `partials/` and
   this `README.md` (they are only for editing; uploading them does no harm).
3. Make sure `.htaccess` is uploaded too (it is a hidden file: turn on
   "show hidden files" if you can't see it). It sets up the 404 page,
   compression and caching.

## 3. The sync tool (for whoever maintains the site)

The header, footer and shared `<head>` live in `partials/`. They are
copied into every page so the site works with no build step and shows no
layout shift. The FAQ questions live in `partials/faq.html`: all of them
go on the shop page, and those marked `data-preview` on the home page. After editing a partial, or after setting `SITE_URL`, run:

```
node tools/sync.mjs
```

(Node.js 18 or newer.) It updates the six pages, marks the current page in
the menu, makes the 404 page's links absolute, and, once `SITE_URL` is set,
adds the canonical link, the social preview image tags, `sitemap.xml` and
the sitemap line in `robots.txt`.

## 4. What's inside

```
index.html  shop.html  lookbook.html  about.html  contact.html  404.html
site.config.js          every owner setting
css/                    tokens.css (colours, type, motion), base.css, components.css, pages.css
js/                     main.js and small modules; vendor/ holds GSAP, ScrollTrigger, Lenis
fonts/                  Bodoni Moda and Jost (self-hosted, SIL Open Font Licence)
img/icons.svg           the one line-icon set
icons/, favicon.ico     made from logo-profile-pic-150px.jpg
assets/                 the shop's photos and videos, unchanged
partials/, tools/       editing only (see section 3)
```

Free and local throughout: no accounts, no paid fonts or libraries, no
trackers and no cookies. GSAP and ScrollTrigger use GSAP's free standard
licence; Lenis is MIT; the fonts are SIL OFL.
