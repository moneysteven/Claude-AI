# Fiwi Place — Website Template

Static template for Fiwi Place Restaurant's events venue site (baby showers,
birthdays, wedding brunch, private dinners, and other events). Live at
https://fiwiplacejamaica.com (see Live website below).

## Structure

- `index.html` — all page content/sections
- `css/style.css` — styles (colors, fonts, layout, background effects)
- `js/main.js` — hero carousel (with swipe), mobile menu, sticky header, Book Now modal
- `js/reviews.js` — approved guest reviews shown on the FiWi Experience wall
- `js/intro.js` — opening video (see Opening video)
- `js/snow.js` — seasonal falling snow (see Holiday snow)
- `server.js`, `package.json` — small Express server used by Hostinger

## Logo

The logo is the official FiWi Place artwork (`photos/fiwi-place-logo-original.jpg`),
cut out of its white background:

- `assets/logo-light.png`: cream lettering with the original flame, used on
  the dark header and footer and in the Yard View video.
- `assets/logo-color.png`: original colors (grey "FiWi", olive "Place"), for
  light backgrounds.

The browser-tab icon is the flame from the same artwork.

## Backgrounds

- Hero: animated aurora glows (`.blob`, colors per slide in `.theme-*`),
  venue arches (`.arch`), and a film-grain overlay.
- Page background: `assets/background-coconut.jpg` (coconuts and pineapple on the lawn),
  shown by the fixed `.scenery` layer behind the see-through light sections.
- Headings and text over the scenery sit on frosted panels (`.section-head`,
  `.about-copy`); dark bands are `.section-dark` in `css/style.css`.
- All motion is switched off for visitors who set "reduce motion" on their
  device.

## Holiday snow

- `js/snow.js` draws soft snowflakes drifting down over the whole page (a
  fixed `canvas.snow` layer, `.snow` in `css/style.css`). It ignores taps and
  clicks, sits under the header, phone menu, booking forms and pop-ups,
  rests while the opening video or a booking, quote, review or tour page
  is open,
  and is skipped for visitors whose device is set to reduce motion.
- Seasonal: the owner asked for it to stop on 1 January 2027. From midnight
  in Jamaica (`SNOW_ENDS` in `js/snow.js`) it no longer starts, and a page left
  open over midnight fades it out. After that the `<script src="js/snow.js">`
  line at the bottom of `index.html` can be deleted.
- The opening bonfire ("Bonfire Coming Up", NYE 31.12.26) and its Upcoming
  Events card were taken down in December 2026 at the owner's request; they
  are in the git history if ever needed again.

## Opening video

- An 11-second film plays over the whole screen when someone arrives
  (`#intro` at the top of `index.html`, `js/intro.js`, `.intro` in
  `css/style.css`). It was made in December 2026 at the owner's request by
  animating FiWi Place's own photos (the drone shot of the deck, the decorated
  pergola, the lawn) into short clips and joining them. The logo and "Welcome
  to FiWi Place / Your Moment, Your Way" come up on the lawn shot, then it
  fades away to the site and the slideshow starts.
- Files in `assets/video/`: `intro-wide.*` for computers and other wide
  screens, `intro-tall.*` for phones; each as `.mp4` (H.264) and `.webm`
  (VP9), plus a `.jpg` first frame shown while it loads.
- Plays at most once every 12 hours in each browser, and waits if the page was
  opened in a background tab. A tap, click, swipe, scroll or key press skips it.
- Skipped on slow connections, data saver or reduced motion, and if the film
  can't start within about 2.5 seconds or keep playing smoothly.
- To take it down, delete the `<!-- OPENING VIDEO -->` block and its
  `<script src="js/intro.js">` line at the top of `index.html`.

## Photos and video

- Originals live in `photos/` (as supplied); web-sized copies (max 1600px) in
  `assets/photos/` are what the page uses.
- **Fast loading on mobile data:** each photo also has WebP copies at several
  widths (`name-640.webp`, `-960`, `-1280`, `-1600`, or the photo's own width
  when smaller). Every `<img>` lists them in `srcset`/`sizes`, so phones
  download only the size they need; the `.jpg` stays as the fallback. When
  adding a photo, make its WebP copies too and copy the `srcset` pattern of a
  neighbouring image. Images below the first screen use `loading="lazy"`, and
  hero slides after the first load once the page has finished loading.
- Logos in `assets/` are 320px wide (full-size cut-outs are in `photos/`).
- Hero slides, About, Our Events and Gallery each use photos from
  `assets/photos/`; swap a file name in `index.html` to change one.
- Gallery is one collage (`.collage`, masonry-style columns of small photos)
  holding the former Gallery, Extra Photos and Merch photos; the merch caps
  and cup are shown as plain photos, with no Order Now.
- `assets/video/yard-view.mp4` is the Yard View slideshow (38s, 1080p) built
  from the property/yard photos with ffmpeg, plus `yard-view-poster.jpg`.

