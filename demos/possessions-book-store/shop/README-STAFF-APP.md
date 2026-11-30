# Staff app: what it holds, who sees what, and the path to Supabase

This is the plan the calm redesign followed (Step 0), kept up to date as the map of the
staff app. `README.md` covers setup; `README-DASHBOARD.md` covers each tool in detail.

## 1. Everything the app holds today

**Stores.** One SQLite file (`data/shop.db`, `node:sqlite`). Money is integer cents; days
are Jamaica days (UTC-5). Saved browser keys: `pbs-mode-<user id>` (day or evening, per person,
localStorage), `pbs-cart` (an unfinished counter sale, sessionStorage), `pbs-booklist`
(the public website (the customer's picked books, localStorage), and the
`possessions-orders` BroadcastChannel / storage ping added in this redesign.

| Table | What it is |
| --- | --- |
| `products` | The catalogue from `possessions-inventory.json`: name, category, subject, level, author, ISBN, barcode, image + `image_match`, `price_cents` (0 until the owner prices it), `qty`, `counted`, `sample` (1 = demo price), reorder level and quantity, usual supplier, cost |
| `orders`, `order_items` | Online orders and counter sales (`channel` online or store) |
| `events` | The activity log (every change, who by stable `user_id` and name, and when) |
| `users` | Owner and staff: display `name`, `role` owner or staff, `duty` (the job), `pass_hash` (bcrypt; empty until they set up), `active`, contact details. Retired, kept: kiosk `staff_no`, `pin_hash`, `username` (internal) |
| `setup_codes`, `settings` | One-time setup codes (hashed, 48 hours, used once) and the shop sign-in email |
| `shifts`, `breaks` | Clock-in, clock-out and breaks (ISO times), plus the clock-out handover note and drawer count |
| `announcements`, `announcement_reads` | Team notes and who has read them |
| `customers`, `cases`, `case_notes` | Customer records, inquiries, complaints and book requests |
| `returns`, `return_items` | Returns and refunds (requested, done, declined) |
| `stock_moves` | Every change to a shelf count (received, sold, counted, adjusted, returned, online holds) |
| `suppliers`, `purchase_orders`, `po_lines` | Purchasing (draft, submitted, approved, sent, partial, received, cancelled) |
| `invoices`, `expenses`, `cash_ups`, `payouts` | Finance |
| `leave_requests`, `schedule` | Time off and the weekly rota |

**How a website order reaches the app.** The customer ticks books on the website (kept in
the browser), then `GET/POST /checkout` creates an `orders` row with `status = 'pending'`,
`channel = 'online'`, its `order_items`, a pickup `code` (ABC-123) and a secret `token`. Stock
is held at once (`stock_moves` kind `online`). Payment (`/pay/test/:id`, or the Fygaro webhook)
calls `markPaid`: `status = 'paid'`, `paid_at`. Every change emits `orders` on the server's
event bus, which the staff screens receive over Server-Sent Events (`/staff/stream`), so the
order appears without a refresh. Then `preparing_at` (added in this redesign; older orders
without it count as New), `status = 'ready'` with `ready_at`/`ready_by`, and finally
`status = 'collected'` with `collected_at`/`collected_by`, only with the matching pickup code.
Other statuses: `cancelled`, `expired` (not paid in time, stock given back), `refunded`.
`attention` holds a warning the owner must clear before a hand-over.

| Order field | Values |
| --- | --- |
| `status` | pending, paid, ready, collected, cancelled, expired, refunded |
| board column | New = paid and no `preparing_at` · Preparing = paid with `preparing_at` · Ready for pickup = ready · Done today = collected today |

### Signing in: before and after

| Before (retired screens, data kept) | After |
| --- | --- |
| Clock-in kiosk with name tiles (`/staff/clock`), a staff ID field and a 4-number PIN pad; `users.staff_no`, `users.pin_hash` (scrypt) | One **Sign in** screen (`/staff/signin`): the shop's shared email plus each person's own password. `/staff/clock` now forwards to it. `staff_no` and `pin_hash` stay in the database, unused. |
| Owner password sign-in with a username (`/staff/login`); `users.username`, `users.pass_hash` (scrypt) | The same Sign in screen. `username` stays (internal only); `pass_hash` is now bcrypt. An older scrypt hash still works once and is upgraded to bcrypt at that sign-in. |
| Owner sets a password or a PIN for someone (Staff accounts) | The owner adds a person (name and role) and gives them a **one-time setup link or code**; the person chooses their own name and password. Reset issues a new code. The owner never sees a password. |
| My account (`/staff/account`): change password | **My profile** (`/staff/profile`): display name, password, and "this device is the shared counter tablet". `/staff/account` forwards to it. |
| Demo staff shared one password (`staff-demo-pass`) | Unique demo passwords (`owner-demo`, `keisha-demo`, …). |

New stores: `setup_codes` (hashed code and link token, 48-hour expiry, used time), `settings`
(`signin_email`, the shop's sign-in email), `events.user_id` (the stable staff id on every
logged action). New browser keys: cookies `pbs_dev` (this device, for the 5-try lockout),
`pbs_email` (only when "Remember this email on this device" is ticked) and `pbs_shared`
(this device is the shared counter tablet). A password is never stored or remembered in the browser.

## 2. The plan: page, roles, where it lives

Roles: **O** owner · **M** store manager · **C** counter (cashier and online orders) ·
**S** stock (inventory) · **B** purchasing · **CS** customer service · **F** finance · **H** HR.
"Menu" is the person's main menu (at most 5 items); "More" is the plain list page; "Home"
means a card on their Home; "Linked" means reached from a page that is in their menu.

| Page (route) | Who | Where it lives |
| --- | --- | --- |
| Sign in (`/staff/signin`), Welcome (`/staff/welcome`) | Everyone | In front of everything; website footer "Staff login" |
| First-time setup (`/staff/setup`, one-time link or code) | New people, after a reset | The owner's setup link or code |
| Switch person (`POST /staff/switch`) | Everyone | Top bar on the counter tablet, account menu, My shift |
| Clock out (sheet), goodbye (`/staff/bye`) | Everyone | Account menu and My shift |
| My profile (`/staff/profile`) | Everyone | Account menu |
| Retired: name-tile kiosk, staff ID, PIN pad, username sign-in | Nobody | Forward to Sign in; data kept |
| Home (`/staff/home`) | Everyone | Menu (Today, Orders or Home), wordmark |
| Online orders board (`/staff`) | O M C | Menu "Orders" (C: Home is Orders) |
| One order (`/staff/orders/:id`, sheet) | O M C (+ CS F to read) | Tapping an order, search |
| Pickup by code (`/staff/pickup`) | O M C | Ready column "Hand over", More, quick action |
| Find an order (`/staff/find`) | O M C CS S F | Search only (the ⌘K dialog), More |
| Sell / Checkout (`/staff/checkout`) | O M C | Menu "Sell" (C, M), Home card "Quick sale" (C) |
| Returns (`/staff/returns…`) | O M C CS | More (O M C), Menu (CS) |
| Customers (`/staff/customers…`) | O M C CS | More (O M C), Menu (CS) |
| Inquiries (`/staff/inquiries…`) | O M C CS | More (O M C), Menu (CS) |
| Look up a book (`/staff/lookup`) | Everyone | Menu "Look up" (C S B CS), Home card (C), More |
| Stock (`/staff/stock`) | O M S | Menu "Stock" |
| All items and history (`/staff/inventory`, `/item/:id`) | O M S B | Stock tabs, More |
| Receive a delivery (`/staff/inventory/receive`) | O M S | Menu "Receive" (S), Home card (S), Stock tabs |
| Adjust, Damaged and missing | O M S | Stock tabs, More |
| Reorder list (`/staff/inventory/reorder`) | O M S B | Menu "Reorder" (S), Home card (S) |
| Purchase orders, suppliers, reorder suggestions (`/staff/purchasing…`) | O M B | Menu (B), More (O M) |
| Finance overview, transactions, orders, expenses, invoices, cash-up, payouts, reports | O F (M: cash-up) | Menu (F), More (O, M cash-up) |
| Team (`/staff/team`): on shift, week hours, time off, handover notes, write an announcement | O M H | Menu "Team" |
| Directory, Schedule, Attendance, Time off (`/staff/people…`) | O M H | Team tabs, Menu (H) |
| Announcements (`/staff/announcements`) | Everyone | One quiet line on Home, More |
| My shift (`/staff/shift`): breaks, hours, schedule, time off | Everyone | Menu (C S), account menu |
| My account (`/staff/account`) | Everyone | Now My profile |
| Search (⌘K dialog, `/staff/search`, `/staff/search.json`) | Everyone | Top bar |
| More (`/staff/more`) | Everyone | Last item of every menu |
| Products & prices (`/owner/products…`) | O | More |
| Staff (`/owner/staff`, was Staff accounts): add, setup codes, reset, deactivate, sign-in email | O | More |
| Activity log (`/owner/activity`) | O M | More |
| Receipts and bag labels (print) | O M C | From an order or sale |
| Test mode notice | Everyone | Top bar dot (kept logic: `PAYMENT_PROVIDER=test`) |
| Website "Staff login" link | Public | Website footer, to Sign in |
| Public checkout, test payment, order page, webhooks | Customers | Unchanged |

Menus (at most 5, then More):

| Role | Menu |
| --- | --- |
| Owner | Today · Orders · Stock · Team · More |
| Store manager | Today · Orders · Sell · Stock · Team · More |
| Counter (cashier, online orders) | Orders (their Home) · Sell · Look up · My shift · More |
| Stock | Stock · Receive · Reorder · Look up · My shift · More |
| Purchasing | Home · Purchase orders · Reorder · Suppliers · Look up · More |
| Customer service | Home · Inquiries · Customers · Returns · Look up · More |
| Finance | Home · Money · Invoices · Cash-up · Reports · More |
| HR | Home · Team · Schedule · Time off · My shift · More |

## 3. Later: moving to Supabase

Nothing here uses Supabase yet. When the shop wants a hosted database:

1. **Create the project** and keep the keys in environment variables only:
   `SUPABASE_URL`, `SUPABASE_ANON_KEY` (public website) and `SUPABASE_SERVICE_ROLE_KEY`
   (server only, never sent to a browser).
2. **Tables.** Create `orders`, `order_items`, `shifts`, `breaks` and `announcements` with
   the same columns as the SQLite tables above (money in integer cents, times as
   `timestamptz`), plus:
   - `staff` (from `users`): `id` (stable; shifts, breaks and events point at it),
     `display_name`, `role` and `duty`, `password_hash` (bcrypt, never a plain password;
     empty until the person sets up), `deactivated_at` (optional; set instead of deleting
     anyone), `created_at`. The shop sign-in email goes in a one-row `settings` table.
   - `staff_setup_codes`: `staff_id`, `code_hash` and `token_hash` (SHA-256 of the one-time
     code and link, never the code itself), `created_at`, `expires_at` (48 hours), `used_at`.
   Copy the data with a one-off export (`sqlite3 data/shop.db .dump`, or a small Node script
   that reads each table and inserts in batches). The retired `staff_no` and `pin_hash` need
   not move.
   - **Signing in stays on the server.** The shared email plus a personal password doesn't map
     onto one Supabase Auth user per person, so keep the check in an Edge Function (or this Node
     server) with the service key: test the password against every active `password_hash`
     (all of them, never stopping early), refuse two matches, count wrong tries per device, then
     mint a short-lived session for that staff id (for example a signed JWT with `staff_id` and
     `role` claims that RLS policies read). The browser never reads `staff` or
     `staff_setup_codes`.
3. **Row Level Security on every table.** With RLS on and no policy, nobody can read anything.
   - The public website gets **no** select, update or delete policy on `orders` or
     `order_items`. It can only create an order through an RPC, for example
     `create_order(lines jsonb, customer jsonb)`, written as `security definer`. The RPC
     prices every line from `products` (never from the browser), holds the stock, inserts the
     order and its items, and returns only the order number and the payment link.
   - Signed-in staff (the session from the sign-in function, whose `staff_id` claim names an
     active `staff` row) get `select` and `update` on `orders` and `order_items`. Status changes go through RPCs too
     (`start_preparing`, `mark_ready`, `hand_over(order_id, code)`), so the pickup-code check
     stays on the server.
   - `shifts`, `breaks`: staff can insert and read their own rows; the owner reads all.
   - `staff`, `staff_setup_codes`, `settings`: no policy for anyone (only the server's
     functions touch them), so no hash or code ever reaches a browser.
   - `announcements`: everyone signed in reads; the owner, manager and HR write.
4. **Realtime.** Turn on Realtime for `orders` (`alter publication supabase_realtime add table orders;`)
   and have the staff app subscribe to `postgres_changes` on `orders` in place of
   `/staff/stream`. RLS applies to Realtime, so only signed-in staff receive changes.
5. **Payments.** Point the Fygaro webhook at a Supabase Edge Function (or keep this Node
   server for it) that checks the signature and calls a `mark_paid` RPC with the service key.
6. **Switch over** in a quiet hour: stop taking orders, copy the last data, change the
   environment variables, test one order end to end, then open again.
