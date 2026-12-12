# Conroy CRM: access levels and permissions

Design, 12 December 2026. Spec part A §3 (access levels, owner control), part B (departments as teams with managers).
The database side is in [schema.sql](schema.sql) (PART 12, policies). The routes are in [API.md](API.md).

Everything here is enforced **on the server, on every request**. Hiding a button is only a courtesy. A person who
calls a route they may not use gets `403 not_allowed`. A person who asks for a record outside their scope gets
`404 not_found`, exactly as if it did not exist.

---

## 1. The four access levels

| Level | In one line |
|---|---|
| **Full access** | Everything. |
| **Operations** | All records (customers, leads, deals, follow-ups, sales). No accounting, downloads, team or settings. |
| **Sales manager** | The customers, leads and deals of the department they manage, plus their own. Team reports. |
| **Sales rep** | Only their own customers (defined exactly in §3). Their own figures. |

Each person has exactly one level. The owner can fine-tune what the three limited levels may do (§4).

## 2. The owner

- **The owner** is the person who signed the business up (`memberships.is_owner`). There is exactly one.
- The owner always has Full access. Other people can also have Full access.
- **Only the owner** can:
  - hand ownership to another Full-access person;
  - close the business account (delete all its data);
  - be the target of nothing: no one else can pause the owner, sign the owner out, reset the owner's two-step sign-in,
    lower the owner's level or deactivate the owner.
- The owner can never be paused automatically (unusual activity). Neither can the last active Full-access person.
  This keeps a business from being locked out of its own CRM.

## 3. Scope: which records a person can see

### 3.1 The rule for each level

| Level | Customers and leads they can see |
|---|---|
| Full access | All. |
| Operations | All. |
| Sales manager | Records looked after by themselves or by anyone in a department they manage, plus records looked after by no one (so they can share out new leads). The owner can widen this to "All" (§4.2). |
| Sales rep | Records where they are the person who looks after it (`owner_user_id` = them). Nothing else. |

"Looks after" is the spec's "who on the team looks after them". It is the `owner_user_id` column on customers, leads
and deals.

### 3.2 "Only their own customers", precisely (Sales rep)

A sales rep can see:

1. **Customers** they look after.
2. **Leads** they look after.
3. **Deals** they look after, **and** deals of customers they look after.
4. **Contacts, tags and "products they buy"** of a customer they can see.
5. **Activities** (calls, WhatsApp messages, emails, visits, meetings, notes) linked to a customer, lead or deal they
   can see.
6. **Follow-ups** assigned to them, and follow-ups linked to a customer, lead or deal they can see.
7. **Sales** (orders) of a customer they can see, with their lines.
8. **QuickBooks invoices and payments** of a customer they can see, only if the owner turned on "See accounting"
   for sales reps.
9. The **product list** (names and prices). Everyone needs it to record a sale.

A sales rep cannot see unassigned records, other people's records, other people's figures, or the team list (they
see their own profile only).

Edge cases, decided:
- **A customer is handed to someone else.** The rep stops seeing it at once. The hand-over screen offers "Also move
  open deals and open follow-ups" (ticked by default).
- **A rep looks after a deal on a customer they cannot see.** This can only happen if the customer is moved later.
  The rep keeps the deal. The card shows "Customer: looked after by someone else" with no details.
- **Duplicate check.** When a rep adds a customer whose phone or email already exists in the business under someone
  else, they see "This customer may already be looked after by someone in your business. Ask your manager." They do
  not see who or what. (The check is `crm.customer_exists_in_business`, which answers yes or no only.)

### 3.3 How the three locks enforce scope

1. **App layer.** The request context carries `scope = {mode: 'all' | 'list', users: [...], unassigned: bool}`, made
   from the session on every request. Every query adds the scope condition.
