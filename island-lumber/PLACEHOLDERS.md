# Placeholders and owner checklist

Everything the site still needs from Island Lumber (or from Steven Scale Solutions) before launch.
Visible notes on the site look like this: `[Owner to fill in: …]`. They are deliberate in the pitch
and are listed in full below. `npm run qa:audit` prints the live list from the built pages.

---

## 1. Files that were not in the upload

The brief describes one zip, `IslandLumber-website-photos.zip`. Two parts arrived:
part 1 (`photos/`, `people/`) and part 2 (`video/*.mp4`). These were not included:

| Expected file | Used for | What the site does until it arrives |
|---|---|---|
| `merch/svg/01-heritage-seal-back-navy.svg` | Hero seal draw-on | A **stand-in seal**, drawn by `scripts/build-brand.mjs` from the brief's description: oval, twisted-rope border, "Island Lumber Company, Inc." on top, "Nantucket, Massachusetts" below, and a line map of Nantucket, Tuckernuck and Muskeget plotted from real shoreline data (GSHHG), with a star at 1 Polpis Road. Its lettering is Newsreader and Archivo, outlined; there is no blackletter. |
| `merch/svg/01-heritage-seal-chest-navy.svg` | Header mark, favicon set, apple-touch-icon | Stand-in (simplified oval and island). |
| `merch/svg/01-heritage-seal-back-cream.svg` | Footer seal | Stand-in, in cream. |
| `merch/mockups/*.png`, `merch/png/*.png` | Merch rail | Typographic cards: name, piece, one line, colour swatch. |
| `merch/merch-board.png` | Not shown on the site (per the brief) | Nothing needed. |
| `FACTS.md` | The verified fact list | Copy uses only facts written in the brief itself (section 5). See the ledger in section 5 below. |
| `video/*-loop-720-poster.jpg` | Video posters | Extracted **frame 0 of each real clip** with ffmpeg, no edits. |

**To use the real seal:** copy the three SVGs to `src/media-source/merch/svg/` with those exact
names and run `npm run build`. The script detects them, uses them instead of the stand-in, and tags
their stroked paths for the draw-on animation (fills fade in). Check the hero once: if the supplied
SVG draws its outlines as fills rather than strokes, they will fade in rather than draw.

**To show the merch mockups:** add the PNGs under `src/media-source/merch/mockups/`, list them in
`scripts/build-media.mjs` (`IMAGES`), and swap the typographic face in
`src/templates/sections/merch.njk` for `{{ picture('merch/mockups/<file>.png', …) }}`.

**Visit map:** the brief asks for the island outline taken from the seal SVG. Since the SVG was missing,
the map uses the GSHHG shoreline (the same data as the stand-in seal), which also puts the yard star
at its true coordinates.

---

## 2. Owner notes visible on the site (15)

| Placeholder | Where |
|---|---|
| `[Owner to confirm Sunday and holiday hours]` | Home, Visit |
| `[Owner to fill in: year the yard moved to 1 Polpis Road, other milestones, any photos from the early years]` | Home, About timeline |
| `[Owner to confirm current window/door lines]` | Home, Products index (04); /products/ |
| `[Owner to confirm: quoting process and turnaround]` | Home, Pro Desk; /pro/ |
| `[Owner to fill in: contractor charge accounts and terms, delivery cut-off time, minimums, boom/forklift unloading, quote turnaround]` | Home, Pro Desk; /pro/ |
| `[Owner to fill in: Formspree/Netlify endpoint]` | Under the quote form (home and /pro/) |
| `[Owner to fill in: delivery days/times, order cut-off, how to schedule]` | Home, Delivery |
| `[Owner to confirm: whether the Lawn & Garden store is a separate building]` | Home, Inside the store |
| `[Owner to fill in: tree sizes, prices and lot hours]` | Home, Christmas banner (Nov 15 to Dec 24 only) |
| `[Owner to fill in: consent for each person, updated staff list]` | Home, People |
| `[Owner to fill in: prices, sizes, where to buy (counter / online), launch date]` | Home, Merch |
| `[Owner to fill in: colour]` | Home, Merch card "End-Grain Stamp" (the brief gives no colour) |
| `[Owner to fill in: Google Business Profile URL]` | Home, Reviews ("Read reviews on Google" is not a link yet) |
| `[Owner to fill in: application PDF URL]` | /careers/ |
| `[Owner to fill in: current openings]` | /careers/ |

Two of these are also config values (section 3); filling the value removes the note automatically.

---

## 3. Settings to fill in (code)

