# Foton heavy-truck sales site (Jamaica)

A fast, static, mobile-first website for selling Foton heavy trucks in Jamaica:

- catalogue with category filters (Tippers, Refrigerated, Tractor Heads, Cargo, Mixers)
- 11 model pages built only from the verified data in `src/data/trucks.json`
- side-by-side **Compare** (2–3 trucks, published fields only)
- **Quote / finance request** form, with email and WhatsApp fallbacks
- **Checkout** for a reservation deposit or full payment on a hosted Fygaro (default) or Stripe page, with no card fields on this site
- floating **WhatsApp** button (hidden until you add a number)
- placeholder **Terms**, **Privacy** and **Deposit/refund** pages for your attorney
- SEO: unique titles and descriptions, Open Graph, JSON-LD (Organization, Vehicle), `sitemap.xml`, `robots.txt`, clean URLs, 404 page

Built with [Astro](https://astro.build) (static output, no client framework). Images are converted to responsive AVIF/WebP at build time.

---

## ⚠️ Brand authorisation: read before going live

ATL Automotive Group is the Regional Master Dealer for Foton in Jamaica and several Caribbean territories. Key Motors Ltd, 29 Hagley Park Road, Kingston 10, is the local Jamaican dealer for Foton medium- and heavy-duty commercial vehicles (source: ATL Automotive, June 2024).

Publishing Foton's name, logo or official product images to sell trucks needs **written dealer authorisation** from Foton and/or those distributors. Until you have it, the site shows a notice on every page that it is an independent sales site, not the official Foton or Key Motors storefront. Leave `fotonAuthorisation.confirmed` as `false` until the authorisation is in writing (see below).

---

## Run it

Requires Node.js 22.23.4 or newer.

```bash
npm install
```

```bash
npm run dev
```

Development server at http://localhost:4321.

```bash
npm run build
```

Static site in `dist/`. The build lists any business details that are still blank.

```bash
npm run preview
```

Serves the built `dist/` locally.

## 1. Fill in your business details

Everything about the business is in **`src/data/site.config.ts`**. Each field has a comment. All identity fields start blank, and the site hides anything blank: no phone number, email, address, WhatsApp number or logo is ever invented.

| Field | What it does |
| --- | --- |
| `businessName`, `tradingName`, `tagline` | Header, footer, page titles, Organization JSON-LD (omitted while blank) |
| `phone`, `email`, `whatsappNumber` | Contact links. `whatsappNumber` is digits only in international format (e.g. `1876…`); while blank, all WhatsApp buttons are hidden |
| `addressLine1`, `addressLine2`, `city`, `parish`, `country` | Footer address and JSON-LD |
| `hoursText` | Opening hours text |
| `siteUrl` | Your public URL, e.g. `https://www.example.com`. Needed for the sitemap, canonical links and social-share images. You can also pass `SITE_URL=… npm run build` |
| `social.*` | Social profile URLs |
| `quoteFormEndpoint` | Where the quote form posts (see §5) |
| `legalEntityName`, `legalAddress` | Used on the terms / privacy / refund pages |
| `currencyPrimary`, `currencySecondary` | Order of JMD / USD on price blocks |
| `reservationDepositDefaultJmd/Usd` | Standard deposit for trucks without their own |
| `paymentProvider` and payment fields | See [PAYMENTS.md](PAYMENTS.md) |
| `fotonAuthorisation` | See §4 |

## 2. Set prices

Foton does not publish retail prices, so every price lives in **`src/data/prices.json`**, one record per truck:

```json
{
  "id": "auman-gtl-8x4-dump",
  "price_jmd": "",
  "price_usd": "",
  "deposit_jmd": "",
  "deposit_usd": "",
  "fygaro_deposit_link": "",
  "fygaro_full_link": "",
  "stripe_deposit_link": "",
  "stripe_full_link": ""
}
```

- Numbers only, commas allowed: `"12500000"` or `"12,500,000"`.
- Blank price → the site shows **Price on request**.
- Blank deposit → the standard deposit from `site.config.ts` is used (if set).
- A badly typed amount or link stops the build with a message naming the truck and field, so a typo can't go live.

## 3. Payments (Fygaro or Stripe)

See **[PAYMENTS.md](PAYMENTS.md)**: how to create a Fygaro payment link for a deposit or a full balance, where to paste it, the Stripe alternative, and the return page to set.

## 4. Logo and the Foton mark

- **Your logo:** put the file in `public/` (e.g. `public/logo.svg`) and set `logoPath: '/logo.svg'`. Until then the header shows your business name as text.
- **Foton mark (optional):** the official wordmark is at `public/images/foton-logo.webp`. Setting `fotonLogoPath: '/images/foton-logo.webp'` shows it small as a "Manufacturer" badge next to your own name, never as your logo. Only do this once you are authorised.
- **Authorisation:** when you hold written authorisation, set

  ```ts
  fotonAuthorisation: {
    confirmed: true,
    statement: 'The exact wording your agreement allows, e.g. your dealer status',
  },
  ```

  The site then shows your statement word for word in place of the independent-site notice. It never writes "official dealer" on its own.

## 5. Quote form

The form works without a backend, in this order of preference:

1. **`quoteFormEndpoint` set** (e.g. a free [Formspree](https://formspree.io) form URL): the form posts there and shows a thank-you message.
2. **Only `email` set:** the form opens the visitor's email app with the request filled in.
3. **Only `whatsappNumber` set:** the form opens WhatsApp with the request filled in.

When a WhatsApp number is set, a **"Send on WhatsApp instead"** button is always offered as well. The form never asks for card details.

## 6. Truck data and images

- `src/data/trucks.json` is the verified data supplied with the brief. **Do not add models or fill in blank specs**; the site shows only published fields and links each model to its source.
- Spec labels and grouping: `src/data/spec-labels.ts`.
- Alt text and captions for every photo: `src/data/image-meta.ts`.
- Official photos: `src/assets/trucks/` (originals, untouched). `scripts/crop-images.mjs` makes clean crops of the Galaxy brochure stills (removing brochure text and QR codes) and trims empty canvas around studio cut-outs into `src/assets/derived/`. Run `npm run images` if you change the originals.
- Image rules from the brief (e.g. no Aumark S photos on the BJ1186 page, no Galaxy photos on the EST-A page) are checked at build time in `src/lib/images.ts`.
- Models with no official photo (3546 tipper, 3640 mixer, EST-A) show a typographic placeholder, never another model's photo.
- Credits and sources: `docs/credits.md`. The original brief is kept at `docs/brief.md`.

## 7. Deploy

It's a plain static site, so any static host works (Netlify, Cloudflare Pages, Vercel, GitHub Pages, S3…):

- **Base directory:** `foton-trucks`
- **Build command:** `npm run build`
- **Output directory:** `dist`
- **Environment variable (optional):** `SITE_URL=https://your-domain`

`404.html` is produced at the root; Netlify, Cloudflare Pages and Vercel use it automatically.

## Before going live: checklist

- [ ] Written Foton / distributor authorisation obtained, or the independent-site notice left on
- [ ] Business details, `siteUrl` and logo filled in
- [ ] Prices and deposits set (or deliberately left as Price on request)
- [ ] Payment links created, tested once with a small amount, and return URL set ([PAYMENTS.md](PAYMENTS.md))
- [ ] Quote form tested end to end
- [ ] Terms, Privacy and Deposit/refund pages reviewed by a Jamaican attorney and the "Placeholder for legal review" notes removed (`src/pages/legal/`, `src/components/LegalPage.astro`)

## Project layout

```
src/
  data/       site.config.ts · prices.json · trucks.json · image-meta.ts · spec-labels.ts
  lib/        catalog, pricing/payment rules, image rules, site helpers
  components/ header, footer, cards, gallery, placeholders, notices
  pages/      index · trucks/ · compare · quote · checkout/ · legal/ · about-this-site · 404 · sitemap.xml · robots.txt
  assets/     trucks/ (official originals) · derived/ (crops)
scripts/      crop-images.mjs
docs/         credits.md · brief.md
```
