# PRSamuels Designz store

Static store for physical, laminated classroom charts. Plain HTML, CSS and
ES modules. No online payment and no digital files for sale.

**Status: Stage 1 of 5.** Header, search, grade menu, page transitions and
the demo data layer work. Pages with a dashed note are finished in later stages.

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