| Setting | File | Now |
|---|---|---|
| Domain for canonical URLs, sitemap, Open Graph, JSON-LD | `site.config.js` → `origin` | `https://www.islandlumber.net` **[Owner to confirm domain]** (current site is on Wix) |
| Quote form endpoint | `src/js/config.js` → `FORM_ENDPOINT` | Placeholder. Until it is a real `https://` URL, sending opens an email to kevin@islandlumber.net (no-JS: `mailto:` form action). |
| Who receives quote requests | `src/js/config.js` → `QUOTE_EMAIL` | kevin@islandlumber.net (from the brief) |
| Google reviews link | `site.config.js` → `googleReviewsUrl` | Placeholder |
| Employment application PDF | `site.config.js` → `applicationPdfUrl` | Placeholder |
| Holiday closures | `src/js/hours.js` → `CLOSURES` (`'YYYY-MM-DD'`) | Empty. The live "Open now" pill does not know holidays until these are added. |
| Analytics | none installed | Owner's preference needed |

---

## 4. Photos of people: written consent needed

All of these sit behind one switch, `SHOW_PEOPLE` (on for the pitch).
`SHOW_PEOPLE=false npm run build` removes every one of them from the pages **and** from `dist/`.

| File | Person | Where it appears |
|---|---|---|
| `people/ilco-kevin-helping-customer.jpg` | Kevin P. Huyser (named in the brief) | Pro Desk (home, /pro/), People |
| `people/ilco-leroy-coleman-27-years.jpg` | Leroy W. Coleman (named in the brief) | People |
| `people/ilco-forklift-yard-crew.jpg` | Crew member, **not named** | Pro Desk (home, /pro/), /careers/ header |
| `people/ilco-staff-light-blue-hoodie-tree-lot.jpg` | Staff member, **not named** | Merch rail ("The current light-blue hoodie, in real life.") |
| `people/ilco-yard-crew-forklift-site.jpg` | Crew member, **not named** | About, wide photo "The yard, 1 Polpis Road." |
| `people/founder-charles-warren-fisher-memorial.png` | Founder memorial roundel (family's consent) | About, with "In loving memory of Charles 'Charlie' Warren Fisher." |

Also check:
- `video/ilco-christmas-trees-loop-720.mp4`: the back of a person's head (not identifiable) and people's
  shadows pass through the bottom left at about 1.3 to 2.0 s. The banner frame crops the bottom of the
  clip, so it is mostly out of view. Confirm this is fine, or supply a trimmed clip.
- Names in text without photos: Charles W. Fisher II, Linda M. Davis, Simone Whyte, Hanival, Alexander
  (careers contact). Confirm each person is happy to be named.
- No names were attached to unnamed people anywhere (alt text says "a member of the yard crew").

---

## 5. Facts used on the site, and where they come from

`FACTS.md` was not in the upload, so the brief (`claude-website-prompt.txt`) is the only source.
Every fact below appears on the site exactly as the brief states it. Please confirm each.

| Fact | Where on the site | Brief |
|---|---|---|
| Founded 1965 by Charles "Charlie" Fisher | Hero eyebrow, proof strip, About, timeline, JSON-LD (`foundingDate`, `founder`) | 5.1, 5.2, 5.3, 8 |
| Family-run, third generation, led by President and Owner Charles W. Fisher II | About, People list | 5.3 (and 11: confirm "three generations" wording and naming) |
| 61 years on the island (2026) | About, stats, timeline | 5.3 |
| "61 years later, we're still here, still family, and still proud to call Nantucket home." (Instagram, Nov 2026) | About pull quote | 5.3 |
| 1975: a handshake on Fisher land off Polpis Road gives the Nantucket Platform Tennis Association its first home | Timeline | 5.3 (source given there: fishernantucket.com) |
| 2015: fifty years in business | Timeline | 5.3 |
| 1 Polpis Road, Nantucket, MA 02554; mailing P.O. Box 716, Nantucket, MA 02554-0716 | Visit, footer, hero, JSON-LD | 5.1, 5.15 |
| 41°16'15"N 70°04'58"W (JSON-LD 41.270935, -70.082773) | Visit, map star, JSON-LD | 5.15, 1, 8 |
| Mon–Fri 7:30 am–4:30 pm, Sat 7:30 am–12:00 pm, Sun closed | Hero, header pill, Visit table, footer, JSON-LD | 5.1, 5.15 (Sunday and holidays to confirm) |
| 508-228-2600 (Lumber & Hardware), 508-228-2670 (Lawn & Garden), fax 508-228-3477 | Header, hero, Visit, footer, Inside the store, Products 08, JSON-LD | 5.0, 5.4, 5.8, 5.15 |
| ilcack@islandlumber.net, "Please allow up to 2 business days for a reply." | Visit, footer, JSON-LD | 5.15 |
| kevin@islandlumber.net, Kevin P. Huyser, Lumber Manager | Pro Desk contact card, People, form | 5.6, 5.10 |
| alexander@islandlumber.net | /careers/ | 5.14 |
| Free delivery to any house, office or job site anywhere on Nantucket | Hero, proof strip, services, Delivery, Pro Desk | 5.1, 5.2, 5.5, 5.7 |
| Not in stock? Ordered within 24 hours (ordered, not delivered) | Proof strip, services, Pro Desk | 5.2, 5.6 |
| The nine product categories, their items and brands | Products index, /products/ | 5.4 (11: confirm current window/door lines, paint brands, brands no longer carried) |
| Services: delivery, special orders, screen repairs, glass cutting, key making, paint tinting and mixing, window and door measurement, free coffee | Services | 5.5 |
| Two stores under one name; Lawn and Garden has its own line | Inside the store | 5.8 |
| Leroy Coleman, Hardware Manager, 27 years | Inside the store, People | 5.8, 5.10 |
| Linda M. Davis (Office Manager), Simone Whyte (Accounts Manager), Hanival (Lawn and Garden Manager) | People list | 5.10 |
| Four review excerpts, quoted exactly with source and date | Reviews | 5.13 (11: permission to quote) |
| Full-time benefits; Equal Opportunity Employer | Careers band, /careers/ | 5.14 |
| Instagram @islandlumbercompany, Facebook page | Gallery, lightbox, footer, JSON-LD | 5.11, 5.16, 8 |
| Christmas trees in season; aged oak barrels, while they last | Christmas banner, gallery, triptych | 5.4, 5.9 |
| Merch: Heritage Seal hoodie (light blue, front and back), End-Grain Stamp tee and cap, Yard Tag hoodie (forest), Island Chart tee (navy); "Our seal, redrawn." | Merch | 5.12 |

**Short lines written to fit the layout** (each restates a fact above; please read them once):
the one-line summaries in the product index; the eight service lines ("Bring the torn screen to the
counter.", "Glass cut to the size you need.", "Copies made at the counter.", "A cup on the house while
you shop.", …); "Runs the lumber desk. Send him your list."; "Cut fir trees, in for the season."; the
merch card lines; photo captions such as "Polpis Road, lettered on the door." (checked against the
photo) and "The yard, 1 Polpis Road." (from the brief). The gallery lightbox says "Shared on Instagram"
as the brief asks: confirm each of the ten photos was posted there.

No ratings, prices, stock counts, awards or "trusted by" claims appear anywhere, and the JSON-LD has no
`aggregateRating`, `review` or `priceRange`.

---

## 6. From the brief, section 11: what still needs to come from the owner

- [ ] Confirm Sunday and holiday hours, and seasonal hour changes.
- [ ] Year the yard moved to 1 Polpis Road; other milestones; any early photos (and the original founder photo, larger than 300 px).
- [ ] Confirm "three generations" wording and how Charles W. Fisher II wants to be named.
- [ ] Updated staff list and written consent for every person shown (Kevin, Leroy, yard crew, hoodie photo, founder memorial).
- [ ] Pro/contractor details: charge accounts, terms, quote turnaround, delivery days/times, cut-off, minimums, unloading equipment.
- [ ] Whether the Lawn & Garden store is a separate building, and its hours.
- [ ] Current window and door lines, paint brands, and any brands no longer carried.
- [ ] Google Business Profile URL, permission to quote reviews, and current rating (only if they want it shown).
- [ ] Form endpoint (Formspree, Netlify Forms or email) and who receives quote requests.
- [ ] Employment application PDF link and current openings.
- [ ] Merch: which concepts to produce, prices, sizes, where it is sold, launch date.
- [ ] Domain and hosting access (currently Wix at islandlumber.net), analytics preference.
- [ ] New photography: yard exterior and sign, lumber sheds and stacks, loaded delivery trucks, millwork, paint counter, garden centre, aerial of 1 Polpis Road.

Added from this build:
- [ ] Supply the three seal SVGs, the merch mockups and `FACTS.md` (section 1).
- [ ] Colour of the End-Grain Stamp pieces.
- [ ] A summer photo for the April to August banner (it is typographic until then, as the brief says).
- [ ] Confirm the Christmas banner window (shown Nov 15 to Dec 24, New York time) and the tree details.
