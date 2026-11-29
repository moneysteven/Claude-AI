# Placeholders and owner checklist

Everything the site still needs from Island Lumber before launch.

**Nothing on the public pages ever shows an owner note.** Each item below also sits in the HTML as a
comment next to the element it affects, for example
`<!-- [Owner to fill in: delivery days and times, order cut-off, how to schedule] -->`. Until it is
filled, that element shows the neutral copy from the brief or stays hidden. Open any page with
`?review=1` (for example `/?review=1`) to see a small rust dot on every element that is waiting for
the owner. That view is for review only.

---

## 1. What still needs to come from the owner

| | Item | Where on the site | What the page does meanwhile | Where it gets filled in |
|---|---|---|---|---|
| [ ] | Sunday and holiday hours, and seasonal hour changes | Visit; the live open/closed label in the header and Visit | Shows "Monday to Friday, 7:30 to 4:30. Saturday, 7:30 to noon." The live label treats Sunday as closed and does not know any holidays yet. | Hours: `src/js/hours.js` (`HOURS`; holidays go in `CLOSURES` as `'YYYY-MM-DD'`). Text: `src/data/content.js` → `visit` |
| [ ] | The year the yard moved to 1 Polpis Road, other milestones, early photos, and a larger founder photo | Our Years (the odometer) | Five stops from the brief: 1965, 1975, 2015, 2024, 2026. The founder is the 160 px memorial roundel. | `src/data/content.js` → `years.stops`; photos into `media-source/` |
| [ ] | Confirm the "three generations" wording and how Charles W. Fisher II wants to be named | Our Years, the 2026 stop | Shows the brief's line: "Sixty-one years. Three generations. Led by President and Owner Charles W. Fisher II." | `src/data/content.js` → `years.stops` |
| [ ] | Updated staff list and written consent for every person shown | Behind the counter (People) | Shows the two portraits and the roster from the brief. See section 2 for consent. | `src/data/content.js` → `people` |
| [ ] | Pro desk details: charge accounts, terms, quote turnaround, delivery days and times, cut-off, minimums, unloading equipment | Pro Desk (home and `/pro/`) | The brief's Pro Desk copy and the quote form; no terms are stated. | `src/data/content.js` → `pro` |
| [ ] | Whether Lawn & Garden is a separate building, and its hours | The Yard, category 08 (home and `/products/`) | Lists the category and the Lawn & Garden line, 508-228-2670. | `src/data/content.js` → `yard.categories` |
| [ ] | Current window and door lines, and any brands no longer carried | The Yard, category 04 (home and `/products/`) | Lists the brands given in the brief. | `src/data/content.js` → `yard.categories` |
| [ ] | Google Business Profile URL and permission to quote reviews | In their words (Reviews) | Four quotes with their sources as given in the brief. No link, no stars, no rating number. | `src/data/content.js` → `reviews` |
| [ ] | Form endpoint and who receives quote requests | The quote form (home `#pro` and `/pro/`) | With no endpoint, "Send the list" opens an email to kevin@islandlumber.net with every field in the body. An attached plan has to be added to that email by hand. | `site.config.js` → `formEndpoint` (and `lumberEmail`) |
| [ ] | Employment application link and current openings | Careers (home and `/careers/`) | Benefits and "Write to Alexander at alexander@islandlumber.net." | `src/data/content.js` → `careers` |
| [ ] | Merch: which concepts go ahead, prices, sizes, where they're sold, launch date | Wear the yard (merch rail) | Four concept cards, no prices or sizes. | `src/data/content.js` → `merch` |
| [ ] | Domain and hosting access (currently Wix at islandlumber.net) | Every page: canonical link, `sitemap.xml`, `robots.txt`, Open Graph, JSON-LD | Uses `https://www.islandlumber.net`. | `site.config.js` → `origin`, then `npm run build` |
| [ ] | New photography: the yard exterior and sign, lumber sheds and stacks, loaded trucks, the paint counter, the garden centre, an aerial of 1 Polpis Road | (no single element) | The site uses the supplied photos and the two image sequences only. | Add to `media-source/photos/`, then reference the file name in `src/data/content.js` |

---

## 2. Photos of people: written consent needed

Every person shown needs to give written consent before launch. All of these photos sit behind one
switch, `SHOW_PEOPLE` (on for the pitch). `SHOW_PEOPLE=false npm run build` removes every one of
them from the pages and from `dist/`. The menu's Pro Desk preview then uses the tree-lot photo
instead. No unnamed person is given a name anywhere on the site.