2. **Database row-level security.** The same scope is set per transaction (`app.scope`, `app.scope_users`,
   `app.scope_unassigned`). RESTRICTIVE policies on customers, leads and deals check it. Children (contacts, deals,
   activities, follow-ups, sales, lines, QuickBooks documents) are visible only if their parent is. With no scope set,
   these tables show nothing. Proved on PostgreSQL 16: a rep sees 1 of 3 customers, cannot update another rep's
   customer (0 rows), and cannot create a customer for someone else (policy error).
3. **Same answer for "missing" and "not yours".** Record routes answer `404` with the same body and timing.

The business boundary (tenant) is a separate, outer lock: see [THREAT-MODEL.md](THREAT-MODEL.md) T1–T4.

## 4. Rules the owner can adjust (Settings › Access rules)

### 4.1 Adjustable permissions

Spec: "People with limited access can't download data, delete records or change settings. The owner can adjust these
rules in Settings." These are the switches. Each one is per level. Full access always has all of them.

| Permission key | Plain words on the switch | Operations | Sales manager | Sales rep |
|---|---|---|---|---|
| `data.download` | Download data (spreadsheets and PDFs) | Off | Off | Off |
| `records.delete` | Delete records | Off | Off | Off |
| `records.import` | Bring in data from a spreadsheet | Off | Off | Off |
| `settings.business` | Change business settings (name, logo, colour, deal stages, lists, reminder time) | Off | Off | Off |
| `products.manage` | Add and change products | **On** | Off | Off |
| `accounting.view` | See accounting (invoices, payments, what customers owe) | Off | Off | Off |
| `customers.reassign` | Hand customers to someone else | **On** | **On** (within their department) | Off |
| `qbo.approve` | Approve documents before they go to QuickBooks, and press Retry | Off | Off | Off |

- Defaults follow the spec. Only differences from the defaults are stored (`crm.permission_rules`).
- A change applies at once to everyone at that level (their open pages reload their access through the live event
  `rules`).
- Changing a rule needs a fresh code and is written to the security log (`settings.access_rules_changed`, with the
  old and new values).

### 4.2 Other owner choices that shape access

| Setting | Choices | Default |
|---|---|---|
| Sales managers see | Their departments' records · All records | Their departments' records |
| Who counts toward targets | Won deals · Recorded sales · Both (a sale made from a won deal counts once) | Both |
| Require two-step sign-in for everyone | On · Off | Off |
| Sign people out after | 5 · 15 · 30 · 60 minutes of inactivity | 30 minutes |
| Unusual activity: alert above / pause automatically | floor 20–500, ceiling 50–2,000 / On · Off | 60, 200 / Off |

### 4.3 Locked to Full access (never adjustable)

Team and access levels · Access rules themselves · Security settings, pausing people, signing people out, resetting
two-step sign-in, signing everyone out · The security log · Plan and seats · QuickBooks connect, disconnect and
settings · Assistant settings · Sample data. These protect the business itself, so they stay with Full access.

### 4.4 Base keys (fixed per level, used by the route table)

These keys are not switches. They name what each level can do so that every route in [API.md](API.md) declares one
key. Records are still limited by scope (§3).

| Key | Full | Operations | Sales manager | Sales rep |
|---|---|---|---|---|
| `customers.view`, `customers.edit` | Yes | Yes | Yes | Yes |
| `leads.view`, `leads.edit` | Yes | Yes | Yes | Yes |
| `deals.view`, `deals.edit` | Yes | Yes | Yes | Yes |
| `activities.log`, `tasks.edit` | Yes | Yes | Yes | Yes |
| `sales.view`, `sales.edit` | Yes | Yes | Yes | Yes |
| `products.view` | Yes | Yes | Yes | Yes |
| `dashboard.view`, `reports.view` | Yes | Yes | Yes | Yes |
| `team.view` | Yes (everyone) | Yes (names and titles) | Yes (their departments) | Yes (self) |
| `assistant.use` | Yes | Yes | Yes | Yes |
| `team.manage`, `security.manage`, `security.log`, `access_rules.manage`, `plan.manage`, `qbo.manage`, `sample_data.manage`, `assistant.settings` | Yes | No | No | No |
| `owner` (transfer ownership, close the business) | Owner only | No | No | No |

