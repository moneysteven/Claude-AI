# StreetLight Bar & Grill

The website and the staff dashboard for StreetLight Bar & Grill.

- **Website**: one page covering tonight's special, the menu, the bar, private events (coming soon), table booking, and hours and directions.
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
- The logo from the staff shirts, redrawn as a vector. It's in the top bar, the hero, the footer, the dashboard, the browser icon and the share picture.
- Photos of the food and the dining room. The nightly specials are dishes from those photos.
- The menu: ten mains and five sides, from the menu flyer. Prices aren't set yet, so none show on the website. Add them in the dashboard under Menu.
- The drinks: soft drinks, beers, rum and spirits, shakes, smoothies and natural juices, from the drinks menu. They have no prices yet either. Add them in the dashboard under Bar, where you can also add, rename or remove a group.

**Private events**: the events space isn't built yet, so the Events section says "Coming soon" and points to Instagram. Parties of 11 or more can still ask for a big table: the booking form's last guests option says the team will call back to arrange it. When the space opens, the old section (capacities, "Plan an event" and the events email) is in git history, in commit 53ff827.

**Still placeholder**: the email addresses, what's on after dark each night, the golden hour offer, prices for food and drinks, and the Christmas events. The street address is blank until you add it in the dashboard, under Settings. Prices are in JMD with GCT included, and the time zone is `America/Jamaica`.

## Christmas

From 1 December to 6 January the site switches to its Christmas look on its own:

- The lights strung across the top change from warm white to red, white and green.
- Snow falls through the night sky above the headline, and melts before it reaches the food.
- A Christmas section appears with a countdown and a card for each date.

In the dashboard, under Specials, set it to Auto, On or Off, and edit the heading, text and dates.

Hours, closed dates, booking times and "open now" are all worked out in the restaurant's own time zone. The restaurant is open from noon until midnight every day, except Christmas Day and Boxing Day, which are set as closed dates. Change closed dates in the dashboard under Hours. A closing time after midnight is also handled, so a 2am close would still count as the night before.

## Photos

The photos in `public/assets/img` are StreetLight's own, except two stock photos from Unsplash (free under the Unsplash License): `fish-coals` (the fish roasting over coals, by Clint Bustrillos, photo-1556814901-18c866c057da, turned on its side) and `pour` (the rum pour above the drinks, photo-1470337458703-46ad1756a187). Swap either for StreetLight's own photo when there is one. Each photo has two sizes: `-800.webp` and `-1600.webp`. The larger one is up to 1600 pixels wide; some phone photos are smaller than that.

| File | Where it shows |
| --- | --- |
| fish-coals | Whole fish roasting over hot coals, under "Everything that can go over fire" in the story, with sparks rising off it (stock photo, see above; also comes in 2400) |
| tile-boil | The seafood boil tile in the highlights |
| room-window | The dining room tile in the highlights. The taped windows, a phone and a can were painted out |
| tile-lobster | The "Lobster, three ways" tile in the highlights |
| room-tables | Not shown at the moment: it was next to events, and is kept for when the events space opens |
| pour | Above the drinks (stock) |

### The video at the top

The top of the page plays a short walk into StreetLight: across the terrace, then into the dining room. It is cut from the phone video `IMG_1831`, keeping only the parts with no people in them and no taped windows. It is steadied, colour corrected, has no sound, and loops without a jump.

| File | What it is |
| --- | --- |
| `assets/video/walk-wide.mp4` | 1440 × 810, for wide screens |
| `assets/video/walk-tall.mp4` | 720 × 1280, for phones held upright |
| `walk-wide-poster.webp`, `walk-tall-poster.webp` | The first frame, shown while the video loads |

The page picks the cut that fits the screen. It pauses when scrolled away, and has a pause button. With "reduce motion" turned on, it shows the still picture and plays only if tapped. The second phone video (`IMG_1828`, the cabbage) isn't used, because a person fills most of it. To swap in a new video, replace the files above, keeping the names.

### Dish photos

Each night's special shows a photo of the dish at the top of its card. In the dashboard, open Specials, tap a night, and pick its photo. A dish that is only served in season, such as lobster, can have a different photo for the rest of the year.

There are 16 dish photos, cropped to 16:10: grilled-lobster, lobster-platter, lobster-three-ways, lobster-box, lobster-grill, seafood-boil, seafood-boil-close, seafood-bowls, escovitch-pair, escovitch-fish, steam-fish-pot, steam-fish, curry-shrimp, shrimp-bowls, tripe-beans and fry-chicken.

To add one, save it as `<name>-1600.webp` and `<name>-800.webp`, using lowercase letters, numbers and hyphens. Then add it to `PHOTOS` near the top of `public/admin/admin.js` so it shows in the picker.

`public/assets/og.jpg` is the picture shown when the site link is shared, at 1200 × 630: the logo on the lobster grill photo.

### Logo

`public/assets/logo.svg` is the logo from the staff shirts: the street lamp lighting up the house. It is redrawn as a vector, so it stays sharp at any size. The lettering is a close match, not the original font. A thin light edge goes around it so it shows on the dark website. If your designer has the original file, replace `logo.svg` with it.

The icons (`favicon-32.png`, `favicon-48.png`, `apple-touch-icon.png` and `icon-512.png` in `public/assets`) are the logo on a dark tile.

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
