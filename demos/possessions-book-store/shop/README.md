# Possessions Book Store: the website, online orders and the staff app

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

Open http://localhost:3000 for the website, and http://localhost:3000/staff/signin to sign in.
Everyone uses the shop email (in the demo, `shop@example.com`) and **their own** password:

- Owner `owner-demo`, Keisha (demo, counter) `keisha-demo`, Andre (demo, counter) `andre-demo`,
  Tanisha (demo, stock) `tanisha-demo`. All nine demo people are listed in `README-DASHBOARD.md`.
- These demo passwords are for trying the app only. Real people get a one-time setup code from
  **More › Staff** and choose their own name and password.

Demo orders use common Jamaican names with 876-555 numbers, which are fictional. Demo
prices on the confirmed titles are marked "Demo price" in the staff app and "Sample
price" on the website. Demo suppliers, invoices, expenses and inquiries are marked "(demo)".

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
   - `STAFF_SIGNIN_EMAIL`: [Owner to fill in: bookstore email], the one shop email every
     staff member signs in with (it doesn't have to be the public contact email). The owner
     can change it later under **More › Staff**.
   - `OWNER_PASSWORD` (and `OWNER_NAME`): used once, to create the owner. Change that
     password on **My profile** after the first sign-in.
   - `TRUST_PROXY=1` behind a host's proxy, so the 5-try sign-in lock counts each device's
     own address rather than the proxy's.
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
**Finance → Cash-up & payouts** to match each payout to the payments it covers.

## Staff app at a glance

Roles, tools and the design system are in **`README-DASHBOARD.md`**; who sees what, how a
website order reaches the app, and the later path to Supabase are in **`README-STAFF-APP.md`**.
Keyboard: ⌘K or Ctrl K search, in Orders `N`/`P`/`R` (New, Preparing, Ready) and `J`/`K` to move,
`?` all shortcuts.

## Owner to fill in

- Real prices and shelf counts (Products & prices, or Inventory → Count)
- The bookstore sign-in email, real staff names and roles (**More › Staff**), and the rest of the
  list in `README-DASHBOARD.md`
- The payment account (Fygaro, or another provider; adding one is a single file in `lib/payments/`)
- Opening hours and pickup times, if you'd like them shown to customers
- Which researched items marked likely or unverified the shop really carries (website `?review=1`)

## Code map

- `server.js`: app setup, security headers, sessions, CSRF
- `lib/`: `db` (schema and migrations), `roles` (who may open what, the menu), `orders`
  (online orders: every money and hand-over rule), `pos` (counter sales), `returns`,
  `stock` (every shelf change with a reason), `catalog`, `customers`, `cases` (inquiries),
  `purchasing`, `finance`, `people`, `staff` (shifts, breaks; the retired kiosk PIN code), `auth` (sign-in, setup codes), `workspace` (each role's home),
  `auth`, `receipts` (PDF and QR), `mail`, `payments/`
- `routes/`: `public` (website, checkout, order pages), `staff` (home, online orders, pickup,
  shift, search), `sales` (checkout, returns), `customers`, `inventory`, `purchasing`,
  `finance`, `people`, `owner` (prices, accounts, activity), `webhooks`
- `views/`: EJS templates by section; `partials/` holds the shared page head, tables and
  pager, status badges and the app shell
- `public/`: `ui.css` and `ui.js` (the staff app), `app.css` (customer pages), small scripts
  (`pos.js`, `picker.js`, `board.js`, …), fonts (Jost and Cormorant Garamond, SIL Open Font License)
- `scripts/seed-demo.js` and `seed-ops.js`: inventory import and demo data
- `test/`: `node:test` tests for the order rules, store operations, roles and the HTTP flows
