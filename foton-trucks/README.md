# Foton heavy-truck sales site (Jamaica)

A fast, mobile-first static website for selling FOTON heavy trucks in Jamaica. It has a catalogue with category filters, a page for each of the 11 models, side-by-side compare, a quote form, WhatsApp contact, and online reservation deposits or full payments through a hosted payment page (Fygaro by default, Stripe optional).

Built with [Astro](https://astro.build) and plain CSS/JS. No CMS, no database, no server: `npm run build` produces a folder of static files you can host anywhere.

> ### ⚠️ Authorisation reminder — read before going live
> ATL Automotive Group is the Regional Master Dealer for Foton in Jamaica and several Caribbean territories. Key Motors Ltd (29 Hagley Park Road, Kingston 10) is the local dealer for Foton medium- and heavy-duty commercial vehicles (source: ATL Automotive, June 2024).
>
> Publishing Foton's name, logo or official product photos to sell trucks needs **written dealer authorisation** from Foton and/or those authorised distributors. Until you have it, every page shows a notice that this is an independent sales site, not the official Foton or Key Motors storefront, and that brand use is subject to authorisation. Don't remove it. Once you hold written authorisation, update `authorisation` in `src/data/site.config.ts` (see below). Never set `officialFotonDealer: true` unless Foton or its distributor has appointed you an official dealer in writing.

---

## Quick start

You need [Node.js](https://nodejs.org) **22.23.4 or newer**.

```bash
cd foton-trucks
npm install
npm run dev      # local site at http://localhost:4321 (reloads as you edit)
npm run build    # static site written to dist/
npm run preview  # serve dist/ locally to check the build
```

`dev` and `build` first run two helpers automatically:

- `npm run images` crops and sizes the official photos from `images/` into `src/assets/trucks/`.
- `npm run check:data` checks the data rules (right photo on the right model, prices typed correctly, no secret keys in the config). It **stops the build** if something is wrong, with a message saying what to fix.

After `build`, `scripts/check-output.mjs` scans the finished model and checkout pages and fails if any of them shows (or uses as its share image) a photo of a different model. `npm run typecheck` runs Astro's type checker.

## 1. Fill in your business details

Open **`src/data/site.config.ts`**. Every business field starts blank on purpose. Fill in only real details — nothing is invented for you.

| Field | What it does when filled | When blank |
|---|---|---|
| `businessName`, `tradingName`, `tagline` | Header, footer, page titles, Organization structured data | A generic "Heavy Trucks · Sales · Jamaica" label is shown; no company name is published |
| `siteUrl` | Canonical links, sitemap, share-preview images | Sitemap lists no URLs; set it before launch |
| `phone`, `email` | Footer, quote page, legal pages | Hidden |
| `whatsappNumber` | Floating WhatsApp button + "WhatsApp about this truck" buttons. **Digits only**, international format, e.g. `1876XXXXXXX` | Every WhatsApp button is hidden |
| `addressLine1/2`, `city`, `parish`, `country`, `hoursText` | Footer and structured data | Hidden |
| `logoPath` | Your logo in the header | Your business name is shown as text |
| `fotonLogoPath` | Small Foton manufacturer mark in the hero and footer | Hidden (set to `''`) |
| `social` | Footer links | Hidden |
| `currencyPrimary` / `currencySecondary` | Order prices are shown in (`JMD` first by default) | — |
| `quoteFormEndpoint` | Where the quote form posts (see below) | The form opens the visitor's email app addressed to `email`, and offers WhatsApp |
| `legalEntityName`, `legalAddress` | Used on the legal pages | Shown as highlighted `[placeholders]` |
| `authorisation` | Changes the authorisation notice | "Independent sales site" notice |

### Replace the logo

1. Put your logo file (SVG or PNG, ideally on a transparent background, readable on dark grey) in `public/brand/`, e.g. `public/brand/logo.svg`.
2. Set `logoPath: '/brand/logo.svg'`.
3. Don't use the Foton logo as your company logo. The Foton mark (`public/images/foton-logo.webp`) may only appear as a manufacturer mark, next to the authorisation notice, via `fotonLogoPath` — set that to `''` to hide it until you're authorised.

### Quote form

The form works without a backend:

- **Recommended:** create a free form at [Formspree](https://formspree.io) (or Basin, Getform, etc.), copy its endpoint (`https://formspree.io/f/xxxxxxx`) into `quoteFormEndpoint`. Submissions arrive by email. The form includes Formspree's `_gotcha` spam trap and `_subject` field.
- **No endpoint:** the form opens the visitor's email app with the enquiry filled in, addressed to `email`.
- Either way, if `whatsappNumber` is set, visitors can **send the same enquiry by WhatsApp** in one tap.
- The form never asks for card or bank details.

## 2. Set prices and deposits

Foton doesn't publish retail prices for these trucks, so **every price starts blank** and the site shows **Price on request**.

Edit **`src/data/prices.json`** — one record per truck id:

```json
{
  "id": "auman-gtl-8x4-dump",
  "price_jmd": "",
  "price_usd": "",
  "deposit_jmd": "",
  "deposit_usd": "",
  "payment_links": { "fygaro_deposit": "", "fygaro_full": "", "stripe_deposit": "", "stripe_full": "" }
}
```

- Numbers only, no `J$`/`US$`: `"18500000"` or `"18,500,000"`. A typo stops the build with a clear message.
- Fill JMD, USD or both. The primary currency (`currencyPrimary`) is shown first.
- `deposit_*` blank → the truck uses `reservationDepositDefaultJmd` / `…Usd` from `site.config.ts`, if set.
- **Pay in full** appears on a truck's page only when its price is set. Online payment buttons appear only when the matching payment link is set too — see `PAYMENTS.md`.
- Never put a guessed price in. Blank is always safe.

## 3. Set up payments (Fygaro or Stripe)

See **[PAYMENTS.md](PAYMENTS.md)**. In short: create a fixed-amount payment link in Fygaro (default) or a Stripe Payment Link for each deposit / full amount, paste it into `prices.json`, and set `paymentProvider` in `site.config.ts`. Card details are only ever entered on the provider's hosted page.

## 4. Trucks, photos and specifications

- **`src/data/trucks.json`** — the 11 models with verified specifications, copied exactly from the brief. Every page is built from this file. Don't add models or fill in blank specs; the site only shows fields the source published.
- **`src/data/model-notes.json`** — customer-facing notes per model (the source name in "Specifications as published by …", the "Light & medium" label on the Aumark S, photo caveats).
- **`src/data/spec-labels.ts`** — labels and grouping for the spec tables and compare page. Values are never changed (bare numbers only get thousands separators).
- **`images/`** — the official photos, untouched. **`src/data/images.json`** holds alt text, captions and crops for each photo (brochure stills are cropped to remove brochure text and QR codes). See `IMAGE-CREDITS.md` for sources.

Photo rules enforced by `npm run check:data` (from the brief):

- Each model's gallery uses only the photos listed for it in `trucks.json`. Models without an official photo (3546 tipper, 3640 mixer, EST-A) show a typographic placeholder, never another truck's photo, and share a neutral "Official photo not yet available" preview image on social media/WhatsApp. "Other models" cards on a model page are text-only for the same reason.
- The light Aumark S tipper photo is never used on a heavy tipper; the Aumark S refrigerated photos never appear on the Auman D BJ1186; no Galaxy/Galaxus photos on the EST-A; the 6056 photo only on the 6056; the mixed-range image only on the About page.

## 5. Legal pages

`/legal/terms/`, `/legal/privacy/` and `/legal/deposits-refunds/` are **placeholders**. Each starts with "Placeholder for legal review — have a Jamaican attorney review before the site goes live." Text in highlighted `[brackets]` must be completed by you and your attorney. Edit them in `src/pages/legal/`.

## 6. Deploy

`npm run build` writes a static site to `dist/`. Upload that folder to any static host — Netlify, Cloudflare Pages, Vercel, GitHub Pages or your own server:

- **Build command:** `npm run build`
- **Output directory:** `dist`
- **Node version:** 22.23.4+

URLs are clean with trailing slashes (`/trucks/auman-r-bj4269/`). The host should serve `dist/404.html` for missing pages (Netlify, Cloudflare Pages and Vercel do this automatically). `public/_headers` adds basic security headers on Netlify and Cloudflare Pages.

Before launch:

- [ ] Written authorisation from Foton / the authorised distributors (and `authorisation` updated)
- [ ] Business details and `siteUrl` filled in
- [ ] Prices/deposits and payment links set (or left blank on purpose)
- [ ] A test payment completed end to end
- [ ] Legal pages reviewed by a Jamaican attorney

## What's where

```
foton-trucks/
├─ images/                  Official photos as supplied (originals)
├─ public/                  Copied as-is (favicon, Foton mark, your logo in public/brand/)
├─ scripts/
│  ├─ prepare-images.mjs    Crops/sizes photos → src/assets/trucks/ (generated, git-ignored)
│  └─ check-data.mjs        Data and photo-rule checks
├─ src/
│  ├─ data/
│  │  ├─ site.config.ts     ← your business details, payment switch, authorisation
│  │  ├─ prices.json        ← prices, deposits, payment links
│  │  ├─ trucks.json        Verified truck data (11 models)
│  │  ├─ model-notes.json   Customer-facing notes per model
│  │  ├─ images.json        Alt text, captions, crops
│  │  └─ spec-labels.ts     Spec table labels/groups
│  ├─ components/           Header, footer, cards, gallery, spec table, …
│  ├─ layouts/              Page shell with SEO tags and JSON-LD
│  ├─ lib/                  Pricing, payment-link, WhatsApp and SEO helpers
│  ├─ pages/                One file per page/route
│  └─ styles/global.css     Design tokens and styles
├─ PAYMENTS.md
├─ IMAGE-CREDITS.md
└─ docs/original-brief.txt  The brief this site was built from
```

### Pages

| URL | Page |
|---|---|
| `/` | Home: hero, categories, featured models, Galaxy spotlight, how buying works |
| `/trucks/` and `/trucks/category/<tippers\|refrigerated\|tractor-heads\|cargo\|mixers>/` | Catalogue and category filters (work without JavaScript) |
| `/trucks/<id>/` | Model page (11): gallery, published specs, source line, price block, actions |
| `/compare/` | Pick 2–3 trucks, compare published fields (`/compare/?ids=a,b,c`) |
| `/quote/` | Quote / finance enquiry form (`/quote/?model=<id>&type=deposit`) |
| `/checkout/<id>/` | Deposit / full payment hand-off (not indexed) |
| `/thank-you/` | Return page after payment (not indexed) |
| `/about/` | Authorisation, Foton in Jamaica, specification sources, image credits |
| `/legal/…` | Terms of sale, privacy policy, deposits/refunds/cancellations |
| `/sitemap.xml`, `/robots.txt`, `/404.html` | Utilities |

## Privacy and cookies

The site sets no cookies, loads no analytics or third-party scripts, and self-hosts its fonts. External requests happen only when a visitor submits the quote form (to your form endpoint), taps WhatsApp, or continues to the payment provider. If you add analytics later, update the privacy policy and footer.
