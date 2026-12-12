# StreetLight Bar & Grill

The website and the staff dashboard for StreetLight Bar & Grill.

- **Website**: one page covering the menu, ordering ahead to eat in or take out, the bar with a photo of each drink, private events (coming soon, with a form to send an event request), table booking, and hours and directions.
- **Dashboard** at `/admin`: confirm bookings and orders, follow up event requests, mark dishes sold out, and change the menu, plates, hours and contact details. Changes show on the website straight away. It's dressed like the website: black, sodium orange, the same lights across the top, and the same photo beside each drink.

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
3. Keep the `data/` folder on a persistent disk. Bookings, orders, event requests, sign-ups and your edits live there as JSON files.
4. To get an email for each booking, order and event request, fill in the `SMTP_` settings and `NOTIFY_EMAIL`. Each one still appears in the dashboard either way.
5. To get each order on WhatsApp too, add a WhatsApp key (see "Order alerts on WhatsApp" below).

### Order alerts on WhatsApp

With the server, guests place orders, book tables and send event requests on the website without ever leaving it. Everything lands in the dashboard, which checks for new ones every 30 seconds, even in a background tab, and plays a short chime when one arrives (after any click on the page, since browsers only allow sound after that).

The server can also send each order to the orders WhatsApp number, (876) 385-0648 (Settings, Orders, in the dashboard). Nothing happens on the guest's phone: the message comes from the server. Turn it on with **one** of these in the host's environment settings (or `.env`), then restart the app:

- **CallMeBot** (free, quickest): follow the WhatsApp steps on callmebot.com from the phone that has the orders WhatsApp. It sends back an API key. Set `CALLMEBOT_APIKEY` to that key. CallMeBot can only message the number that asked for the key. It's a free outside service, not part of WhatsApp, and the order details pass through it.
- **WhatsApp Cloud API** (Meta's official service): needs a Meta business account and a second number for the messages to come from. Set `WHATSAPP_TOKEN` (a permanent access token) and `WHATSAPP_PHONE_NUMBER_ID` (the sending number's ID). Set `WHATSAPP_TEMPLATE` to an approved message template with one `{{1}}` in its body, otherwise WhatsApp only delivers if the orders phone has messaged the sending number in the last 24 hours.

When the app starts, its log says "Order WhatsApp alerts: on" or "off". The dashboard says the same under Settings, Orders. If a message fails, the order is still saved and the log says why. The code is in `lib/whatsapp.js`.

## Without a server

The `public/` folder also works as a plain static site, on any host that serves files. With no server:

- There is nowhere to keep a form, so the booking form, the order form and the event request form open WhatsApp on the guest's phone with everything already written out. Orders go to the order WhatsApp number, (876) 385-0648; bookings and event requests go to the main number. To keep guests on the website, run the server.
- The newsletter form opens an email, and shows the address in case it doesn't open.
- Content comes from `public/js/site-data.js`, so edit that file by hand. The dashboard needs the server.

## Changing content

- **With the server**: use the dashboard. The first time it starts, it copies everything from `public/js/site-data.js` into `data/content.json`. After that, the dashboard is the source.
- **Before launch**: edit `public/js/site-data.js` to replace the sample details. Then delete `data/content.json` so the server copies the new version.

**Real details**:

