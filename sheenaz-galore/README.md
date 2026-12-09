# Sheena’z Galore: website

A static website (plain HTML, CSS and JavaScript) for Sheena’z Galore,
Nepaul’s Plaza, Shop #14, Savanna-la-Mar, Jamaica. There is no database and
no card checkout: customers fill a bag on the site and send the order to the
shop on WhatsApp.

## 1. Filling in the shop's details

Everything the owner needs to change is in **one file: `site.config.js`**.
Open it in any text editor (Notepad, TextEdit, or Hostinger's File Manager).

- Anything still written as `[Owner to fill in: ...]` is left off the
  website until it is replaced, together with the line it belongs to (an
  "Hours" row with no hours, her story with no chapters written). To see
  every missing detail on the pages as a dashed, clearly marked note, set
  `SHOW_MISSING_DETAILS` to `true`.
- Change only the text between the quote marks. Keep the quote marks, commas
  and brackets as they are.
- Save the file and upload it again to the same place.

| Setting | What to write |
| --- | --- |
| `SITE_URL` | The website address, e.g. `"https://www.your-domain.com"` (no slash at the end). After setting it, run the sync tool once (section 3). |
| `WHATSAPP_NUMBER` | Digits only, with the country code and no `+`: Jamaican numbers start `1876` or `1658`. Until this is set, every WhatsApp button still opens WhatsApp with the message written, and the person chooses who to send it to (useful for showing the site). Once it is set, messages go straight to the shop. |
| `SHOW_MISSING_DETAILS` | `false` (the default) leaves details that are not filled in yet off the pages. `true` shows each one as a marked note, so you can see what is still missing. |
| `PHONE`, `EMAIL`, `OPENING_HOURS` | As you want them shown. |
| `CURRENCY_NOTE` | Shown next to prices. Change `"[Owner to confirm: JMD]"` to `"JMD"` once confirmed. |
| `CURRENCY_CODE` | `"JMD"` once confirmed. Google only receives product prices after this is set: then every piece with a price and a known status gets product data (price, and "in stock" or "out of stock"). |
| `SHOW_LOGO_PIECES_ON_HOME` | `false` keeps the three bunny-logo pieces out of the home page's own sections: New in and the collection tiles (a collection with nothing left to show is hidden). Change to `true` to show them. They always show in the shop and the lookbook, and in the home page's Instagram grid, which mirrors her latest posts as they are. |
| `PRODUCTS` | One block per piece: name, `status` (`"available"`, `"sold-out"` or `"unknown"`), `price` (a number such as `6000`, or `null`), sizes and colours. |
| `SPOTLIGHT` | The piece shown large on the home page, with its film, price, a line about it and its studio photos. Use an available piece's `id`; `""` leaves the section out. |
| `NEW_ARRIVALS` | The pieces shown first under "New in", newest first (the piece `id`s from `PRODUCTS`). Sold-out pieces follow automatically. |
| `LOOKBOOK_ORDER` | The order of the films on the Lookbook page (piece `id`s). Only pieces with a `video` are shown, so the knit romper (photo only) is not in the lookbook. |
| `ANNOUNCEMENT` | The short lines in the plum bar across the top of every page. Only write things that are true. Phones show the first and the last. |
| `WHATSAPP_MESSAGES` | The messages that open in WhatsApp. `piece` is used by "Order this on WhatsApp": `{name}`, `{colour}`, `{size}` and `{price}` are filled in from the shopper's choice (e.g. "…the Knit romper in Pink, size M, $6,000."). `bagIntro` starts the bag's order message, which then lists every piece and the total. `backInStock` is for sold-out pieces, `ask` for pieces whose status is still unknown. |
| `description` (in each piece) | One or two lines about the piece, shown on its product page and in the spotlight. Describe only what can be seen (fabric, neckline, length); never invent sizes or materials. |
| `gallery` (in each piece) | The studio photos, in order: the first is the shop card and the product page's main photo, the second shows when a mouse hovers the card. Each has `view` ("Front", "Back", "Close-up"…), `colour` when the piece comes in more than one (choosing a colour on the product page shows its photo), the photo `src` and a smaller `src480`, and its `width` and `height`. |
| `image`, `cover`, `video` (in each piece) | `video` is the film shown last in each gallery and in the lookbook; `image` is its first frame (shown until the film plays). `cover` is the square photo used for the Instagram tiles. |
| `REVIEWS` | Real customer reviews only, with their permission: `name`, `quote`, and `rating` (1 to 5, or `null` for no stars). Shown on the home page and the boutique page (`about.html`); an empty list `[]` hides the section. |
| `INSTAGRAM_POSTS` | The six tiles on the home page, newest first: the post's `url`, `video: true` for a play mark, and `productId` for the piece whose photo the tile shows. |
| `SIZE_GUIDE` | Bust, waist and hips for S, M and L, in inches and centimetres. Shown on the shop page and in the size guide sheet. |
| `DELIVERY`, `PAYMENT_METHODS`, `RETURNS`, `PICKUP_HOURS` | Your own words; they appear in the FAQ. |
| `ABOUT` | Her story for the boutique page (`about.html`), in her own words: `ownerName`, `howStarted`, `whyGalore`, `fitBelief`. For the shop photo, upload it to `assets/photos/` and set `shopPhoto` (e.g. `"assets/photos/shop-front.webp"`) and `shopPhotoAlt` (what it shows). |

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
index.html  shop.html  product.html  lookbook.html  about.html  contact.html  404.html
site.config.js          every owner setting
css/                    tokens.css (colours, type, corners, shadows, glass, motion),
                        base.css, components.css, pages.css, store.css (cards, product
                        pages, the home sections and the footer)
js/                     main.js and small modules; vendor/ holds Lenis (smooth scrolling)
fonts/                  Libre Caslon Display and Hanken Grotesk (self-hosted, SIL Open Font Licence)
img/                    icons.svg (line icons, plus the wordmark and SG monogram),
                        canvas.svg (the monogram pattern), wordmark.svg, monogram.svg
icons/, favicon.ico     the SG monogram on Galore plum
assets/                 the shop's photos and videos, unchanged; assets/photos/studio/
                        holds the studio product photos made from them (below)
partials/, tools/       editing only (see section 3)
```

Free and local throughout: no accounts, no paid fonts or libraries, no
trackers and no cookies. Lenis is MIT; the fonts are SIL OFL. The wordmark
and the SG monogram were drawn for the shop from the Prata typeface (SIL OFL,
licence in `fonts/`).

### Product pages and studio photos

Every piece has its own page, `product.html?piece=<id>` (the `id` from
`PRODUCTS`), built from `site.config.js`: a gallery of studio photos and the
film, a full-screen zoom, colour and size, "Add to bag" and "Order on
WhatsApp", the details, "You may also like" and "Recently viewed" (kept in
the visitor's browser only). Shop cards open it; the "Quick view" button on
a card still opens the quick view.

The studio photos in `assets/photos/studio/` were made from the shop's own
videos and photos: the sharpest frame of each angle, the mannequin and piece
cut out and set on a plain warm backdrop with a soft shadow. Nothing about
the pieces was changed or invented. The knit romper photos had the
@sheenaz.galore handle and an emoji over them; those were painted out.
New photos from the shop (taken against a plain wall) can replace them at
any time: put them in `assets/photos/` and point the piece's `gallery` at
them.

### How it looks in each browser

Everything works in every current browser. A few finishing touches depend
on the browser, and where one is missing the site still looks finished:

- **Continuous (squircle) corners**: Chrome and Edge draw the soft
  Apple-style corners. Safari and Firefox draw ordinary rounded corners of
  the same size.
- **Frosted glass** (the header, buttons over film, the blurred page behind
  the menu): all current browsers. Without it, the header is solid paper.
- **Collection tiles that grow into place as you scroll**: Chrome, Edge and
  Safari 26. Elsewhere the tiles are simply there.
- **The page rising like a sheet between pages**: Chrome, Edge and Safari 18.2
  or later. Elsewhere pages fade.

With "Reduce motion" turned on in the phone's or computer's settings, the
site keeps still: no scroll effects, no pointer light, and panels fade
instead of sliding.