## 5. The matrix

Key: **Yes** allowed · **No** not allowed and not adjustable · **Off\*** not allowed until the owner turns it on ·
**On\*** allowed until the owner turns it off · **All / Dept / Own** = which records (§3). "Dept" = the departments a
sales manager manages, plus their own and unassigned records.

### 5.1 Customers, leads, deals (spec §2)

| Action | Full | Operations | Sales manager | Sales rep |
|---|---|---|---|---|
| See customers, contacts, tags, notes | All | All | Dept | Own |
| Search by name, phone or email | All | All | Dept | Own |
| Add a customer | Yes | Yes | Yes (looked after by them or their department) | Yes (looked after by them) |
| Edit a customer | All | All | Dept | Own |
| Choose who looks after a customer | Yes | On\* | On\* (within Dept) | Off\* (only away from themselves) |
| Delete a customer (to Recently deleted) | Yes | Off\* | Off\* | Off\* |
| Restore from Recently deleted | Yes | with `records.delete` | with `records.delete` | with `records.delete` |
| Import customers from CSV | Yes | Off\* | Off\* | Off\* |
| Download customers as CSV | Yes | Off\* | Off\* | Off\* |
| See and add leads | All | All | Dept | Own |
| Turn a lead into a customer and a deal | All | All | Dept | Own |
| See deals and the board | All | All | Dept | Own |
| Add, edit, drag deals between stages | All | All | Dept | Own |
| Mark a deal won or lost (with a reason) | All | All | Dept | Own |
| Rename, add, reorder, remove deal stages | Yes | Off\* (`settings.business`) | Off\* | Off\* |
| Edit lists (customer types, lead sources, won/lost reasons, tags) | Yes | Off\* (`settings.business`) | Off\* | Off\* |
| See products and prices | Yes | Yes | Yes | Yes |
| Add or change products | Yes | On\* | Off\* | Off\* |

### 5.2 Conversations, follow-ups, sales, dashboard

| Action | Full | Operations | Sales manager | Sales rep |
|---|---|---|---|---|
| Log a call, WhatsApp, email, visit, meeting | All | All | Dept | Own |
| One-tap Call and WhatsApp | All | All | Dept | Own |
| Edit their own logged activity | Yes | Yes | Yes | Yes (within 24 hours) |
| Edit someone else's activity | Yes | Yes | Dept | No |
| Delete an activity | Yes | Off\* | Off\* | Off\* |
| Add follow-ups for themselves | Yes | Yes | Yes | Yes |
| Give a follow-up to someone else | Anyone | Anyone | Dept | No |
| Mark follow-ups done, or cancel them | All | All | Dept | Own |
| Get the daily reminder email | Yes | Yes | Yes | Yes (each person can turn it off) |
| Record a sale (order with product lines) | All | All | Dept | Own customers |
| Edit or void a sale | All | All | Dept | Own (until it is in QuickBooks) |
| Dashboard | Whole business | Whole business, no accounting | Dept | Own |
| Sales against target on the dashboard | Business and each person | Business only | Dept and each member | Own |

### 5.3 Reports and retention (spec §4)

| Action | Full | Operations | Sales manager | Sales rep |
|---|---|---|---|---|
| Sales performance by period | All | All (no invoiced sales) | Dept | Own |
| By person (won vs target, win rate, deal size, days to close, conversations) | Everyone | Everyone | Dept members | Self only |
| Invoiced sales (from QuickBooks or recorded sales) | Yes | Off\* (`accounting.view`) | Off\* | Off\* |
| Where leads come from | All | All | Dept | Own |
| Retention rate and statuses (Active, At risk, Lapsed) | All | All | Dept | Own |
| "Due to reorder" list | All | All | Dept | Own |
| Change retention settings | Yes | Off\* (`settings.business`) | Off\* | Off\* |
| Download a report (CSV or PDF) | Yes | Off\* | Off\* | Off\* |

