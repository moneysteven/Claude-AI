# Staff app: roles, workspaces and tools

The staff app runs inside the shop's own Node app (`server.js`, SQLite). Everything in
`README.md` still applies; this page covers the roles and the tools each one gets.

## Roles

Each person has one role. Their menu holds at most five places, in the order the work happens;
everything else they may open is under **More**. Home shows at most three cards, with one clear
next step. `README-STAFF-APP.md` has the full map of who sees what.

| Role | Menu | Home |
| --- | --- | --- |
| Owner | Today · Orders · Stock · Team · More | Today (sales, orders waiting, staff on shift) · Needs you (decisions only) · This week (one line chart and best-sellers) |
| Store manager | Today · Orders · Sell · Stock · Team · More | The same as the owner |
| Counter (cashier, and online orders) | Orders · Sell · Look up · My shift · More | Online orders (New, Preparing, Ready for pickup) · Quick sale · Look up a book |
| Stock | Stock · Receive · Reorder · Look up · My shift · More | Running low · Deliveries to receive · Reorder list |
| Purchasing | Home · Purchase orders · Reorder · Suppliers · Look up · More | Needs you · Running low · Open purchase orders |
| Customer service | Home · Inquiries · Customers · Returns · Look up · More | Needs you · Inquiries · Look up a customer |
| Finance | Home · Money · Invoices · Cash-up · Reports · More | Today · Needs you · This week |
| HR | Home · Team · Schedule · Time off · My shift · More | Needs you · On shift now · This week’s hours |

Everyone also has **My shift** (breaks, hours, schedule, time off, Clock out and Switch
person), **My profile**, **Clock out** and **Switch person** in the account menu, **Announcements** (one quiet line on Home when there is a new one) and search
(⌘K or Ctrl K).

**Returns:** the counter and customer service can start a return. A manager or the owner
approves it before any money goes back, unless the owner ticks "Can refund returns without
the manager" for that person under More › Staff.

**Older accounts:** accounts from before roles keep working ("counter" becomes Counter,
"stock" becomes Stock). The owner can change anyone's role in **More › Staff**.

## What each tool does

