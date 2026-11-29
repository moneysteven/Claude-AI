# Possessions Book Store: online orders, staff and owner dashboards

This runs the website (`../dist`) with live stock and adds:

- **Order & pay online.** Parents pick books on the website (My Booklist), pay
  online, and get a private **pickup code** with a QR, plus a receipt (page and PDF).
- **Staff dashboard** (`/staff`). Paid orders arrive on their own, oldest first.
  Staff bag each order item by item, then hand it over when the customer gives
  the pickup code.
- **Owner dashboard** (`/owner`). Money received (today, 7 days, 30 days, a
  daily chart), best sellers, low stock, orders needing a check, a spreadsheet
  of every order with its payment reference, refunds, prices, staff accounts
  and a full activity log.

## How it keeps mistakes out

| Risk | What the app does |
| --- | --- |
| Wrong price or total | Prices and totals always come from the database, never from the browser. |
| Selling the same book twice | Stock is held the moment someone checks out. It goes back on the shelf if they don't pay within 30 minutes. |
| Charging twice or counting a payment twice | A payment notice can arrive more than once. Only the first one counts. |
| Paid the wrong amount | The order is flagged. Staff can't hand it over until the owner checks it and clears the flag. |
| Bagging the wrong things | "Mark as bagged" works only when every item is ticked, and the server checks this too. |
| Handing a bag to the wrong person | Hand-over needs the customer's pickup code, every item checked with them, and "Receipt given" ticked. Wrong codes are refused and logged. A bag can't be handed over twice. |
| Customer lost the code | Staff can send the receipt link to the customer's own WhatsApp number. Otherwise only the owner can hand over without a code, after checking ID, and must write how they checked. |
| "Who did that?" | Everyone signs in with their own account. Every step is in the activity log with a name and time, and nothing there can be edited. |
| Shelf counts drifting | A stock count adds back items held for orders that aren't bagged yet, so nothing is counted twice or lost. |

## Run it

Node 22.13 or newer. The database is SQLite, built into Node, so there's nothing else to install.

```bash
cd demos/possessions-book-store && npm install && npm run build
```

```bash
cd shop && npm install
```

**Demo** (fictional orders and sample prices, test payments):

```bash
npm run seed:demo -- --orders
```

```bash
npm start
```

Open http://localhost:3000 for the website, and http://localhost:3000/staff to sign in:

- Staff clock in at http://localhost:3000/staff/clock with a kiosk ID and PIN: Owner 1000/1000, Keisha (demo) 1001/1111, Andre (demo) 1002/2222, Tanisha (demo) 1003/3333. See `README-DASHBOARD.md`.
- Owner password sign-in: `owner` / `change-me-now-please` (created on first run in development only)

Demo orders use common Jamaican names with 876-555 numbers, which are fictional. Demo
prices on the confirmed titles are marked "Sample" in the owner dashboard and "Sample
price" on the website.

**Real use:**

```bash
cp .env.example .env
```

Fill in `.env` (see below), then load the shop's researched range with no prices and no counts:

```bash
npm run import:inventory
```

```bash
npm start
```

Each item then says "Ask us" on the website and can't be ordered online until the owner
sets its price in **Owner → Prices** (or staff count it in **Stock count**). Only titles
marked confirmed in the research show on the live website. Add `?review=1` to the
website address to see the rest.

Tests:

```bash
npm test
```

## Going live

1. **Host.** Any Node host with a persistent disk, for example Render, Railway, Fly.io
   or a small VPS. SQLite needs a disk that survives restarts, so set `DB_PATH` to a
   file on it. Back that file up every day.
2. **Settings** (in `.env` or the host's settings):
   - `NODE_ENV=production`, `SITE_URL=https://your-domain`, `TRUST_PROXY=1`
   - `SESSION_SECRET`: a long random string
   - `OWNER_USERNAME`, `OWNER_PASSWORD`, `OWNER_NAME`: used once, to create the
     owner login
   - Email is optional. If you set `SMTP_*` and `MAIL_FROM`, customers get their
     receipt by email and `ORDERS_EMAIL` gets a copy of every paid order.
3. **Payments.** Leave `PAYMENT_PROVIDER=test` until the payment account is ready.
   Test mode takes no money and says so on every page.

### Card payments (Fygaro): confirm before switching on

`lib/payments/fygaro.js` follows the usual hosted-checkout pattern: the app creates a
payment link, the customer pays on Fygaro's page, and Fygaro calls
`/webhooks/fygaro`. Once the shop's Fygaro merchant account is approved, check these
four marked places against Fygaro's developer documentation:

1. the endpoint and body for creating a payment link
2. the response field that holds the checkout link
3. the webhook signature header and algorithm
4. the webhook fields for reference, status, transaction id and amount

Then set `PAYMENT_PROVIDER=fygaro`, `FYGARO_API_BASE_URL`, `FYGARO_API_KEY` and
`FYGARO_WEBHOOK_SECRET`. Try one real small order and refund it before announcing it.
Money from card payments goes from Fygaro to the shop's bank account. Use
**Owner → Money → Every order and payment** (or its spreadsheet) to match each payout to its orders.

## Staff dashboard at a glance

The glass dashboard, clock-in kiosk, shifts, timesheets and announcements are described in
**`README-DASHBOARD.md`**.


| Screen | What it's for |
| --- | --- |
| Orders | To prepare, then Bagged, then Handed over today. Click an order to open it in a side panel (a bottom sheet on phones). New paid orders appear by themselves within a second, with a 15-second check as a backup. They slide into place with a soft highlight, and nothing covers the list. |
| Pickup | Type or scan the customer's code. The order shows right there with "Hand over to [name]". |
| Find | Search by order number, name or the last 4 digits of the phone, as you type. |
| Stock count | Count what is on the shelf. Use + and − on phones. "Saved" appears beside the row. |
| My account | Change your own password, or sign out. |

Keyboard: `/` Find, `P` Pickup, `J`/`K` move between orders, `Enter` opens one,
`B` marks the open order as bagged, `Esc` closes, `?` shows the list.

## Owner to fill in

- Real prices and shelf counts (Owner → Prices, or Stock count)
- Staff accounts (Owner → Staff accounts)
- The payment account (Fygaro, or another provider; adding one is a single file in `lib/payments/`)
- Opening hours and pickup times, if you'd like them shown to customers
- Which researched items marked likely or unverified the shop really carries (website `?review=1`)

## Code map

- `server.js`: app setup, security headers, sessions, CSRF
- `lib/`: `db` (schema), `orders` (every money and hand-over rule), `catalog` (products
  and stock), `auth`, `metrics` (owner numbers), `receipts` (PDF and QR), `mail`, `payments/`
- `routes/`: `public` (website, checkout, order pages), `staff`, `owner`, `webhooks`
- `views/`: EJS templates (`staff/_order.ejs` is shared by the panel and the order page)
- `public/`: `glass.css` and `glass.js` (dashboards), `app.css` (customer pages), small scripts,
  backgrounds and fonts (Jost and Cormorant Garamond, SIL Open Font License)
- `scripts/seed-demo.js`: inventory import and demo data
- `test/`: `node:test` tests for the order rules and the full HTTP flow