### 5.4 Team, security, settings (spec §3)

| Action | Full | Operations | Sales manager | Sales rep |
|---|---|---|---|---|
| See the team (org chart) | Everyone, with emails | Names and job titles | Their departments | Themselves |
| Add staff (temporary password), change job title, department, level | Yes | No | No | No |
| Set monthly sales targets | Yes | No | No | No |
| Create, rename, remove departments; choose a manager | Yes | No | No | No |
| Deactivate someone and hand their customers to someone else | Yes | No | No | No |
| Pause or unpause an account | Yes (not the owner) | No | No | No |
| Sign someone out everywhere; reset their two-step sign-in; new temporary password | Yes (not the owner) | No | No | No |
| Sign everyone out at once | Yes | No | No | No |
| Require two-step for everyone; inactivity time; unusual-activity settings | Yes | No | No | No |
| See unusual-activity alerts | Yes | No | No | No |
| See, download and check the security log | Yes | No | No | No |
| Access rules (§4) | Yes | No | No | No |
| Business name, logo, colour, sign-in link, country, currency, time zone | Yes | Off\* | Off\* | Off\* |
| Plan and seats (US$25 per person a month) | Yes | No | No | No |
| Add or remove sample data | Yes | No | No | No |
| Hand ownership to someone else; close the business | Owner only | No | No | No |
| Their own password, two-step sign-in, recovery codes, devices | Yes | Yes | Yes | Yes |

### 5.5 QuickBooks Online (spec §5)

| Action | Full | Operations | Sales manager | Sales rep |
|---|---|---|---|---|
| Connect or disconnect QuickBooks; choose estimate or invoice for won deals; approval switch | Yes | No | No | No |
| Match existing QuickBooks customers at first connect | Yes | No | No | No |
| See invoices, payments and what a customer owes | Yes | Off\* | Off\* (Dept) | Off\* (Own) |
| Approve or cancel documents waiting for approval | Yes | Off\* | Off\* | Off\* |
| See the "didn't go through" list and press Retry | Yes | with `qbo.approve` | with `qbo.approve` | with `qbo.approve` |
| Download customers, products, invoices in QuickBooks' import layout | Yes | Off\* (`data.download`) | Off\* | Off\* |
| Import sales from CSV | Yes | Off\* (`records.import`) | Off\* | Off\* |

Recording a sale or winning a deal sends documents to QuickBooks automatically (subject to the approval switch). That
needs no extra permission: the person is using the CRM normally.

### 5.6 Assistant (spec §6)

| Action | Full | Operations | Sales manager | Sales rep |
|---|---|---|---|---|
| Ask how to do something | Yes | Yes | Yes | Yes |
| Ask about data | All | All, no accounting | Dept | Own |
| Photo to data (card, then Confirm) | Yes | Yes | Yes | Yes (saves only what they could save by hand) |
| Turn the assistant off; set daily limits; see usage | Yes | No | No | No |

The assistant uses the person's own context: same scope, same permissions, same audit. It has no write tools; only
the person's Confirm saves ([AI-ASSISTANT.md](AI-ASSISTANT.md) §6–§7).

### 5.7 Step-up ("a fresh code") applies on top

Even when a level allows an action, these need a code from the last 5 minutes (a password if the person has no
two-step sign-in): every download; every Settings, team, security, access-rule and plan change; QuickBooks connect,
disconnect and settings; sample data; and the person's own email, password and two-step changes. A sign-in counts as
fresh.

## 6. Fields: what each level sees on a record

