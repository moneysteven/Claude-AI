# Staff dashboard: clock-in kiosk, glass design, live orders

The staff dashboard runs inside the shop's own Node app (`server.js`, SQLite). No extra
service is needed. Everything in `README.md` still applies. This page covers the parts
added for the glass dashboard.

## Backend

The project already has a backend: this Express app, with a SQLite file (`DB_PATH`). So the
dashboard uses it instead of adding Supabase.

- **Live orders.** The website's checkout and the payment step write to the same database.
  Every change to an order is pushed to open staff screens over Server-Sent Events
  (`GET /staff/stream`), so a paid order appears in To prepare in well under a second.
  In testing it took 155 to 170 ms. The screen also checks every 15 seconds as a backup,
  and again when the tab comes back into view.
- **Who can read orders.** This does the same job as Supabase row-level security. Every
  `/staff` and `/owner` route, including the live stream and the spreadsheets, needs a
  signed-in staff session; signed-out requests are sent to the kiosk. The website only
  creates orders through the checkout, and it can never read them. A customer sees only
  their own order, through the private link with its secret token.
- **New tables**, added automatically to existing databases on start:
  - `shifts` (clock in and out)
  - `breaks` (start and end of each break)
  - `announcements` and `announcement_reads`
  - new user columns `staff_no` (kiosk ID), `pin_hash` and `duty` (counter or stock)
- **PINs** are hashed on the server with scrypt, the same as passwords. The browser sends
  the ID and PIN once and gets a normal signed-in session back. Five wrong PINs lock that
  ID for 60 seconds.
- **Previews without a server.** Because the dashboard is rendered by this app, a preview
  is simply `npm run seed:demo -- --orders` and `npm start` on any computer, with no keys
  or accounts. That is why the browser-only fallback (localStorage plus BroadcastChannel)
  was not needed.

## Set up

```bash
cd demos/possessions-book-store/shop
```

```bash
npm install
```

```bash
node scripts/make-assets.js
```

The last command copies the wordmark, fonts and bookshop backgrounds from the website. It
needs the site built once (`npm run build` in the folder above).

**Demo** (fictional orders, demo staff):

```bash
npm run seed:demo -- --orders
```

```bash
npm start
```

Open http://localhost:3000/staff/clock. The website footer also has a quiet "Staff login"
link to it.

| Demo account | Kiosk ID | PIN | Sees |
| --- | --- | --- | --- |
| Owner | 1000 | 1000 | everything |
| Keisha (demo) | 1001 | 1111 | counter: Orders, Pickup, Find |
| Andre (demo) | 1002 | 2222 | counter |
| Tanisha (demo) | 1003 | 3333 | stock: Stock count, Find |

The owner can also sign in with a password at `/staff/login` (demo: `owner` /
`change-me-now-please`). That sign-in is unchanged; the kiosk sits in front of it.

**Real use.** [Owner to fill in: staff names, roles, IDs and PINs.] Add each person in
**Staff accounts**: their name, a login, their work (counter or stock), a kiosk ID and a
4-number PIN. The demo accounts are only created by `seed:demo` and never in production.
Optional: set `SHIFT_HOURS` ([Owner to fill in: shift length]) to show a target on
My shift.

## Design notes

- `public/glass.css` holds all the tokens: day and evening colours, glass, radii, spacing
  and the spring.
- Day runs 6:00 AM to 5:59 PM Jamaica time, evening otherwise. The sun/moon button saves
  each person's choice on that device.
- **Backgrounds** are drawn in code by `scripts/make-assets.js` (no photo of the shop
  exists): `public/bg/bookshop-day.svg` and `bookshop-evening.svg`. To use a real photo
  later, put it in `public/bg/` and change `--bg-day` and `--bg-evening` at the top of
  `glass.css`. Never use the Jamaica Observer photo.
- **Motion** uses the Web Animations API with a spring curve (stiffness 100, damping 20,
  mass 1). It is critically damped, so it never overshoots.
  - With reduced motion, only short fades remain.
  - With reduced transparency, or without backdrop-filter, panels are solid.
- **Covers** follow the website's rule: a photo only when its match is "exact", otherwise
  the illustrated cover.

## Owner to fill in

- Staff names, roles, kiosk IDs and PINs
- Shift length (`SHIFT_HOURS`)
- Opening hours, pickup hours and staff policies, if they should appear anywhere
- A real photo of the shop's interior for the background (optional)