- **Online orders.** New (paid, nobody on it yet), Preparing (someone pressed "Start
  preparing"), Ready for pickup, and Done today (folded). Each row has one button. The order
  sheet is a tick list: "Ready for pickup" turns on once every book is ticked. The hand-over
  asks for the customer's pickup code ("Check code"), then "Hand over". A paid website order
  shows up in New by itself, usually in well under a second.
- **Sell (checkout).** Scan a barcode or ISBN (a USB scanner types the code and Enter), or type a
  title. Change quantities, add a customer if they want one (optional), choose how they paid,
  enter the cash given to see the change, and complete the sale. Stock comes off the shelf
  count, and the receipt is ready to print. On phones that can read barcodes, the camera
  works too. If an item sells when the count says none are left, the sale still goes through
  and the item is flagged for a recount.
- **Returns.** Find the sale by its number, the customer's name or phone. Choose what is
  coming back and its condition: good items go back on the shelf, damaged ones are recorded
  as damaged. Quantities can never go above what was sold.
- **Customers.** One record per customer (matched by phone), built from online orders and
  counter sales, with purchases, returns, inquiries and staff notes.
- **Inquiries.** Questions, complaints and book requests, with who is handling each, notes,
  and how it was resolved.
- **Look up.** Title, author or ISBN: cover, level and how many are in.
  [Owner to fill in: shelf locations].
- **Reorder.** "Add to reorder" from Running low puts the item on a draft purchase order for
  its supplier (one per supplier). Change the amounts, then "Send to owner for approval".
- **Clock out.** "Ready to finish?" shows today's hours and breaks; the counter can enter the
  cash counted in the drawer, and anyone can leave a note for the next shift or the owner.
  Notes show on the owner's Team page and as one quiet line on the next person's Home.
- **Inventory.** Every item with filters, sorting and pages; an item page with its full stock
  history (deliveries, sales, returns, counts, adjustments) and reorder settings. **Receive**
  a delivery against a purchase order or on its own; **Count** the shelf; **Adjust** with a
  reason (damaged, missing, found, correction); see **Damaged and missing** for a period.
- **Purchasing.** Purchase orders go draft, then waiting for approval, approved, ordered,
  and part or fully received. The owner and manager approve; their own orders are approved
  when they send them. **Reorder** lists items at or below their reorder level after
  counting what is already on order. **Suppliers** keeps contacts and notes.
- **Finance.** Sales by channel and payment method, refunds and returns, expenses, and the
  difference, for any period, with a chart. **Transactions** lists every sale, refund,
  return and expense. **Invoices** tracks supplier bills: unpaid, due soon and overdue.
  **Cash-up** compares the drawer with the day's cash sales and cash refunds. **Payouts**
  matches card money arriving in the bank to the payments it covers, showing the fees.
  **Reports**: summary, best sellers, sales by kind, by day and expenses by category, each
  with a spreadsheet.
- **People.** The directory with contact details and who is in today; the weekly
  **schedule** (copy last week, approved time off shown); **attendance** (planned shifts
  against clock-in times, and the timesheet spreadsheet); **time off** requests and answers.
  Approving time off removes that person's planned shifts on those days.

Every change is in the activity log with who and when.

## Design

`public/ui.css` holds the design system as CSS custom properties: the day and evening colours
(every text pair checked for WCAG AA), Jost for everything and Cormorant Garamond for the
wordmark and greetings, an 8pt spacing scale, radius 16 for cards and 12 for buttons and
inputs, borderless cards with one soft shadow. `public/ui.js` runs the shared behaviour:
day/evening, search (⌘K), the clock-out sheet, confirmations for things that can't be undone,
field checks as you go, and keyboard shortcuts (`?` lists them).

- A 64px top bar (wordmark, Search ⌘K, day/evening, Website ↗, test-mode dot, your initials).
  The menu is a 232px rail on desktop, a 76px icon rail with names on tablets, and a bar at
  the bottom on phones (four places, then More).
- One primary button per screen; everything else is a quiet button or a link.
- Text is never under 15px; body text is 17px. Every tap target is at least 48 by 48.
- Gentle motion: pages rise 8px as they appear, a new online order slides in and holds a gold
  wash for 3 seconds. With reduced motion there are only 120ms fades.
- Checked with axe on every screen, day and evening, at 1440 and 390 wide: no issues.

Keyboard: ⌘K or Ctrl K search · in Orders N (New), P (Preparing), R (Ready), J and K to move,
Enter to open, Esc to close · each role's quick actions have one letter (shown in search) ·
? lists them all. Shortcuts never fire while you are typing.

## Demo

```bash
npm run seed:demo -- --orders
```

```bash
npm start
```

Open http://localhost:3000/staff/signin. All demo data is fictional and marked "(demo)";
supplier names start with "Demo supplier". Everyone signs in with the shop email
(`shop@example.com` in the demo, a reserved example address) and their own password:

| Demo person | Password (demo only) | Role |
| --- | --- | --- |
| Owner | `owner-demo` | Owner |
| Keisha (demo) | `keisha-demo` | Counter (cashier) |
| Andre (demo) | `andre-demo` | Counter (online orders) |
| Tanisha (demo) | `tanisha-demo` | Stock |
| Manager (demo) | `manager-demo` | Store manager |
| Buyer (demo) | `buyer-demo` | Purchasing |
| Support (demo) | `support-demo` | Customer service |
| Accounts (demo) | `accounts-demo` | Finance |
| HR (demo) | `hrdesk-demo` | HR |

Greetings drop "(demo)": Keisha sees "Welcome, Keisha". Replace the demo people and demo
passwords before the shop uses this with customers.

## Signing in

- **Sign in** (`/staff/signin`): the shop email and your own password. The password says who
  you are, so passwords are unique among active staff. It is checked against every active
  person's bcrypt hash, always all of them; if two ever matched, nobody is signed in and the
  screen says "Please ask the owner to reset your sign-in." Signing in clocks you in, then
  Welcome ("Welcome back" if you were already on shift) holds 1.5 seconds and opens your Home.
- **5 wrong tries** on one device lock its Sign-in button for 5 minutes. A device is the
  `pbs_dev` cookie; a looser limit per network address stops someone clearing cookies.
- **First-time setup**: the owner adds a person under **More › Staff** with their name and
  role, and gets a one-time code (and link) to read out or show. It works once and expires after
  48 hours. The person chooses the name they want to be called and their own password.
- **Reset** gives a new code and stops the old password at once. **Deactivate** stops the
  password signing in; past clock-ins and actions stay in the log.
- **My profile** (account menu): your name, your own password, and whether this device is the
  shared counter tablet.
- **The shared counter tablet** shows "Switch person" in the top bar and signs out after 5
  minutes without use (it warns first, and waits, if a sale is in progress). A device becomes
  the counter tablet the first time a counter person signs in on it, or when ticked on My
  profile. Switch person never clocks anyone out; Clock out is separate.
- Retired: the name-tile kiosk, the staff ID field, the PIN pad and the username sign-in.
  `/staff/clock` and `/staff/login` lead to Sign in; `users.staff_no` and `users.pin_hash` stay
  in the database, unused. Older scrypt password hashes still work and become bcrypt at the
  next sign-in.

## Owner to fill in

- The bookstore sign-in email, and real staff names and roles (**More › Staff**). Each real
  person sets their own display name and password with their setup code
- Who may refund returns without the manager
- The ways customers can pay at the counter: `STORE_PAYMENT_METHODS` (default `Cash,Card`)
- The usual cash float (entered at each cash-up)
- The shop's real suppliers, their contacts and terms
- Reorder levels and order quantities for the items that matter most
- Shift length (`SHIFT_HOURS`), opening hours and staff policies, if they should appear
- Closing time (`CLOSING_TIME`, for example `18:00`): after it, anyone still on shift sees
  "It's closing time. Clock out when you're done." on Home
- Shelf locations, if Look up should say where each book lives