## Booking and quotes

- **Book Now** buttons open a full-page booking form (event type, date, guests,
  location at FiWi Place with capacities, chairs/tables/table cloths choice (renting asks table length, number of
  tables and chairs, and folding or Chiavari chairs),
  contact details). It adapts to the event:
  - Wedding: "Wedding ceremony & reception" or "Reception only".
  - Catering: on-site or off-site (off-site asks for the event address and
    hides the venue areas).
  - Private Dinner: pick the dinner setting (bridge, tree house, Chuppa,
    open lawn); the "Location at FiWi Place" list is hidden.
    Choosing "On the bridge" fixes the guest count at 2.
- The quick booking box (Type of Event, Private Dinner Options, shuttle,
  Book Now / Request Quote) sits over the bottom of the hero slideshow.
  Private Dinner Options is greyed out (and cleared, reading "Private Dinner
  only") whenever another event is picked; picking a setting first chooses
  Private Dinner. Notes the box adds to a form are swapped out, not piled up,
  when the visitor changes their choices and opens the form again.
  - Chairs/tables choice (with the 12 pm next-day pickup disclaimer) is shown
    for every event except Catering, Private Dinner and Sip & Paint.
  - The guest count can't go over the chosen area's or dinner setting's
    maximum (bridge 2, tree house 4, Chuppa 8, each area's upper capacity);
    a note under the field says the limit. The entire venue and the open
    lawn have no maximum.
  The booking form now has the same menu sections as the quote form (Menu
  Selection, including Desserts: Coconut Rum Bread Pudding and Berry Compote
  Cheesecake, Premium Add-On Services, Service Details, Culinary Menu
  Consultation, and the Private Dinner set menus). Keep the two copies in
  step when the menu changes. (The old link to the Jotform menu form was
  taken out at the owner's request, December 2026.)
- The Location at FiWi Place list runs from the smallest area to the
  largest, with the entire venue last. Choosing the Picnic area (capacity 40)
  also asks for its seating: Brunch tables and benches, or Picnic tables
  only (`data-show-location` block under the list).
- Add-on prices are shown in US dollars, converted from JMD at 150 JMD = 1 USD
  and rounded to the nearest dollar, with "+" as they are starting prices.
- **Request Quote** buttons open the quote form (same event/location/rental
  options plus the Jotform menu, add-ons, service style, dietary needs,
  customized quote and consultation notes).
  - Private Dinner quotes skip the general menu, add-ons, service details and
    consultation. Instead they show what every private dinner includes, a
    choice of Menu 1 (The Coastal Table, seafood), Menu 2 (The Golden Table,
    chicken) or Menu 3 (The Indulgent Table, meat), one starter, one main
    and one dessert (Coconut Rum Bread Pudding or Berry Compote Cheesecake),
    allergies, and the Premium Enhancements (photography, drink pairings, celebration decor, florals). Dishes live in
    the `.pd-fieldset` block of `index.html`.
- Both forms email the request to fiwiplacejaofficial@gmail.com through
  FormSubmit (`FORM_ENDPOINT` in `js/main.js`), with a copy to
  roanthephotographer@gmail.com (`FORM_CC`, used by every form); if sending fails the visitor
  sees their request as copyable text with the phone number. The button
  says "Still sending..." after 6 seconds, and after 20 seconds without an
  answer the form stops waiting and shows that same copy / call screen.
  On the thank-you and could-not-send screens keyboard focus moves to the
  heading, so screen readers read the result out.

## Book a Tour (property viewings)

- The **Book a Tour** section (`#viewing`, between Rates & Availability and
  the reviews; "Book a Tour" in the top menu and the footer) invites visitors
  to see the property, with a **WhatsApp Us** link as well.
- The owner's tour buttons (December 2026): **Book a Tour** on the hero photo
  and **Request to View Property** in the Book a Tour section and the Rates &
  Availability ("packages") section. All open the same form.
- The form (`#viewingPage`, `data-kind="Tour"`) is titled **Book Your Tour of
  FiWi Place** and asks, in four parts:
  1. How would you like to tour: In-Person Tour at FiWi Place, Virtual Tour /
     Video Call, or Just Send Me Photos + Pricing First (that last one hides
     the tour times, `data-hide-choice`).
  2. What they are planning (Birthday, Brunch, Baby Shower, Wedding, Vow
     Renewal, Repast, Graduation, Corporate, Other), how many guests (0-50,
     50-100, 100-200, 200+), and when the event is: a month (the next 24,
     filled in by the script) or an exact date (today or later), which picks
     its month too; choosing a different month clears the exact date.
  3. **2 preferred tour times**: a calendar (Sunday to Saturday) and time
     buttons (8:00 am to 5:00 pm). "Preferred Date 1" / "Preferred Date 2"
     choose which one is being filled in; it moves to Date 2 by itself once
     Date 1 has a day and a time. Days and hours already past in Jamaica can't
     be picked (and are dropped if they pass while the page is open), and the
     same slot can't be used twice. A tap, click or Space on a time picks it
     and moves on; arrow keys only step through the times (setting the time)
     without moving on. If a chosen time passes while the page is open, the
     calendar switches back to that choice. Each is kept in a hidden input as
     `YYYY-MM-DD HH:MM`. Then best time of day: Morning (8 am - 12 pm) or
     Afternoon (12 - 5 pm). The owner's draft also had Evening; it was left
     out because tours run 8 am to 5 pm.
  4. Full name, Phone / WhatsApp, email (optional), "Anything we should
     know?", and "Yes, send me pricing + packages too".
- **Request My Tour** emails fiwiplacejaofficial@gmail.com (copy to `FORM_CC`)
  through the same `FORM_ENDPOINT`, with a subject like "Tour request: Thu 7
  Jan 2027 at 2:00 pm (Name) - Wedding" ("Video call tour request: ..." or
  "Photos + pricing request (Name) - Wedding" for the other choices).
- The thank-you screen says "We'll confirm your tour on WhatsApp within a few
  hours" (or "send you photos and pricing") and has a **Message Us on WhatsApp
  Now** button (+1 876 858-5172).
- Buttons with `data-viewing` open it (`data-viewing="Wedding"` picks the event).
- The **Book a Tour** button on the hero photo (`.widget-viewing`) sits
  above the right end of the booking box: in line with the slide dots on larger
  screens; on phones the dots move to the left and the button takes the right
  end of that row. On short phone screens (700px tall or less) and the
  narrowest phones it rests on the box's top edge instead, and the slide text
  gets a little more room underneath, so the two never touch.

## Need a photographer? (Request a Quote)

- The owner asked (December 2026) for a "Need a photographer? Click here" box
  in the Request a Quote form, just above the Request Quote button
  (`.photog-card`). It links to Candid Expressions Jamaica
  (https://candidexpressionsjamaica.com) in a new tab, so the quote form stays
  as it was.

## FiWi Experience / Testimonial

- The section above the footer (`#testimonials`) invites guests to share a
  review. **Write a Review** opens the review form (star rating, event,
  month, title, review, name, optional email, "post my review" box). It
  emails fiwiplacejaofficial@gmail.com through the same `FORM_ENDPOINT`; the
  subject says "OK to post" or "private, do not post".
- **Approved reviews stay on the site** in `js/reviews.js`. Each one is a
  short block (name, rating, event, month, title, text) and shows as a card
  on the FiWi Experience wall, with the average rating above it. The wall is
  hidden until the first review is added. Post only reviews marked "OK to
  post", with the guest's first name only.
- **Review Us on Google** links to the Google Maps listing.

## Live website

The site is live at https://fiwiplacejamaica.com, hosted on Hostinger
(Node.js web app, imported from GitHub). Hostinger deploys this branch,
`claude/pensive-clarke-yb1106`, so a push to it updates the live site.

Hostinger settings: framework preset Express, root directory `./fiwi-place`,
package manager npm, entry file `server.js`, no build command and no
environment variables. `server.js` makes only `index.html`, `css/`, `js/` and
`assets/` public; any other address goes back to the home page.

The claude.ai preview link still works for quick previews, but its forms
cannot send (the preview blocks outside connections).

## Running locally

Just open `index.html` in a browser, or serve the folder:

```bash
cd fiwi-place
python3 -m http.server 8000
```

Then visit `http://localhost:8000`.

Or run it the way Hostinger does: `npm install` then `npm start` in
`fiwi-place/`, and visit `http://localhost:3000`.

## Before going live

- [ ] Confirm which photos belong in each section (placed by what they show,
      since original titles weren't available).
- [ ] Check the Request Quote menu against the Jotform (built from
      screenshots; items falling between screenshots may be missing).
- [ ] **Go-live: all forms must email fiwiplacejaofficial@gmail.com.** Any
      new form uses the shared `FORM_ENDPOINT` in `js/main.js`. After going
      live, send one test booking/quote; FormSubmit then emails a one-time
      activation link to that inbox, and forms only deliver after it is
      clicked.
- Footer: Contact rows with icons (phone, WhatsApp, email) and a "Find FiWi
  Place" map-style card (`.map-card`: pin, Old Hope, Little London,
  Westmoreland, Jamaica, Get directions) plus a Get directions button, both
  opening the Google Maps link.
- Contact: office (calls) +1 (876) 993-1818 in the footer, merch modal, form
  "call us" messages and the Yard View video's closing card; WhatsApp
  +1 (876) 858-5172 (footer WhatsApp line, the Book a Tour "WhatsApp Us"
  link, and the tour form's thank-you button and could-not-send message). Address: Old Hope, Little
  London, Westmoreland, Jamaica.
- [ ] Upcoming Events: Kidz Fest (April 2027, "Next Up").
- [ ] Review nav links, section copy, and event list for accuracy.
