# StreetLight Bar & Grill

The website and the staff dashboard for StreetLight Bar & Grill.

- **Website**: one page covering tonight's special, the menu, the bar, events, table booking, and hours and directions.
- **Dashboard** at `/admin`: confirm bookings, mark dishes sold out, and change the menu, specials, hours and contact details. Changes show on the website straight away.

## Run it

You need Node.js 18 or newer.

```bash
cd streetlight
npm install
cp .env.example .env
```

Open `.env`, then set `ADMIN_PASSWORD` to the dashboard password and `SESSION_SECRET` to a long random string. One way to get one:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Then start it:

```bash
npm start
```

- Website: http://localhost:4000
- Dashboard: http://localhost:4000/admin

If `ADMIN_PASSWORD` is not set, the server prints a temporary password each time it starts.

## Going live

Run it on any host that runs Node, such as Render, Railway, Fly.io or a small VPS:

1. Set `NODE_ENV=production`, `ADMIN_PASSWORD` and `SESSION_SECRET` in the host's settings.
2. Serve it over HTTPS. In production, the sign-in cookie only travels over HTTPS.
3. Keep the `data/` folder on a persistent disk. Bookings, sign-ups and your edits live there as JSON files.
4. To get an email for each booking request, fill in the `SMTP_` settings and `NOTIFY_EMAIL`. Every booking still appears in the dashboard either way.

## Without a server

The `public/` folder also works as a plain static site, on any host that serves files. With no server:

- The booking form opens WhatsApp with the booking already written out.
- The newsletter form opens an email, and shows the address in case it doesn't open.
- Content comes from `public/js/site-data.js`, so edit that file by hand. The dashboard needs the server.

## Changing content

- **With the server**: use the dashboard. The first time it starts, it copies everything from `public/js/site-data.js` into `data/content.json`. After that, the dashboard is the source.
- **Before launch**: edit `public/js/site-data.js` to replace the sample details. Then delete `data/content.json` so the server copies the new version.

**Real details**:

- The phone number, (876) 337-4170, which is also used for WhatsApp.
- The Google Maps link for the exact location. "Get directions" opens that link.
- The Instagram account, [@streetlightbarandgrill](https://www.instagram.com/streetlightbarandgrill). It's linked in the footer, under the nightly specials, and in the contact list.
- The logo, cut from the menu flyer. It's in the top bar, the hero, the footer, the dashboard, the browser icon and the share picture.
- The menu: ten mains and five sides, from the menu flyer. Prices aren't set yet, so none show on the website. Add them in the dashboard under Menu.
- The drinks: soft drinks, beers, rum and spirits, shakes, smoothies and natural juices, from the drinks menu. They have no prices yet either. Add them in the dashboard under Bar, where you can also add, rename or remove a group.

**Still placeholder**: the email addresses, the nightly specials, the golden hour offer, prices and descriptions for food and drinks, and the Christmas events. The street address is blank until you add it in the dashboard, under Settings. Prices are in JMD with GCT included, and the time zone is `America/Jamaica`.

## Christmas

From 1 December to 6 January the site switches to its Christmas look on its own:

- The lights strung across the top change from warm white to red, white and green.
- Snow falls through the night sky above the headline, and melts before it reaches the food.
- A Christmas section appears with a countdown and a card for each date.

In the dashboard, under Specials, set it to Auto, On or Off, and edit the heading, text and dates.

Hours, closed dates, booking times and "open now" are all worked out in the restaurant's own time zone. A closing time after midnight is handled, so a Friday 2am close still counts as Friday night.

## Photos

The photos in `public/assets/img` are stock placeholders from Unsplash. Replace them with photos of the real food and room before launch. Keep the file names, or update them in `public/index.html`.

Each photo needs two sizes: `-1600.webp` and `-800.webp`. The grill photo at the top of the page also has a `-2400.webp` for large screens.

### Dish photos

Each night's special shows a photo of the dish at the top of its card. In the dashboard, open Specials, tap a night, and pick its photo. A dish that is only served in season, such as lobster, can have a different photo for the rest of the year.

Dish photos are cropped to 16:10, at 1600 × 1000 and 800 × 500. To add a new one, save both sizes as `<name>-1600.webp` and `<name>-800.webp`, using lowercase letters, numbers and hyphens. Then add it to `PHOTOS` near the top of `public/admin/admin.js` so it shows in the picker.

| File | Shows | Unsplash photo |
| --- | --- | --- |
| grill | Jerk chicken on the grill, at the top of the page and in the share image | photo-1592011432621-f7f576f44484 |
| oxtail | Braised meat, standing in for oxtail | photo-1612871689353-cccf581d667b |
| ribeye | Ribeye with fries in a skillet | photo-1615937657715-bc7b4b7962c1 |
| wings | Glazed wings | photo-1527477396000-e27163b481c2 |
| lobster | Lobster | photo-1590759668628-05b0fc34bb70 |
| shrimp | Garlic shrimp | photo-1625943553852-781c6dd46faa |
| pork-belly | Sliced smoked meat, standing in for pork belly | photo-1594041680534-e8c8cdebd659 |
| snapper | Whole fish | photo-1611171711912-e3f6b536f532 |
| mixed-grill | Mixed grill platter | photo-1555939594-58d7cb561ad1 |

### Other photos

| File | Unsplash photo |
| --- | --- |
| bar-room | photo-1514933651103-005eec06c04b |
| pour | photo-1470337458703-46ad1756a187 |
| cocktail | photo-1536935338788-846bb9981813 |
| ribs | photo-1529193591184-b1d58069ecdd |
| steak | photo-1558030006-450675393462 |
| dessert | photo-1551024506-0bccd828d307 |
| bulbs | photo-1543007630-9710e4a00a20 |
| bottles | photo-1525268323446-0505b6fe7778 |
| carve | photo-1529692236671-f1f6cf9683ba |
| dining-room | photo-1578474846511-04ba529f0b88 |
| counter | photo-1572116469696-31de0f17cc34 |

To find a photo, open `https://images.unsplash.com/<id>`, where `<id>` is the value in the table.

`public/assets/og.jpg` is the picture shown when the site link is shared, at 1200 × 630: the logo on the grill photo.

### Logo

The logo files are `public/assets/img/logo-240.webp`, `logo-560.webp` and `logo-1120.webp`. They were cut from the menu flyer, so they are only as sharp as the flyer. If your designer has the original logo as a PNG or SVG, export it at 1120 pixels wide, with a transparent background, and replace those files. The icons (`favicon-32.png`, `favicon-48.png`, `apple-touch-icon.png` and `icon-512.png` in `public/assets`) are the logo on a dark tile.

## What's where

```
server.js            Website, booking API and dashboard API
lib/content.js       Checks and cleans everything the dashboard saves
lib/store.js         Saves to data/*.json
lib/notify.js        Optional booking emails
public/index.html    The website
public/css/style.css
public/js/main.js    Website behaviour: the hero, embers, menu tabs, booking
public/js/hours.js   Opening-hours logic shared by the website, server and dashboard
public/js/site-data.js   Starting content
public/admin/        The dashboard
public/admin/picker.js   The glass time and date pickers used across the dashboard
```

## Security

- The dashboard password is checked on the server, and attempts are rate limited.
- Sessions are signed, HTTP-only, same-site cookies.
- Booking and sign-up forms are rate limited, and have a hidden field that catches bots.
- Everything is cleaned before saving and escaped before display.
- A strict Content Security Policy only allows the site's own scripts.
