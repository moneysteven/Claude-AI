# Staff app: roles, workspaces and tools

The staff app runs inside the shop's own Node app (`server.js`, SQLite). Everything in
`README.md` still applies; this page covers the roles and the tools each one gets.

## Roles

Each person has one role. They see only their own tools, and their menu shows only those.
The owner sees everything.

| Role | Starts on | Tools |
| --- | --- | --- |
| Owner | Home: sales, trends, stock, alerts, team | Everything, plus prices, staff accounts and the activity log |
| Store manager | Home: today's operations and approvals | Checkout, online orders, pickup, returns (and approving them), customers, inquiries, inventory, purchasing (and approving orders), cash-up, people, activity log |
| Cashier | Checkout | Checkout, pickup, returns, customer lookup |
| Order fulfillment | Online orders | Online orders (bagging), pickup |
| Inventory | Home: stock alerts and deliveries | Inventory, receiving, counts, adjustments, damaged and missing |
| Purchasing | Home: open orders and reorders | Purchase orders, suppliers, reorder suggestions, inventory (view) |
| Customer service | Home: open inquiries | Customers, inquiries, returns |
| Finance | Home: money, bills, reconciliation | Finance: transactions, orders, expenses, invoices, cash-up and payouts, reports |
| HR | Home: people tasks | People: directory, schedule, attendance, time off |

Everyone also has **My shift** (clock in and out, breaks, their schedule, time off) and
**Announcements** (the owner, manager and HR can post).

**Returns:** cashiers and customer service can start a return. A manager or the owner
approves it before any money goes back, unless the owner ticks "Can refund returns without
the manager" for that person in Staff accounts.

**Older accounts:** accounts from before roles keep what they could do ("counter" becomes
Order fulfillment, "stock" becomes Inventory). The owner can change anyone's role in
**Staff accounts**.

## What each tool does

- **Checkout.** Scan a barcode or ISBN (a USB scanner types the code and Enter), or type a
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

`public/ui.css` holds the design system: colours (light and dark), type, spacing, radii and
every component. `public/ui.js` runs the shared behaviour: the menu (narrow, wide, or a
drawer on phones), light and dark, confirmations for things that can't be undone, field
checks as you go, and keyboard shortcuts (`?` lists them).

- The sidebar groups places by department. On phones a tab bar holds the four main places
  for that role, and Menu opens the rest.
- Every page has the same heading, tabs, tables (search, filters, sorting, pages), forms,
  messages and status badges. Messages stay in the page; nothing covers the work.
- Motion is kept to what explains a change (a new online order is highlighted). With
  reduced motion there is none.
- Checked with axe on every page, light and dark, at desktop and phone width: no issues,
  including colour contrast.

## Demo

```bash
npm run seed:demo -- --orders
```

```bash
npm start
```

Open http://localhost:3000/staff/clock. All demo data is fictional and marked "(demo)";
supplier names start with "Demo supplier".

| Demo account | Kiosk ID | PIN | Role |
| --- | --- | --- | --- |
| Owner | 1000 | 1000 | Owner |
| Keisha (demo) | 1001 | 1111 | Cashier |
| Andre (demo) | 1002 | 2222 | Order fulfillment |
| Tanisha (demo) | 1003 | 3333 | Inventory |
| Manager (demo) | 1004 | 4444 | Store manager |
| Buyer (demo) | 1005 | 5555 | Purchasing |
| Support (demo) | 1006 | 6666 | Customer service |
| Accounts (demo) | 1007 | 7777 | Finance |
| HR (demo) | 1008 | 8888 | HR |

Password sign-in (for the owner's settings) is unchanged: `owner` / `change-me-now-please`
in development, and `staff-demo-pass` for the demo staff usernames above.

## Owner to fill in

- Staff names, roles, kiosk IDs and PINs (Staff accounts)
- Who may refund returns without the manager
- The ways customers can pay at the counter: `STORE_PAYMENT_METHODS` (default `Cash,Card`)
- The usual cash float (entered at each cash-up)
- The shop's real suppliers, their contacts and terms
- Reorder levels and order quantities for the items that matter most
- Shift length (`SHIFT_HOURS`), opening hours and staff policies, if they should appear
