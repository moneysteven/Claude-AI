# PRSamuels Designz store

Static store for physical, laminated classroom charts. Plain HTML, CSS and
ES modules. No online payment and no digital files for sale.

**Status:** the live 3D classroom hero, header, search, Browse menu,
shop with filters, simple product page, cart, sample artwork and the demo data layer work. The 3D product view,
checkout, tracking, the wall builder, request forms and the owner dashboard are
still to be built.

## The 3D classroom

- `site/assets/js/scene/journey.js`: which charts hang (5 on desktop, 3 on
  phones), the camera path, positions and timing.
- `site/assets/js/scene/classroom.js`: wall, floor, daylight, satin charts, quality steps.
- `node tools/art/render.mjs --hero` redraws the sharper copies used in the hero.
- `site/assets/js/ui/motion.js` and `css/tokens.css`: the one set of curves and
  timings that every animation uses.
- `site/assets/js/pages/home.js`: captions, scroll and fallbacks.
- Test a fixed quality with `index.html?scene=2` (full), `1`, `0` (lightest) or
  `still`. Without it, quality adjusts to the visitor's device.
- `npm install`, then `npm run vendor` rebuilds the Three.js and GSAP bundles and
  `npm run art` redraws the sample charts. Neither is needed to host the site.
- `tools/later/` holds earlier home page sections, not part of the site.

## The look

One quiet palette, set in `site/assets/css/tokens.css`: ivory, linen, stone, oat,
taupe and charcoal, with sage as the only accent. Fraunces for headings, Hanken
Grotesk for everything else, Caveat for the logo only. `tools/art/render.mjs`
holds the one style shared by all sample charts. Uploaded charts keep their own
colours.

## Folders

- `site/` is the website. Its contents are what gets uploaded to Hostinger.
- `site/site.config.js` holds every setting, and each `[Owner to fill in]` item.
- `site/data/products.js` holds grades, subjects, products and bundles.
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