- The phone number, (876) 337-4170, which is also used for WhatsApp.
- The order WhatsApp number, (876) 385-0648. With WhatsApp alerts switched on, the server sends every order there.
- The Google Maps link for the exact location. "Get directions" opens that link.
- The Instagram account, [@streetlightbarandgrill](https://www.instagram.com/streetlightbarandgrill). It's linked in the Events section and in the contact list.
- The logo from the staff shirts, redrawn as a vector. It's in the top bar, the hero, the footer, the dashboard, the browser icon and the share picture.
- Photos of the food and the dining room. The plates people can order are dishes from those photos.
- The menu: ten mains and five sides, from the menu flyer. Prices aren't set yet, so none show on the website. Add them in the dashboard under Menu.
- The drinks: soft drinks, beers, rum and spirits, shakes, smoothies and natural juices, from the drinks menu. They have no prices yet either. Add them in the dashboard under Bar, where you can also add, rename or remove a group.

## Ordering ahead: dine in or take out

The dishes are cooked every day, so instead of a different special each night, the website has an "Order before you come" section under the menu. Guests first choose **Dine in** (the food comes on a plate at their table) or **Take out** (it's packed in a box to collect). The plate photos show what they'll get either way. Then they choose how many of each dish with + and −, pick a day and a time from the open hours, and add their name and number. The day list runs as far ahead as bookings do. The words follow the choice: "plates" and "Time you'll arrive" for dine in, "boxes" and "Pick-up time" for take out.

- With the server, pressing **Place order** sends the order from the page; the guest stays on the website and sees "Your order is in." It appears in the dashboard under **Orders**, marked Dine in or Take out, and on **Tonight** under "New orders" until someone confirms it. If WhatsApp alerts are on, the server also sends the whole order (dishes, dine in or take out, the time, the name and number, and the total once prices are set) to the order WhatsApp number, (876) 385-0648. Change the number in the dashboard under Settings, Orders. Orders can be for today; table bookings start tomorrow (see below).
- Without the server, the button reads **Send order on WhatsApp** and opens WhatsApp on the guest's phone with the order written out, addressed to `order.whatsapp` in `public/js/site-data.js`.
- In the dashboard, open an order to call or WhatsApp the guest, and to move it from New to Confirmed, Ready, Collected (Served, for dine in) or Cancelled. **Tonight** also adds up the dishes to cook today.
- Change the plates under **Plates**: the name, description, photo and price, and whether it is available. Switch a plate off and the website shows it as sold out. A plate can have a stand-in for the months it's out of season, such as lobster.
- With no prices set, the website says the price is confirmed when the team replies. Once every plate in an order has a price, it shows the total.

## Booking a table

Tables are booked at least a day ahead: the day choices start tomorrow, and the website asks guests who want a table today to call. The server refuses a same-day booking from the website too. Staff can still add any booking in the dashboard. Change it in the dashboard under Settings, Online booking, "Book at least" (same day, a day ahead or two days ahead), or as `booking.leadDays` in `public/js/site-data.js`.

## Private events

The events space isn't built yet, so the Events section says "Coming soon", that upcoming events will be posted there and on Instagram, and points to Instagram. No events are listed.

Under it, **Planning something?** lets people send an event request: the kind of event, roughly how many guests, the date if they know it, and their name and number. Requests appear in the dashboard under **Event requests** (under More on a phone), where you can call or WhatsApp them back and mark each one Contacted, Booked or Declined.

Parties of 11 or more can still ask for a big table: the booking form's last guests option says the team will call back to arrange it. When the space opens, the old section (capacities, "Plan an event" and the events email) is in git history, in commit 53ff827.

**Still placeholder**: the email addresses and prices for plates, food and drinks. The street address is blank until you add it in the dashboard, under Settings. Prices are in JMD with GCT included, and the time zone is `America/Jamaica`.

## Christmas lights

The lights strung across the top of the page are warm white all year. From 1 December to 6 January they turn red, white and green on their own. There is no Christmas section, countdown, wreath or snow. In the dashboard, under Settings, set the lights to Auto, On or Off.

Hours, closed dates, booking times and "open now" are all worked out in the restaurant's own time zone. The restaurant is open from noon until midnight every day, except Christmas Day and Boxing Day, which are set as closed dates (no notice bar announces them; remove the dates under Hours if you'll be open). Change closed dates in the dashboard under Hours. A closing time after midnight is also handled, so a 2am close would still count as the night before.

## Photos

The photos in `public/assets/img` are StreetLight's own, except one stock photo from Unsplash (free under the Unsplash License): `pour` (the rum pour above the drinks, photo-1470337458703-46ad1756a187). Swap it for StreetLight's own photo when there is one. Each photo has two sizes: `-800.webp` and `-1600.webp`. The larger one is up to 1600 pixels wide; some phone photos are smaller than that.

Every photo is shown whole, never cropped or zoomed in. Where a photo's shape doesn't match the space it fills, a soft, blurred copy of it fills the rest.

| File | Where it shows |
| --- | --- |
| hero-fish | The top of the page: four whole fish on the grill, with sparks rising off it. Made from StreetLight's photo of two fish on the grill (`IMG_1856`), with two more fish added. Also comes in 2400 |
| hero-fish-tall | The same picture turned upright, for phones held upright (800 and 1200) |
| tile-lobster | The "Lobster, three ways" tile in the highlights |
| room-window, room-tables | The dining room, in the reel. The taped windows, a phone and a can were painted out of room-window |
| pour | Above the drinks (stock) |

### Drink photos

Each drink in the bar list has a small round photo beside its name, from `public/assets/img/drinks/` (160 × 160 WebP). Red Stripe, Red Stripe Sorrel, Red Stripe Lemon, Rum Stripe and Appleton Signature are real photos of the Jamaican bottles, from Wikimedia Commons under Creative Commons licences that ask for a credit (it is in `public/assets/img/drinks/CREDITS.md`; keep that file with the photos). The rest are free stock photos from Unsplash (no credit needed). Where no free photo of a local drink could be found, a close match stands in: Dragon Stout, Kingston 62, JB rum, white rum and light beer show a glass of the same kind of drink. Swap those for StreetLight's own photos when you can. To swap one, replace its file with StreetLight's own photo of that drink, square, at 160 × 160. The names are matched in `public/js/drinks.js`, which the website and the dashboard share, so the dashboard's Bar screen shows the same photo beside each drink. A drink added in the dashboard that isn't listed there shows a plain glass (or a juice box, for box drinks) instead.

### The reel

Under "Come enjoy the authentic Jamaican foodie lifestyle", a reel plays StreetLight's videos and photos one after another, on a loop:

1. The walk in off the street, across the terrace and into the dining room (`walk-wide.mp4`, or `walk-tall.mp4` on phones held upright).
2. The dining room, grilled lobster, the seafood boil and escovitch fish.
3. The cabbage being cut (`cabbage.mp4`).
4. Fry chicken, lobster three ways, steam fish, curry shrimp and the tables.

Each photo is shown whole for about four seconds, and each video plays through once. If a video stalls for five seconds (a slow connection, say), the reel moves on to the next one. The bars under the reel show where it is, and the caption says what's showing. It pauses when scrolled away, and has a pause button. With "reduce motion" turned on, it starts paused.

| File | What it is |
| --- | --- |
| `assets/video/walk-wide.mp4` | 1440 × 810. Cut from the phone video `IMG_1831`, keeping only the parts with no people in them and no taped windows. Steadied and colour corrected |
| `assets/video/walk-tall.mp4` | 720 × 1280, the same walk for phones held upright |
| `assets/video/cabbage.mp4` | 1440 × 810. From the phone video `IMG_1828`, cropped to the hands and the knife so no face shows |
| `*-poster.webp` | The first frame of each, shown while the video loads |

None of the videos has sound. To change the order, or swap a photo or video, edit `REEL` near the top of `public/js/main.js`.

### Dish photos

Each plate in "Order before you come" shows a photo of the dish. In the dashboard, open Plates, tap a plate, and pick its photo. A dish that is only served in season, such as lobster, can have a stand-in dish and photo for the rest of the year.

There are 16 dish photos, each the whole photo as it was taken: grilled-lobster, lobster-platter, lobster-three-ways, lobster-box, lobster-grill, seafood-boil, seafood-boil-close, seafood-bowls, escovitch-pair, escovitch-fish, steam-fish-pot, steam-fish, curry-shrimp, shrimp-bowls, tripe-beans and fry-chicken.

To add one, save it as `<name>-1600.webp` and `<name>-800.webp`, using lowercase letters, numbers and hyphens. Then add it to `PHOTOS` near the top of `public/admin/admin.js` so it shows in the picker.

`public/assets/og.jpg` is the picture shown when the site link is shared, at 1200 × 630: the logo on the lobster grill photo.

### Logo

`public/assets/logo.svg` is the logo from the staff shirts: the street lamp lighting up the house. It is redrawn as a vector, so it stays sharp at any size. The lettering is a close match, not the original font. A thin light edge goes around it so it shows on the dark website. If your designer has the original file, replace `logo.svg` with it.

The icons (`favicon-32.png`, `favicon-48.png`, `apple-touch-icon.png` and `icon-512.png` in `public/assets`) are the logo on a dark tile.

## What's where

```
server.js            Website, booking, order and event request APIs, and the dashboard API
lib/content.js       Checks and cleans everything the dashboard saves
lib/store.js         Saves to data/*.json: content, bookings, orders, events (event requests) and subscribers
lib/notify.js        Optional emails for bookings, orders and event requests
public/index.html    The website
public/css/style.css
public/js/main.js    Website behaviour: the hero, sparks, the reel, menu tabs, ordering, booking, event requests
public/js/hours.js   Opening-hours logic shared by the website, server and dashboard
public/js/drinks.js  The photo beside each drink, shared by the website and dashboard
public/js/site-data.js   Starting content
public/admin/        The dashboard
public/admin/picker.js   The glass time and date pickers used across the dashboard
```

## Security

- The dashboard password is checked on the server, and attempts are rate limited.
- Sessions are signed, HTTP-only, same-site cookies.
- The booking, order, event request and sign-up forms are rate limited, and have a hidden field that catches bots.
- Orders are checked on the server too: each must say dine in or take out, each plate must be on offer and not sold out, and the time must be one the restaurant is open.
- Everything is cleaned before saving and escaped before display.
- A strict Content Security Policy only allows the site's own scripts.
