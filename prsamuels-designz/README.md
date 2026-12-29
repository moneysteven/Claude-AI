# PRSamuels Designz store

Static store for physical, laminated classroom charts. Plain HTML, CSS and
ES modules. No online payment and no digital files for sale.

**Works now:** the 3D hero, home page, shop, product page, cart, checkout, order
tracking, custom and school requests, and the owner dashboard. Also the classroom wall
(`core/wall.js`, `pages/wall.js`, `css/wall.css`), kept on the customer's device.

## How it is connected

The website and the dashboard share one set of data.

- **Demo mode** (now): everything is kept in the visitor's own browser. Changes in the
  dashboard show on the website in that browser only, and real orders do not arrive.
- **Connected:** follow `supabase/README.md` once. Everything then lives in Supabase.

`site/data/products.js` and `site/site.config.js` are only the starting values. The
dashboard's changes win over them.

- `site/owner/`: the dashboard. Open it at `/owner/`.
- `site/assets/js/core/`: the shared data code. `backend.js` picks demo or Supabase.
- `supabase/setup.sql`: tables, security rules, and the functions that take orders.
- `site/assets/css/owner.css`: dashboard layout. Its glass, colours, buttons and
  fields come from the shop's own stylesheets.

Photos are shrunk and watermarked in the owner's browser. The original is never uploaded.

## The 3D hero

- `site/assets/js/scene/journey.js`: positions, camera path and timing.
- `site/assets/js/scene/gallery.js`: charts, light, pearls and rings. `silk.js`: the silk.
- The owner's featured charts hang here, first one in the middle. Samples fill the rest.
- Test a fixed quality with `index.html?scene=2` (full), `1`, `0` or `still`.
- `npm install`, then `npm run vendor` rebuilds the library bundles and `npm run art`
  redraws the sample charts. Neither is needed to host the site.

## The look

One quiet palette, set in `site/assets/css/tokens.css`: ivory, linen, stone, oat,
taupe and charcoal, with champagne and sage as accents, on
one liquid glass material (`glass.css`). Fraunces for headings, Hanken
Grotesk for everything else, Caveat for the logo only. `tools/art/render.mjs`
holds the one style shared by all sample charts. Uploaded charts keep their own
colours.

## When the web address is known

Put it in `site/site.config.js` as `webAddress: 'https://www.example.com'`, then run
`npm run build` and upload `site/`. That adds the sitemap, each page's address and the
link picture. Uploading works without it, but shared links may show no picture.
`node tools/art/share.mjs` redraws that picture. Sample charts ask search engines to skip them.

## Folders

- `site/` is the website. Its contents are what gets uploaded to Hostinger.
- `site/site.config.js` holds the starting settings and the two Supabase values.
- `site/data/products.js` holds the starting grades, subjects, charts and bundles.
- `supabase/` is the database setup. Never upload it with the site.
- `tools/` is for building only. Never upload it.

## Look at it on a computer

The site needs a web server (opening the files directly will not work):

```bash
npm start
```

Then open http://localhost:4173

## Change a page

Edit `tools/pages/`, or `tools/build.mjs` for the shared header and footer, then:

```bash
npm run build
```
