# Conroy CRM: access levels and permissions

Design, 12 December 2026. Spec part A §3 (access levels, owner control), part B (departments as teams with managers).
The database side is in [schema.sql](schema.sql) (PART 5b request context, PART 11 checked functions and guards,
PART 12 policies). The routes are in [API.md](API.md). Revised the same day after the design review: the database
now computes permissions and scope itself, Operations no longer sees the team or manages products by default, the
owner can fine-tune one person's access (§4.5), and step-up is always a new code (§5.7). Updated 14 December 2026
for phase 2 ([PHASE-2-BRIEF.md](PHASE-2-BRIEF.md)): the industry, extra fields, photos and PDF files, the storage
quota (§5.1, §5.4), and the owner's read-only "View as" planned for phase 3 (§5.8, OWNER-DECISIONS D26).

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

Each person has exactly one level. The owner can fine-tune what the three limited levels may do (§4), and where one
person needs something different from the rest of their level, that one person's switches (§4.5).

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
- These protections are in the database, not only in the routes: the guard trigger on memberships refuses any change
  to the owner's row by anyone but the owner, and the sign-out, pause, reset and new-password functions refuse the
  owner as a target unless the owner calls them (proved: a second Full-access person cannot pause the owner, delete
  the owner's sessions or reset the owner's two-step sign-in).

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
10. **Files** (photos and PDF files) linked to a customer, lead or deal they can see, plus the business's logo. Files
    linked to someone else's records are invisible (row-level security on `files`, proved).
11. **Extra fields** (the industry's fields, such as "Birthday" or "Table preference") of a customer they can see. The
    list of fields is the same for everyone in the business; the values follow the customer (proved).
12. **Names of active people** in pickers (`people.pick`: id and name only), so they can see who looks after a record
    they share and choose a person when handing a customer over (if allowed).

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

1. **App layer.** The request context carries `scope = {mode: 'all' | 'list', users: [...], unassigned: bool}`, which
   the database returns from `crm.begin_request` at the start of every request. Every query adds the scope condition.
2. **Database row-level security.** The server does not tell the database the scope. `crm.begin_request` reads the
   session row, the membership, the departments and the access rules, computes the permissions and the scope, and
   seals them into the transaction's request context (an HMAC bound to the connection and the transaction, with a key
   SQL cannot read). The app cannot change them with `set_config`: an edited, forged or copied context reads as "no
   context". RESTRICTIVE policies on customers, leads, deals and files check the scope. Children (contacts, deals,
   activities, follow-ups, sales, lines, QuickBooks documents, balances, files) are visible only if their parent is.
   With no context, these tables show nothing. Proved on PostgreSQL 16.15: a rep sees 1 of 3 customers in each of 7
   tables, cannot update another rep's customer (0 rows), cannot create a customer for someone else (policy error),
   and cannot raise their own level, change access rules or delete anyone's sessions (refused).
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
| `settings.business` | Change business settings (name, logo, colour, industry, extra fields, deal stages, lists, reminder time) | Off | Off | Off |
| `products.manage` | Add and change products | Off | Off | Off |
| `accounting.view` | See accounting (invoices, payments, what customers owe) | Off | Off | Off |
| `customers.reassign` | Hand customers, leads and open deals to someone else | **On** | **On** (within their department) | Off (when on: only records they look after, to someone else) |
| `qbo.approve` | Approve documents before they go to QuickBooks, and press Retry | Off | Off | Off |

- Defaults follow the spec ("Operations: no accounting, downloads, team or settings"; limited people "can't download
  data, delete records or change settings"). They live in the database (`crm.permission_defaults`, 32 keys × 4
  levels); only differences are stored (`crm.permission_rules`).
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
| `people.pick` (names of active people, for "looked after by" and "give to" pickers) | Yes | Yes | Yes | Yes |
| `team.view` (the Team page and org chart) | Yes (everyone) | No | Yes (their departments) | No (their own profile is under Account) |
| `assistant.use` | Yes | Yes | Yes | Yes |
| `team.manage`, `security.manage`, `security.log`, `access_rules.manage`, `plan.manage`, `qbo.manage`, `sample_data.manage`, `assistant.settings` | Yes | No | No | No |
| `owner` (transfer ownership, close the business) | Owner only | No | No | No |

### 4.5 One person's access (Team › person › Access)