| Field group | Full | Operations | Sales manager | Sales rep |
|---|---|---|---|---|
| Name, contact person, phone, WhatsApp, email, address, type, tags, notes, products they buy, who looks after them | Yes | Yes | Yes (Dept) | Yes (Own) |
| Deal values, expected close dates, sale amounts | Yes | Yes | Yes | Yes |
| Retention status, usual time between orders, next order due | Yes | Yes | Yes | Yes |
| Balance owed, invoices, payments, QuickBooks status | Yes | `accounting.view` | `accounting.view` | `accounting.view` |
| Other people's targets and results | Yes | Business totals only | Dept members | No |
| Other people's email and phone | Yes | No | No | No |
| Security log, sessions, devices of others | Yes | No | No | No |

The server builds every response from an allowlist per level. It never sends a field the level may not see, even
hidden.

## 7. Departments (teams) and their managers

- The owner names the departments (suggested: Sales, Accounting, Customer service, Operations, Marketing, Human
  resources). Each person belongs to at most one department. The company name sits at the top of the org chart, then
  the owner, then each department with its manager first and line staff under them.
- A department has at most one **manager**. The manager must be Full access, Operations or Sales manager. If the owner
  picks a sales rep, the app asks: "Make Sam a Sales manager so they can see the department's customers?"
- What being a manager changes:
  - For a **Sales manager**, "Dept" scope = everyone in the departments they manage, plus themselves, plus unassigned
    records. A Sales manager who manages no department sees only their own records, and the owner sees the hint
    "Pick a department for Sam to manage".
  - For any manager: the department's dashboard and follow-ups view, and the department's totals in reports.
  - Managers do not get team or security powers. Those stay with Full access.
- Moving a person to another department changes what their manager can see at once.

## 8. "If everyone has full access, hide the options that only apply to limited users"

- **The rule.** `limited_users_present` = at least one active (not sample, not deactivated) person in the business has
  a level other than Full access. The server computes it on every session load and sends it in `GET /api/session`.
- **When it is false, the app hides:**
  - Settings › Access rules (the whole page);
  - the "Sales managers see" setting;
  - "Who can see this" notes and scope hints on lists ("Only you and your manager can see these");
  - the "Me / My department / Everyone" switch on the dashboard and reports (everyone sees everything anyway);
  - "Ask your manager" and "You don't have access" explanations;
  - per-level columns in the Team list.
- **Always shown:** the access level choice when adding a person (that is how a limited person is added), and each
  person's level on their own page.
- When the first limited person is added, the options appear at once for everyone (live event `rules`).
- This is display only. The server checks permissions the same way either way.

## 9. Deactivating someone and handing over

1. Full access opens the person and presses **Deactivate**.
2. The app shows what they look after: customers, leads, open deals, open follow-ups. It suggests their department
   manager as the new person. The owner can pick anyone who can see those records.
3. On Confirm (fresh code), in one transaction: everything moves; the person's sessions are deleted; their status
   becomes `deactivated`; one security-log row records the counts (`team.person_deactivated`, `record.bulk_reassigned`).
4. Their history stays: activities still show who logged them. They no longer count as a seat.
5. Reactivating restores access with a new temporary password. Records are not moved back.

## 10. How the server checks (for builders)

- Every route declares `{auth, perm, stepUp, scope}` in the route table. A test fails if a route has no declaration
  (`routes.inventory_complete`).
- `permissions(level, tenantRules)` returns a frozen Set from the defaults in `server/auth/permissions.js` plus the
  stored rules. Unknown keys fail closed.
- Scope is computed once per request: `all` for Full and Operations; for Sales manager, the member ids of departments
  they manage plus themselves (or `all` if the owner chose that); for Sales rep, themselves only.
- The API matrix test calls every route as each of the four levels, and as a person from another business, and checks
  the expected status (`api.matrix_every_route_every_level`).
- The row-level-security suite repeats the scope checks directly in SQL (`rls.scope_*`).
