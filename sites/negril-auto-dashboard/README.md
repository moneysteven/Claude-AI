# Negril Auto Control Centre (dashboard)

Owner and staff dashboard for the Negril Auto website: live quotes, point of sale, stock, customers and reports.
React 19 + Vite 8 + TypeScript + Tailwind 4 + Supabase JS + Motion + Recharts. Type: Geist (SIL Open Font License, `public/fonts`). Installable PWA. Free tools only.

## Connection
`.env` (copy of `.env.example`) holds the **publishable** key only:
```
VITE_SUPABASE_URL=https://uutwoechjbqlpkqwjxyd.supabase.co
VITE_SUPABASE_ANON_KEY=sb_publishable_…
```
Never put a `service_role` / secret key here. Every write goes through the RPCs the database already has (`complete_sale`, `adjust_stock`, `receive_stock`, `void_sale`, `refund_sale`, `open/close_cash_drawer`, `add_staff`, `set_my_pin`, `verify_my_pin`, …); the schema was not changed. Types: `src/lib/database.types.ts` (generated from the live schema; regenerate after any migration).

## Run, build, deploy
```bash
npm install
npm run dev                         # http://localhost:5173
npm run build                       # type-check + production build into dist/
VITE_DEMO=1 npx vite build --outDir dist-demo   # demo build: sample data in the browser, no service worker
```
- **Netlify Drop:** drag the `dist/` folder onto https://app.netlify.com/drop. Hash routing (`#/sell`) means no redirect rules are needed.
- **Vercel / any static host:** serve `dist/` as static files.
- After deploying, add the dashboard address in Supabase → Authentication → URL configuration (Site URL and redirect URLs) so sign-up and password-reset emails link back.

## Demo mode
Open any build with `?demo` (or build with `VITE_DEMO=1`). Data is **sample data** (labelled "Sample"), lives only in the browser and is never sent anywhere. A "View as" menu switches roles to check what each role sees. Use it for training and screenshots.

## Structure
```
src/data/api.ts      the interface every screen uses
src/data/live.ts     Supabase implementation (RPCs, tables, storage, realtime)
src/data/demo.ts     in-browser sample implementation with the same rules
src/lib/             formatting (J$ money, America/Jamaica time), roles, offline queue (IndexedDB), receipts, router, app state
src/screens/         Today, Sell, Quotes, Inventory, Customers, Reports, Settings, Profile, sign-in / lock
src/components/      layout (sidebar / bottom tabs), command palette, tiles, sheets, charts
tools/               test_dashboard.cjs, screens.cjs, record_quote_live.cjs
```

## Roles
Owner: everything. Manager: everything except Settings. Cashier: Today, Sell, Quotes, Customers (no cost or profit anywhere). Parts clerk: Today, Quotes, Inventory. The database enforces the same rules with Row Level Security; the screens only hide what a role can't use.

## Offline sales
A sale gets its `client_id` when it starts. If the internet is down it is saved in IndexedDB with that id and sent when the connection returns (on reconnect and every 30 s). Retrying with the same id never creates a duplicate. A sale the server rejects is kept and shown as "needs review".

## Tests
```bash
npm run build && node tools/test_dashboard.cjs    # 20 end-to-end checks in demo mode
node tools/screens.cjs                            # screenshots of every screen at 1440 and 390 px
node tools/record_quote_live.cjs qa/quote.mp4     # side-by-side: website quote arriving on the dashboard
```
Website wiring: `node ../negril-auto/tools/test_live_site.js` (live reads, writes intercepted).

See `STAFF-GUIDE.md` (one-page how-to) and `OWNER-TO-FILL.md` (everything the owner still has to enter). `starter-parts.csv` is the website's current 48 part types, ready for Inventory → Import.