Part B: "each person gets the access they need". The level sets the starting point; the owner (or anyone with Full
access) can turn any adjustable switch from §4.1 on or off for one person, for example "Sam may download data" while
other sales reps may not.

- Only the §4.1 switches can be adjusted per person. Base keys, scope and Full-access-only keys cannot.
- People with Full access cannot be adjusted (they always have everything).
- The person's page shows each switch with "Same as Sales rep" or "Changed for Sam", and "Back to the level's rule".
- Order: the level's default (`permission_defaults`), then the level rule (`permission_rules`), then the person's
  override (`person_permission_overrides`). The database applies this order in `crm.begin_request`.
- A change needs a fresh code, applies to that person's open pages at once (live event `access`), and is logged
  (`settings.person_access_changed`, old → new).
- §8's `limited_users_present` is unchanged by overrides: a person is limited if their level is not Full access.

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
| Choose who looks after a customer, lead or deal | Yes | On\* | On\* (within Dept) | Off\* (when on: their own records, to someone else, through `crm.reassign_customers` and `crm.reassign_records`; a direct change may only name an active person inside the caller's own scope, critic #10) |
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
| Add or change products | Yes | Off\* | Off\* | Off\* |
| Choose or change the industry (Settings › Your industry) | Yes (with a fresh code; the choice in sign-up needs none) | Off\* (`settings.business`) | Off\* | Off\* |
| Turn extra fields on or off, reorder them, fill in "your own list" choices | Yes | Off\* (`settings.business`) | Off\* | Off\* |
| Fill in extra fields on a customer | All | All | Dept | Own |
| Add photos and PDF files to a customer, lead or deal | All | All | Dept | Own |
| Open photos and PDF files | All | All | Dept | Own |
| Rename a photo or file | All | All | Dept | Own |
| Remove a photo or file (to Recently deleted), restore it | Yes | Off\* (`records.delete`) | Off\* | Off\* |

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
| See the team (org chart) | Everyone, with emails | No (names only in pickers) | Their departments | No (their own profile) |
| Add staff (temporary password), change job title, department, level | Yes | No | No | No |
| Set monthly sales targets | Yes | No | No | No |
| Create, rename, remove departments; choose a manager | Yes | No | No | No |
| Deactivate someone and hand their customers to someone else | Yes | No | No | No |
| Pause or unpause an account | Yes (not the owner) | No | No | No |
| Sign someone out everywhere; reset their two-step sign-in (always with a new temporary password); new temporary password | Yes (not the owner) | No | No | No |
| Adjust one person's access (§4.5) | Yes (not Full-access people) | No | No | No |
| Sign everyone out at once | Yes | No | No | No |
| Require two-step for everyone; inactivity time; unusual-activity settings | Yes | No | No | No |
| See unusual-activity alerts | Yes | No | No | No |
| See, download and check the security log | Yes | No | No | No |
| Access rules (§4) | Yes | No | No | No |
| Business name, logo, colour, sign-in link, country, currency, time zone | Yes | Off\* | Off\* | Off\* |
| Plan and seats (US$25 per person a month) | Yes | No | No | No |
| Add or remove sample data | Yes | No | No | No |
| See how much of the photo and file room is used | Yes | Off\* (`settings.business`) | Off\* | Off\* |
| Raise the photo and file room (quota) | No one in the business: only Conroy, on request | No | No | No |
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

Spec §3: "Ask for a fresh code before downloads or settings changes." Even when a level or a person's switch allows
the action:

- **Every download** (spreadsheets, print/PDF, QuickBooks import layouts, the security log) needs its own new code.
  The code buys one grant for that download route and those filters. The grant lasts 2 minutes, works once, and is
  used up in the same database transaction that writes the `data.downloaded` log row. There is no reuse window.
- **Settings changes** (business, branding, lists and stages, team, security, access rules, one person's access, plan,
  QuickBooks connect, disconnect and settings, assistant settings) and the person's own email, password and two-step
  changes need a code typed in this session in the last 10 minutes. The window starts only when a code is typed for
  it (`crm.grant_step_up('settings')`); a sign-in never opens it.
- **The code is always a code, never the password.** Until the person has two-step sign-in (and in Phases 1–2, before
  it exists), it is a 6-digit code emailed to them: 10 minutes, 5 tries, 3 sends per 15 minutes, this session only.
  With two-step on, it is the authenticator code (or a recovery code).
- **The database enforces it.** Guard triggers on the business, its settings, branding files, access rules, people's
  access and team rows refuse writes unless the sealed request context says "fresh"; `crm.grant_step_up` is the only
  way to make a download grant, and it needs `data.download` (or `security.log` for the security log).
- **The industry** needs `settings.business` and, once chosen, a fresh code to change (the database guard on
  `crm.tenant_industry` refuses a change without one). The first choice, in sign-up straight after the email code,
  needs no second code. Turning extra fields on or off is a settings change (fresh code).
- **Photos and PDF files** need no code to add or open (they are records, not downloads); removing one needs
  `records.delete`, like removing a record. Opening one counts as opening its record for the unusual-activity check.
- **Sample data** (add or remove) needs no code: the spec asks for a one-click "Remove sample data", and it touches
  only sample records and what was attached to them, which the button's bar lists first.

### 5.8 "View as" (phase 3, OWNER-DECISIONS D26)

| Action | Full | Operations | Sales manager | Sales rep |
|---|---|---|---|---|
| See the CRM exactly as one person sees it (their scope, permissions and fields), read-only | Owner only | No | No | No |

- Only the owner, never another Full-access person, and never as the owner. It needs a fresh code, lasts at most 15
  minutes, shows a fixed bar "Viewing as Sam: read only · Stop", and every save, download, code, setting and
  assistant question is refused while it is on (phase 3 adds a read-only mark to the sealed request context, so the database refuses the writes too).
- Every start and stop is in the security log (`security.view_as_started`, `security.view_as_stopped`), and each record
  opened during it counts toward the owner's own unusual-activity check, not the person's.
- It is not a way to act as someone: nothing is done in the person's name, their own sessions are untouched, and their
  Account page shows "The owner viewed the CRM as you on 3 March".

## 6. Fields: what each level sees on a record

| Field group | Full | Operations | Sales manager | Sales rep |
|---|---|---|---|---|
| Name, contact person, phone, WhatsApp, email, address, type, tags, notes, products they buy, who looks after them | Yes | Yes | Yes (Dept) | Yes (Own) |
| Deal values, expected close dates, sale amounts | Yes | Yes | Yes | Yes |
| Retention status, usual time between orders, next order due | Yes | Yes | Yes | Yes |
| The industry's extra fields (only the ones the owner left on) | Yes | Yes | Yes (Dept) | Yes (Own) |
| Photos and PDF files | Yes | Yes | Yes (Dept) | Yes (Own) |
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
3. On Confirm (fresh code), in one transaction: everything moves (`crm.hand_over_all`); their status becomes
   `deactivated`, and a database trigger then ends their sessions, pending sign-ins, devices, codes and grants; one
   security-log row records the counts (`team.person_deactivated`, `record.bulk_reassigned`).
4. Their history stays: activities still show who logged them. They no longer count as a seat (seats = active people;
   paused people do not count either).
5. Reactivating restores access with a new temporary password. Records are not moved back.

## 10. How the server checks (for builders)

- Every route declares `{auth, perm, stepUp, scope}` in the route table. A test fails if a route has no declaration
  (`routes.inventory_complete`).
- The database computes the permissions and the scope in `crm.begin_request` (defaults, then level rules, then the
  person's overrides, plus `owner` for the owner) and returns them; the server freezes them into the request context
  (`server/auth/context.js`). The server never computes or sends permissions to the database. Unknown keys fail
  closed on both sides.
- Scope: `all` for Full and Operations; for Sales manager, the member ids of departments they manage plus themselves
  and unassigned records (or `all` if the owner chose that); for Sales rep, themselves only.
- Vertical checks are in the database too: guard triggers (`crm.require_perm`, `crm.require_fresh`) on tenants,
  settings, access rules, overrides, memberships, users, branding files, the industry, "looked after by" changes and
  deletions (including photos and files), and RESTRICTIVE policies for accounting, private rows (notifications,
  assistant conversations and drafts, imports), list tables, extra fields and the storage counter. A route bug cannot grant what the level does not have (`rls.vertical_*`).
- The API matrix test calls every route as each of the four levels, and as a person from another business, and checks
  the expected status (`api.matrix_every_route_every_level`).
- The row-level-security suite repeats the scope checks directly in SQL (`rls.scope_*`).