| | File | Person | Where it appears |
|---|---|---|---|
| [ ] | `people/ilco-leroy-coleman-27-years.jpg` | Leroy W. Coleman (named in the brief). **Needs the person's consent.** | Behind the counter: portrait and caption |
| [ ] | `people/ilco-kevin-helping-customer.jpg` | Kevin P. Huyser (named in the brief). **Needs the person's consent.** | Behind the counter: portrait and caption |
| [ ] | `people/ilco-yard-crew-forklift-site.jpg` | Crew member, not named. **Needs the person's consent.** | Behind the counter: the wide photo "The yard, 1 Polpis Road." |
| [ ] | `people/ilco-forklift-yard-crew.jpg` | Crew member, not named. **Needs the person's consent.** | Menu: the photo preview beside "Pro Desk" (pointer devices) |
| [ ] | `people/ilco-staff-light-blue-hoodie-tree-lot.jpg` | Staff member, not named. **Needs the person's consent.** | Wear the yard: "The current ILCO hoodie, on the tree lot." |
| [ ] | `people/founder-charles-warren-fisher-memorial.png` | Memorial roundel of the founder, Charles W. Fisher. **Needs the family's consent.** | Our Years, at 1965 (160 px) |

---

## 3. Files described in the brief that were not in the upload

Parts 1 (photos), 2 (videos) and 4 (sequence frames, the colour grade LUT, the ambient audio and the
island map) arrived. **Part 3, `IslandLumber-part3-merch-and-docs.zip`, did not.** Until it does,
the site uses the stand-ins below. Each one is replaced by putting the real file where the table
says and running `npm run build`.

| Expected file | Used for | What the site does now | To use the real file |
|---|---|---|---|
| `merch/svg/01-heritage-seal-back-navy.svg` | The preloader seal that draws itself | A **stand-in seal** drawn by `scripts/build-brand.mjs`: four stroked oval rules, the island, "Island Lumber Company, Inc." and "Nantucket, Massachusetts" as outlined lettering, and a star at the yard. | Copy it to `media-source/merch/svg/` under that exact name. The build uses it automatically. The draw animates its stroked `<ellipse>` rules (as the brief describes the file); look at the preloader once to confirm. |
| `merch/svg/01-heritage-seal-chest-navy.svg` | Header mark, favicons, apple-touch icon | Simplified stand-in. | Same folder, same name. |
| `merch/svg/01-heritage-seal-back-cream.svg` | Footer seal | Stand-in in cream. | Same folder, same name. |
| `merch/mockups/*.jpg` (8 concept renderings) | Merch rail images and the hover/long-press detail | Typographic cards in each garment's colour (number, name, line, garment). The "Concept renderings. Ask at the counter." line is hidden while no renderings are shown. | Copy the eight files to `media-source/merch/mockups/` with the names in the brief (for example `01-the-yard-tee-back-hero.jpg`) and run `npm run build`. The build grades them through the house LUT; the cards then show the images (through the WebGL planes), cross-fade to the detail on hover, focus or a long-press, and open in the lightbox on a click or Enter. Alt text for all eight is already in `src/data/content.js`. (Tested with stand-in images under those names.) |
| `video/*-poster.jpg` | Posters for the two loops | Frame 0 of each clip, graded through the LUT. | Not needed. |
| `FACTS.md`, `MEDIA-LIST.md` | The verified facts and media provenance | All copy is the section 4 copy of the brief, verbatim; the site facts come from the brief. | Nothing to change. Worth a read-through against the live copy. |

The two video loops from part 2 are graded and encoded (H.264 and VP9) by `npm run grade`, but no
section of the v3 brief places them (the walk-in and the trees are image sequences), so they are
not shipped in `dist/`.

---

## 4. Settings in code

| Setting | File | Now |
|---|---|---|
| Domain for canonical URLs, sitemap, Open Graph and JSON-LD | `site.config.js` → `origin` | `https://www.islandlumber.net` (owner to confirm) |
| Quote form endpoint | `site.config.js` → `formEndpoint` | Empty: the form opens an email to kevin@islandlumber.net |
| Holiday closures for the live status | `src/js/hours.js` → `CLOSURES` | Empty |
| Show photos of people | `SHOW_PEOPLE` environment variable at build time | On (`SHOW_PEOPLE=false npm run build` turns it off) |
| Analytics | none installed | Owner's choice |
