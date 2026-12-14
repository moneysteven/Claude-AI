# Conroy CRM: screens and wording

Design, 12 December 2026. Every screen, phone first (390 px wide) and then desktop (1440 px). Spec part A "Design", §1
and §2. The calls behind each screen are in [API.md](API.md); who sees what is in [PERMISSIONS.md](PERMISSIONS.md).
Revised the same day after the design review: the email code at sign-up (§2.1), sign-out after idle time instead of a
lock screen (§3.7), a code (never the password) for downloads and settings, one-tap sample removal (§2.5), no product
name on the branded sign-in page (§3.1), per-person access (§13.3) and the QuickBooks wording rule (§19). Revised 14
December 2026 for the owner's industries request (SPEC.md part C; [INDUSTRIES.md](INDUSTRIES.md)): the industry picker
and "Where you fit" (§21), the industry step in sign-up (§2), Settings › Your industry and Industry tools (§14), and
the industry's own words in menus (§1.1). Revised again 14 December 2026 for phase 2
([PHASE-2-BRIEF.md](PHASE-2-BRIEF.md), OWNER-DECISIONS D22–D27): extra details on the customer form (§5.4), photos and
PDF files (§5.7), printing a record (§5.8), the Won and Lost words of the industry (§7.3), repeats every N weeks, every
N months and every year (§9), the unsubscribe page (§9.1), the "Test site" ribbon (§0), report groupings by tag,
customer type and town (§12, phase 4) and the owner's read-only "View as" (§13.3, phase 3).

---

## 0. Principles

**For people who aren't comfortable with computers**
- One main action per screen, as a big accent-coloured button with a verb on it: "Save customer", not "Submit".
- Plain words everywhere (glossary in §17). No codes, no ids, no "error 500". Every message says what happened and what
  to do next.
- Labels above boxes, always visible (no text that disappears when you start typing). Examples under the box in grey.
- Icons always come with a word. Nothing important hides behind a long-press or a hover.
- Anything that removes something asks first, says exactly what will go, and can be undone for 30 days
  (Recently deleted), except closing the business.
- After every save, a short message at the bottom: "Customer saved." with **Undo** for 10 seconds where possible.

**Phone first**
- Built at 390 × 844 first. Works from 320 px. No sideways scrolling on any screen (a test checks this).
- Tap targets at least 44 × 44 px with 8 px between them. Text at least 16 px (so phones don't zoom into boxes).
- The main button sits at the bottom, in reach of a thumb. Forms open as full screens on phones and as side panels on
  desktop.
- Phone number boxes open the number keypad, email boxes the email keyboard, amounts the decimal keypad.

**Look**
- The business's logo, name and accent colour; everything else neutral greys (spec). System fonts only (no font
  downloads). Light theme; a dark theme follows the device setting, with the accent adjusted for contrast.
- CSS variables: `--accent`, `--on-accent`, `--accent-tint`, plus fixed neutrals. A branding change only changes these
  variables (ARCHITECTURE.md §4.4), so it shows at once without a reload.
- Status colours are fixed and always paired with a word: green "Active", amber "At risk", red "Lapsed" / "Overdue",
  grey "Done". They never use the accent colour, so a red or green logo can't confuse them.

**Test site**
- On the staging site only, every page (sign-in, sign-up and the branded sign-in page included) has a slim fixed bar
  at the very top: "Test site: not the real CRM. Nothing here is kept." in black on amber, with the content pushed
  down so nothing is covered. It is never in production; the layout checks run with it on.

**Breakpoints**
- Phone: under 600 px. Top bar + bottom bar.
- Tablet: 600–1023 px. Phone layout with two columns where it helps (list beside detail on 900 px and up).
- Desktop: 1024 px and up. Left side menu (240 px), content up to 1200 px wide, list and detail side by side.

---

## 1. Navigation

### 1.1 Phone

- **Top bar:** the business's logo (32 px) and name on the left (tap = Home). On the right: search (magnifier),
  notifications (bell with a number), and the person's initials (tap = My account).
- **Bottom bar** (5 items, icon + word): **Home** · **Customers** · **Deals** · **Follow-ups** · **More**.
  From phase 2, **Customers** and **Deals** use the business's own words from its industry (§21), for example
  **Clients** and **Bookings**, and so does every heading, button and message that names them, on every screen.
- **"+" button** (round, accent colour, above the bottom bar on the right): opens "Add…": Customer, Lead, Deal,
  Follow-up, Log a call or visit, Sale, and (Phase 6) "Photo of paperwork".
- **More** opens a list: Leads, Sales, Products, Reports, Team, Help & assistant, Settings, Recently deleted, Sign out.
  Items the person can't use are left out (not greyed).

### 1.2 Desktop

- **Left side menu:** logo (64 px) and business name at the top. Then Home, Customers, Leads, Deals, Follow-ups, Sales,
  Products, Reports, Team, Help & assistant. Settings and the person's name at the bottom. The active item has an
  accent bar and tint.
- **Top of the content area:** a search box ("Search customers, leads and deals by name, phone or email"), "+ Add"
  menu, notifications, and the person's menu.
- Keyboard: `/` focuses search, `n` opens Add. Every action also works with a mouse or touch alone.

### 1.3 Tab title and icon

`<page> · <business name>`, for example "Follow-ups · Ocean Grill". The icon is the business's logo. Both change in
place when the owner changes the branding.

---

## 2. Sign-up (spec §1)

A neutral page: no business branding yet. The product name ("Conroy CRM", from `APP_NAME`) appears only in small text
(part B: on this page and in email footers, nowhere else). Four short steps with a step counter ("Step 2 of 4"); step
1 ends with the email code. Each step saves before the next, so a closed tab resumes where it stopped (signing in again
asks for a new email code if the email is not confirmed yet). From phase 2 a fifth step, "What kind of business is
it?" (§21), comes after step 1 and its email code and before "Add your logo"; it can be skipped with **Something
else**. The counter then reads "Step 2 of 5", and the steps below count one higher on screen.

### 2.1 Step 1: "Tell us about your business"

| Box | Notes |
|---|---|
| Business name | "As your customers know it." Up to 80 characters. |
| Your name | "You'll be the owner of this account." |
| Email | Used to sign in. |
| Password | At least 15 characters. A **Show** button. A live line under the box: "15 characters or more. A short sentence is easy to remember: *blue boats at Port Royal*." Refused passwords say why: "This password has appeared in a data leak elsewhere. Please choose another." |
| Country | A searchable list. Choosing it fills in the next two. |
| Currency | Filled from the country (Jamaica → Jamaican dollar, J$). Can be changed. "Money in your CRM will show in this currency." |
| Time zone | Filled from the device, else from the country. Shown in plain words: "Jamaica (Kingston) — now 9:14 am". |
| ☐ I agree to the Terms and Privacy policy | Links open in a new tab. |

Button: **Create my account**.

**Step 1b, same page: "Check your email".** "We sent a 6-digit code to a•••@ocean.test. Type it here to carry on." One
box with the numeric keypad; it accepts a pasted code and the phone's one-time-code suggestion. **Send a new code**
(after 30 seconds; "We sent a new code. Only the newest one works."). Wrong code: "That code didn't work. Check the
newest email, or send a new code." After 5 wrong tries: "Please send a new code." Link: **Wrong email? Start again**.
The page looks exactly the same if the email already has an account (that address gets an email instead, and no code
will work), so nobody can use sign-up to find out who has an account.

### 2.2 Step 2: "Add your logo"

- A large drop area: "Choose a picture of your logo — PNG, JPG or SVG, up to 2 MB". On phones: **Choose from photos**
  and **Take a photo**.
- After choosing: the logo is fitted automatically (kept in proportion, centred, transparent edges). Below it, three
  live previews: **the menu header**, **the sign-in page**, **the browser tab**.
- Too big: "This file is 3.4 MB. Please choose one under 2 MB." Wrong type: "Please choose a PNG, JPG or SVG picture."
  (The 2 MB limit is checked on the file the owner chose, before the browser turns it into a PNG, so a 2 MB JPG is
  never refused after conversion.)
- The code typed at step 1b covers the logo and colour for 10 minutes. If the owner takes longer (a closed tab, a
  phone call), **Save logo** first shows the code panel (§3.7) with the code already sent.
- Link: **Skip: make a logo from my initials**. This shows the initials ("OG") in a rounded square with 12 colour
  swatches and **More colours…**. Letters switch between white and near-black automatically so they stay readable.
- Button: **Save logo**. Secondary: **Back**.

### 2.3 Step 3: "Your colour"

- "We picked this colour from your logo for buttons and highlights." A sample button and a sample highlighted menu item
  in that colour.
- Swatches: the picked colour first, then two or three other colours found in the logo, then 12 neutral-friendly
  standards, then **More colours…**.
- If a chosen colour is too light for white text: "We darkened it a little so text stays easy to read." (shows before
  and after).
- Button: **Use this colour**. "You can change your name, logo and colour any time in Settings."

### 2.4 Step 4: "You're all set"

- The CRM's header now shows their logo and name (the change is visible right here).
- Two big choices:
  - **Try with sample data** — "We'll add example customers, deals and follow-ups so you can look around. Remove them
    with one tap when you're ready."
  - **Start with an empty CRM**
- Below: "Your sign-in page: `crm.example.com/s/ocean-grill-7k2m9q4xwd` — **Copy link**." "Share this with your
  staff. It shows your logo."

### 2.5 Sample data

- While sample data is in the CRM, a slim bar sits under the top bar on every screen: "You're looking at sample data.
  **Remove sample data**".
- Sample records carry a small grey "Sample" label.
- The bar itself says what the button removes, so one tap is enough (spec: "a one-click Remove sample data"): "Removes
  25 sample customers, 15 leads, 12 deals and their history. Your own records stay." If the person added things to
  sample records, the bar adds: "Also removes 2 notes you added to sample customers." Tapping **Remove sample data**
  removes them at once: no confirm box and no code (it only removes records marked as samples and what was attached to
  them, and it is written to the security log). The bar then reads "Sample data removed. **Undo**" for 10 seconds;
  Undo puts everything back as it was, because the removal is only sent when the 10 seconds end (or straight away if
  the person leaves the page) (critic #15).
- In Settings › Sample data the owner can add it again while it's absent.
- From phase 2, sample data follows the business's industry (§21; INDUSTRIES.md §6.2): the industry's sample business,
  its words and stages, its extra details filled in, and its suggested follow-ups. With **Something else**, the general
  sample data.

---

## 3. Signing in

### 3.1 Branded sign-in page (`/s/<link>`)

- The business's logo (large), name and accent-coloured button. Boxes: Email, Password (with **Show**).
- Links: **Forgot your password?**
- Footer, small: "Secured sign-in". The product name is not shown here: this page belongs to the business (part B
  allows the product name only on the sign-up page and in email footers).

### 3.2 Neutral sign-in page (`/sign-in`)

- Same form without a logo. Under it: **Your accounts on this device** — the logos and names of businesses signed into
  from this device before (kept on the device only, never sent to the server as a list). Tap one to go to its branded
  page. This is how one person with two accounts (two emails) switches.
- Link: **Open another account** → sign-up ("Use a different email for each account").
- The neutral pages (`/sign-in`, `/reset` and `/email-change`) show no business and no product name: a plain "Sign
  in" heading and the small footer "Secured sign-in" (critic #14; part B allows the product name only on the sign-up
  page and in email footers). Tab title: "Sign in".

### 3.3 Two-step code

- "Open your authenticator app (Google or Microsoft Authenticator) and type the 6-digit code for *Ocean Grill*."
- One box with the numeric keypad; it accepts a pasted code and fills from the phone's one-time-code suggestion.
- There is no "trust this device" box: the code is asked at every sign-in. The CRM quietly remembers devices the
  person has used, only to warn them ("New sign-in to your Ocean Grill account from Chrome on Windows") when a new one
  appears.
- Link: **Use a recovery code instead**.
- Wrong code: "That code didn't work. Codes change every 30 seconds — try the newest one." After 5 tries: "Too many
  tries. Please sign in again in 15 minutes." After 100 wrong codes in a row the authenticator is locked for safety
  (critic #3): "Codes from your authenticator app are locked after many wrong tries. Use one of your recovery codes, or
  ask Ocean Grill's owner to reset your two-step sign-in." Everyone except the owner (and the last person with Full
  access) is also paused. For the owner: "Use one of your recovery codes. If you don't have them, contact support." The
  password alone never signs anyone in, and two-step sign-in is never switched off by wrong codes. The person and the
  owner get an email, and Full access sees an alert.

### 3.4 First sign-in (new staff)

1. "Welcome to Ocean Grill's CRM, Sam. Please choose your own password." (Temporary password can't be reused.)
2. If the owner requires two-step sign-in, enrolment follows at once (§3.5). The person can't use the CRM until both
   are done.

### 3.5 Turning on two-step sign-in

0. When this comes straight after a sign-in (first sign-in, or the owner now requires it): "We sent a 6-digit code to
   s•••@ocean.test. Type it to continue." This proves the person also has their email, so a stolen password alone can't
   set up someone else's phone. When already signed in: the usual code panel (§3.7).
1. "Install Google Authenticator or Microsoft Authenticator on your phone." (Links to both app stores.)
2. A QR code (drawn on the page, never fetched from anywhere) and, under it, **Can't scan? Type this key instead** with
   the key in groups of four.
3. "Type the 6-digit code your app shows." → **Turn on**.
4. **Your 10 recovery codes.** "Each code works once if you lose your phone. Keep them somewhere safe, like a drawer —
   not in your email." Buttons: **Copy**, **Download**, **Print**. ☐ "I've saved my codes" before **Done**.

### 3.6 Forgot password

- "Type your email and we'll send a link." Always answers: "If that email has an account, we've sent a link. It works
  for 30 minutes."
- The link opens "Choose a new password". After saving: "Password changed. You've been signed out on your other
  devices."

### 3.7 Staying signed in safely

- **Idle warning**, 1 minute before the owner's time limit: "You'll be signed out in 60 seconds to keep your data
  safe." **Stay signed in**.
- **Signed out after the limit** (spec: "sign people out after a period of inactivity"): the page content is removed
  and the session ends on the server. "You were signed out after 30 minutes without activity, to keep Ocean Grill's
  data safe. Please sign in again." Text typed into a form that wasn't saved is not kept on the device (nothing about
  records stays in the browser), which is why the warning comes first. After 12 hours a new sign-in is needed anyway.
- **Fresh code** (before downloads and settings changes): a small panel: "To keep your business safe, we sent a
  6-digit code to a•••@ocean.test. Type it here." People with two-step sign-in on see "Type the 6-digit code from your
  authenticator app." It then finishes the action. Every download asks for a new code. Settings changes ask once, then
  not again for 10 minutes. Signing in never counts, and a password is never accepted here.
- **Paused:** "Your account has been paused. Please contact Ocean Grill's owner." (No details.)
- **Signed out by the owner:** "You've been signed out. Please sign in again." Open pages switch to this within
  seconds (the live connection is closed by the server).

---

## 4. Home (dashboard)

Phone: one column of cards in this order. Desktop: a 3-column grid (follow-ups wide on the left).

1. **Greeting:** "Good morning, Sam" and today's date in the business's time zone.
2. **Today's follow-ups:** Overdue (red count) and Due today. Each row: title, customer, a **Done** tick, and Call /
   WhatsApp buttons when there's a number. "See all".
3. **Sales this month:** a bar against target ("J$1,240,000 of J$2,000,000 — 62%"). Full access and managers can switch
   to each person.
4. **Pipeline by stage:** a horizontal bar per stage with count and value. Tap a stage → the board on that stage.
5. **Due to reorder:** up to 5 regular customers past their usual time ("Ocean Grill — usually every 14 days, last
   order 23 days ago"). Call / WhatsApp buttons.
6. **New leads:** this week's, with source.
7. **Recent activity:** the last 10 things logged, with who and when ("Sam called Ocean Grill · 10:42").

From phase 2: a business with no customers yet sees **Try with sample data** at the top (§2.5), and a business made
in phase 1, before industries existed, sees once "Tell us what kind of business it is, and we'll use its words and
stages. **Choose your industry** · Not now", which opens Settings › Your industry (§21.5).

If limited users exist (PERMISSIONS.md §8), a switch at the top: **Me · My department · Everyone** (only the choices
that person has). Empty states teach: "No follow-ups today. Add one from any customer with **+ Follow-up**."

---

## 5. Customers

### 5.1 List

- Phone: a search box at the top ("Name, phone or email"), then filter chips: **Type**, **Tag**, **Looked after by**,
  **Status** (Active / At risk / Lapsed). Rows: business name, contact person, a status label, and on the right a
  **Call** and a **WhatsApp** button.
- Desktop: a table (Name, Contact, Phone, Type, Tags, Looked after by, Status, Last order) with the detail opening on
  the right.
- Top-right menu "⋯": **Bring in from a spreadsheet** (import), **Download** (CSV), shown only with permission.

### 5.2 Customer page

- **Header:** name, type, tags, "Looked after by Sam", status label ("At risk — usually orders every 14 days").
- **Big buttons (phone):** **Call** · **WhatsApp** · **Log** · **Follow-up**. On desktop, the same in a row.
- **Sections** (tabs on desktop, stacked on phones): Details (contact people, phone, WhatsApp, email, address, notes,
  products they buy, then the industry's **Extra details** that are switched on, empty ones shown as "Add") · Photos
  and files (§5.7) · History (everything logged, newest first) · Deals · Sales · Follow-ups · Accounting (only with
  "See accounting": what they owe, invoices, payments).
- **⋯ menu:** Edit, Print (§5.8), Hand to someone else, Delete (with permission).

### 5.3 One-tap Call and WhatsApp (spec §2)

- **Call** opens `tel:+18765551234` (phones dial at once; desktops offer their calling app).
- **WhatsApp** opens `https://wa.me/18765551234` (digits only, with the country code; a local number gets the business
  country's code). If the customer's WhatsApp number is "same as phone", the phone number is used.
- When the person comes back to the CRM (the page becomes visible again within 2 hours), a sheet asks: "How did the
  call with Ocean Grill go?" Quick choices: **Spoke to them** · **No answer** · **Left a message** · **Not now**, an
  optional note, and "Add a follow-up?". One tap logs it. "Not now" logs nothing.
- Buttons are hidden when there's no number. On desktop, Call shows the number to copy as well.

### 5.4 Add or edit a customer

- Boxes in this order: Business name · Contact person (name, job title) · Phone · WhatsApp (☐ "Same as phone") · Email ·
  Address (one "Address" box that expands into lines, town, parish/state, postcode) · Customer type (list) · Products
  they buy (pick from products) · Tags (pick or type to add) · Notes · Looked after by (sales reps see only
  themselves).
- Then, from phase 2, **Extra details** (the industry's fields the owner left on, in the owner's order): a date box
  for dates (birthdays and renewals offer "Add a yearly follow-up?" once saved), a list for choices, Yes / No buttons,
  an amount box in the business's currency, a number box, a phone box. Each has its label and the industry's hint in
  grey under it. None is required.
- While typing a name, phone or email: "Ocean Grill is already in your CRM. **Open it**" — or, for a record the person
  can't see: "This customer may already be looked after by someone in your business. Ask your manager."
- Button: **Save customer**.

### 5.5 Bring in from a spreadsheet (import)

1. "Choose a CSV file (up to 10,000 rows). Most spreadsheet apps can save as CSV." Link: **Download a sample file**.
2. "Match your columns": each column of the file with its first values and a list of CRM fields, including the
   extra details that are on, and **Leave out** (best guess filled in, from the column's name, common names such as
   "Mobile" or "Company", and the business's own words).
3. "If a customer is already in your CRM": **Skip it** · **Update it** · **Add it anyway**.
4. Preview: "312 new customers, 14 already in your CRM, 3 rows have problems (see why)." **Bring them in**.
5. Progress, then "Done: 312 added, 14 skipped. 3 rows weren't brought in." with the reasons per row number.

### 5.6 Download

"Download customers (the 1,204 you can see) as a spreadsheet file (CSV)." A new code each time, then the file. Also **Print or
save as PDF** for a list.

---

### 5.7 Photos and files

On customers, leads and deals (OWNER-DECISIONS D24).

- A grid of small pictures and a list of PDF files (name, size, date, who added it). Buttons: **Add a photo** (on
  phones: **Take a photo** and **Choose from photos**) and **Add a PDF**.
- Photos are made smaller on the device before they are sent (at most 2048 px), and the place and camera details in
  them are removed. A PDF can be up to 6 MB.
- Under the buttons, always: "Do not add medical records, ID cards or bank papers here." For an industry with a "Good
  to know" note, that note too.
- Tapping a photo opens it full screen with **Rename**, **Remove** (with permission) and **Close**. Tapping a PDF
  downloads it so the phone or computer opens it in its own viewer; PDFs never open inside the CRM.
- Refusals in plain words: "This PDF can't be added because it contains parts that run by themselves (such as
  scripts). Save it again as a plain PDF and try again." · "This PDF is locked with a password. Save it without the
  password and try again." · "This file is 8.2 MB. Please choose one under 6 MB." · "Your business has used its 2 GB
  for photos and files. Remove some you no longer need, or ask us for more room." · "This record already has 50
  photos and files."
- Removing one sends it to Recently deleted for 30 days.

### 5.8 Print

- **Print** in the ⋯ menu of a customer, lead or deal opens the device's print dialog with a printed page: the
  business's logo and name at the top with an accent-coloured line, the record's details and extra details, open
  follow-ups, the last 50 history entries, and up to 12 photos, two to a row, with the names of its PDF files. No
  menus, buttons or "Test site" bar on paper.
- Printing a list or a report is a download: **Print or save as PDF** in the list's ⋯ menu asks for a code each time
  (§5.6).

## 6. Leads

- **List:** status tabs **New · Contacted · Qualified · Lost** (and "Converted" under ⋯). Rows: name, company, source,
  estimated value, looked after by.
- **Add a lead:** Name · Company · Phone · WhatsApp · Email · Where they came from (list: Walk-in, Referral, Facebook,
  Instagram, Website, Phone call, Event, Other) · Estimated value · Notes.
- **Lead page:** Call / WhatsApp / Log / Follow-up buttons; status buttons; history.
- **Turn into a customer** (one step): one screen showing the customer details (filled from the lead, editable) and a
  new deal (title, value from the estimate, stage, expected close date). If a matching customer exists: "Add the deal
  to Ocean Grill instead?" Button: **Create customer and deal**. The lead's history moves with it.
- **Lost:** asks for a reason (chips plus "Other").

---

## 7. Deals (pipeline board)

### 7.1 Desktop

- Columns = the owner's stages (default: New · Talking · Quote sent · Negotiating), each with a count and total value.
- Cards: deal title, customer, value, expected close date (red when past), owner's initials.
- **Drag and drop** between and within columns. Keyboard alternative: focus a card, press Space, move with arrow keys,
  Space to drop. Screen readers hear "Moved to Quote sent, position 2 of 5".
- At the right: **Won** and **Lost** drop areas.

### 7.2 Phone

- Stage tabs across the top (swipe sideways between them), cards in one column.
- Dragging on a small screen is error-prone, so each card has a **Move** button that opens a sheet with the stages and
  **Won** / **Lost**. Long-press drag also works.

### 7.3 Won or lost

- The two buttons and drop areas use the industry's own words, for example **Collected** and **Cancelled** for a
  bakery (§21.2: the last two of the industry's stages), with **Won** and **Lost** for "Something else". The deal still
  counts as won or lost in reports.
- **Won:** "Why did you win it?" chips (Best price, Good relationship, Quality, Fast delivery, Other) and a note. If the
  business uses QuickBooks and the owner chose "Ask each time": "Also create in QuickBooks: an estimate · an invoice ·
  nothing". Then a short message: "Deal won. Well done!"
- **Lost:** "Why was it lost?" chips (Price too high, Went with a competitor, No budget, No reply, Other) — a reason is
  required.
- Won and lost deals leave the board; **Show won and lost** lists them, with **Reopen**.

### 7.4 Deal page

Title, customer, value, expected close date, stage (as a step bar), products (optional lines), history, follow-ups.

---

## 8. Logging a conversation

The **Log** sheet (from any customer, lead or deal, or from "+"):

- "What happened?" big choices: **Call** · **WhatsApp** · **Email** · **Visit** · **Meeting** · **Note**.
- "When?" (now by default) · "How long?" (calls, visits, meetings) · "What was said?" · Outcome chips.
- ☐ "Add a follow-up" → title, date (Today, Tomorrow, Next week, or pick), priority.
- **Save**. The history shows an icon, who, when (business time zone) and the text.

---

## 9. Follow-ups

- Tabs: **Overdue** (red count) · **Today** · **Upcoming** · **Done**.
- Rows: a round tick button to mark done, title, linked customer/lead/deal, due date, priority label (High in red text,
  Normal, Low), a repeat icon with its words ("Every 2 weeks", "Every 3 months", "Every year on 14 March").
- Marking a repeating follow-up done: "Done. The next one is on Thursday 19 December." The next date is counted from
  the date it was due, so a birthday stays on the birthday; if that date has already passed, the next one after today
  is used.
- **Add a follow-up:** What (with **Suggested for your business**: the industry's suggested follow-ups as chips; a tap
  fills the box, nothing is added by itself) · When (date, optional time) · Priority (High / Normal / Low) · Repeat:
  **Does not repeat** · **Every week** · **Every 2 weeks** · **Every month** · **Every 3 months** · **Every year** ·
  **Other…** (opens "Every [ 1 ] [weeks / months]", weeks 1 to 52, months 1 to 24). Monthly repeats keep the day of the
  month ("on the 31st, or the last day of shorter months"); yearly repeats keep the date ("29 February: on 28 February
  in other years"). · For whom (themselves by default; others if allowed) · Linked to.
- **Daily reminder email** (each morning at the business's chosen hour, only when something is due): the business's
  logo and colour, "Good morning Sam — 3 overdue, 5 due today", the list with links, and "Turn off these emails" at the
  bottom.

### 9.1 Turning off the reminder email

"Turn off these emails" opens a page (no sign-in needed) with the business's logo and name: "Stop the daily reminder
email for Sam?" and one button, **Stop these emails**. Opening the page changes nothing (so mail scanners that open
links never unsubscribe anyone). After the tap: "Done. You won't get the daily reminder any more. You can turn it back
on in My account." Mail apps that offer their own "Unsubscribe" button do the same in one step.

---

## 10. Sales

- **List:** number (S-000123), customer, date, total, and with "See accounting" a QuickBooks label ("In QuickBooks",
  "Waiting for approval", "Didn't go through").
- **Record a sale:** Customer · Date · Lines (Product · Quantity · Price, filled from the product and editable; **+ Add
  a line**) · Notes · Total (worked out live in the business's currency). Button: **Save sale**.
- On phones each line is a small card; on desktop a table.
- A sale already in QuickBooks can't be changed here: "This sale is in QuickBooks. Make changes there."

---

## 11. Products

List with name, code, unit and price; search. **Add a product:** Name · Code (optional) · Unit (each, case, kg, hour…)
· Price · Description. Inactive products are hidden from pickers but kept on old sales.

---

## 12. Reports and retention (Phase 4)

- **Sales performance:** period buttons (**This week · This month · This quarter · This year · Choose dates**), then
  cards: Won (value and count) against target, Win rate, Average deal size, Days to close, Invoiced sales (with
  permission), Conversations. Charts: a bar chart per period, a bar per person (won against target line), and "Where
  leads come from" as horizontal bars (leads, converted, won value). Every chart has a table view and plain-language
  summary ("Sales in December are 12% above November").
- **By person:** a table (desktop) or one card per person (phone).
- **Group by** (OWNER-DECISIONS D27): sales performance, "Where leads come from" and retention can also be shown by
  **Tag**, **Customer type** or **Town** (the town in the customer's address, matched without capitals or extra
  spaces), each as a table and bars, with "No tag", "No type" or "No town" as its own row. A customer with two tags
  counts under each, and the table says so: "A customer with more than one tag is counted under each."
- **Customer retention:** the retention rate as a big number with a trend line; counts of Active / At risk / Lapsed /
  No orders yet (tap to list); the **Due to reorder** list.
- How each status is worked out, shown under an "i" link in plain words: "A customer is **At risk** when it's been more
  than 1½ times as long as they usually wait between orders, and **Lapsed** after 3 times. New customers use 30 days
  until they have 3 orders."
- On a customer, "Usual time between orders: 14 days (worked out) — **Change**" lets a person set it by hand.
- **Download** (CSV) and **Print or save as PDF** (print layout with logo, name, accent colour, dates).
- Charts are drawn as plain SVG by the app's own code (no chart library), with patterns as well as colour.

---

## 13. Team (Phase 3)

### 13.1 Org chart

- Top: the business name and logo. Under it: the owner. Under that: each department as a box with its manager first
  and line staff under them; then "Not in a department".
- Phone: departments as expandable sections. Desktop: a tree with lines.
- Each person: initials circle, name, job title, access level label (hidden when everyone has Full access), and
  "Paused" when paused.

### 13.2 Add a person

Name · Email · Job title · Access level (four choices, each with one plain line: "**Sales rep** — sees only the
customers they look after") · Department · Monthly sales target. Button: **Add person**. Then a screen that shows the
temporary password once, large, in groups: "Give Sam this temporary password in person or by phone. It works for 3
days. Sam will choose their own at first sign-in." **Copy** · **Done**. The password is never emailed.
If the address can't be added, for any reason, the answer is the same: "This email can't be used here. Ask Sam for
another address." After 5 of these in a day the form waits until tomorrow (critic #20). A person's email status shows
only "Email delivered" or "Email not delivered" (never why, and nothing learned from other businesses).

### 13.3 Person page

Details, target, last sign-in, two-step status (Full access only). Buttons (with plain explanations): **Change details
or access** · **Access for Sam** · **Pause account** · **Sign out everywhere** · **Reset two-step sign-in** · **New
temporary password** · **Deactivate**. The owner's own page has none of the actions others may not take on the owner.

- **Access for Sam** (hidden when everyone has Full access, and for Full-access people): the switches from
  PERMISSIONS.md §4.1, each showing "Same as Sales rep" or "Changed for Sam", with **Back to the level's rule**.
- **Reset two-step sign-in:** "Sam will get a new temporary password and must set up two-step sign-in again. Their
  current password and authenticator stop working, and they are signed out everywhere." Then the same one-time
  temporary password screen as §13.2. Sam gets an email saying this happened (without the password).
- **New temporary password:** the same screen; Sam gets an email saying their password was reset by someone else.
- **View as Sam** (owner only; OWNER-DECISIONS D26): "See the CRM exactly as Sam sees it, for up to 15 minutes. You
  can't change anything while you do, and it is written to the security log." After a code, every screen shows a fixed
  bar "Viewing as Sam: read only · **Stop**" in place of the menu header; buttons that save, download or change
  settings are hidden, and any that slip through get "You're viewing as Sam, so nothing can be changed." Sam's Account
  page lists "The owner viewed the CRM as you on 3 March, 10:42."

### 13.4 Deactivate and hand over

"Sam looks after 42 customers, 6 leads, 9 open deals and 14 open follow-ups. Who should look after them now?" (suggests
the department manager). **Deactivate and hand over** (fresh code). "Sam can no longer sign in. Their history stays."

### 13.5 Departments

Settings › Departments: suggested chips (Sales, Accounting, Customer service, Operations, Marketing, Human resources) and
**+ Your own**. Each: name, manager (picker), people.

---

## 14. Settings

A list of sections; each opens its own page. Only sections the person can use are shown.

| Section | Contents |
|---|---|
| **Business and branding** | Name, logo (change / make from initials / remove), colour (swatches, picker, contrast note), live previews, sign-in link (Copy, **Make a new link** with "The old link will stop working"). Country, currency (locked with an explanation once amounts exist), time zone. |
| **Deal stages** | The stages in order. Rename (tap the name), drag to reorder (or Up/Down buttons), **+ Add a stage**, Remove ("Move its 4 deals to: …"). |
| **Your industry** (Phase 2) | §21.5: the current industry, **Change industry**, **See where you fit**, and the industry's extra details, each with an on/off switch. |
| **Industry tools** (Phase 7) | Each tool on or off, with one plain line about what it does and "Used by your industry" where it applies. Turning one off: "Hidden. What you've recorded stays, and comes back if you turn it on." Only tools that are built are listed. |
| **Lists** | Customer types, lead sources, won reasons, lost reasons, tags. |
| **Reminders** | Daily reminder email on/off for the business, time of day. |
| **Photos and files** (Phase 2) | "1.2 GB of 2 GB used" with a bar, and "Need more room? Tell us." Recently deleted photos and files still count until they are removed for good after 30 days. |
| **Departments** | §13.5. |
| **Access rules** | Hidden when everyone has Full access. A table of the switches in PERMISSIONS.md §4.1 per level, in plain words, with "Back to the usual settings". "Sales managers see: their departments' records / all records". |
| **Security** | Require two-step sign-in for everyone (shows "3 people haven't set it up yet"); sign people out after 5 / 15 / 30 / 60 minutes; unusual activity: "Tell me when someone opens more than [60] customer records in an hour" and "Pause their account automatically" (off by default); **Sign everyone out now**. |
| **Security log** | §14.1. |
| **Plan** | "Enterprise — US$25 per person a month. 7 people → US$175 a month." List of who counts: active people only ("Paused and deactivated people don't count"). |
| **QuickBooks** | §15. |
| **Assistant** | On/off for the business; daily questions and photos per person (defaults 15 and 5); per-person changes; usage this month. |
| **Sample data** | Add or remove. |
| **Close this business account** | Owner only. Typed business name, fresh code, and a "Download everything first" button. |

Changes ask for a code (once, then not again for 10 minutes) and show "Saved. Everyone in Ocean Grill sees this now."
where that applies. Sample data is the one exception: one tap (§2.5).

### 14.1 Security log

- Filters: dates, person, kind of event (Sign-ins, Failed sign-ins, Records opened, Downloads, Deletions, Settings
  changes, Team changes), result.
- Rows in plain words: "Sam Brown opened customer *Ocean Grill* · 10:42 · iPhone, Kingston". "Someone tried to sign in
  as ann@ocean.test with a wrong password · 03:12 · Unknown device".
- **Check the log has not been changed** → "The log is complete and matches the copy kept outside the CRM (last copied
  3 minutes ago)." (or a clear warning: "Part of the log doesn't match. Contact support with this code: …").
- **Download** (a new code each time). There is no edit or delete anywhere.

### 14.2 Alerts

A red banner for Full access when an alert is open: "Sam Brown opened 214 customer records in the last hour. That's
much more than usual. **Review**". The review page offers **Pause Sam's account**, **Sign Sam out everywhere** and
**It's fine** (dismiss, with a note).

---

## 15. QuickBooks (Phase 5)

- **Not connected:** "Connect your QuickBooks Online company so customers and sales go there automatically." Button
  **Connect to QuickBooks** (Intuit's own button style, as Intuit requires). Also: "Don't use QuickBooks Online? You
  can still bring in spreadsheets, and download spreadsheets ready to bring into QuickBooks Online."
- **After connecting:** "Connected to *Ocean Grill Ltd*." Warnings in plain words (for example "Your QuickBooks company
  uses US dollars but your CRM uses Jamaican dollars. Sales won't be sent until these match.").
- **Match customers** (first time): pairs "Ocean Grill (CRM) ↔ Ocean Grill Ltd (QuickBooks) — same email" with ticks;
  unmatched lists. **Link these**.
- **Choices:** "When a deal is won, create: an estimate · an invoice · ask each time · nothing". "Check documents
  before they go to QuickBooks" on/off. Default product/service, income account, tax handling.
- **Waiting for approval** and **Didn't go through** lists: each row says what and why in plain words ("The customer
  name is already used by a supplier in QuickBooks. Change the name in the CRM, then press Retry."). Buttons:
  **Approve**, **Cancel**, **Retry**.
- **Status line:** "Last updated from QuickBooks 4 minutes ago. **Update now**". If the connection lapses: "QuickBooks
  needs you to sign in again. **Reconnect**".
- The CRM never offers "Email invoice to customer". A note says so: "Invoices are never emailed to customers from here.
  Send them from QuickBooks when you're ready."

---

## 16. Help & assistant (Phase 6; the written guide from Phase 1)

- **Top:** a box "Ask a question in your own words" with examples as chips: "How do I add a customer?", "Who's due to
  reorder?", "What were sales this month?". A camera button: **Photo of paperwork**.
- **Answers** appear as chat bubbles. When the answer lists records, they're shown as tappable rows that come straight
  from the CRM (not retyped by the assistant). Status lines while it works: "Looking at your customers…".
- **Photo of paperwork:** take or choose a photo, then "What should I do with it?" (chips: "Record this order", "Add as
  a lead", "Add as a customer", "Add a follow-up"). The result is a **card** with every field editable, warnings in amber
  ("The total on the paper (J$12,400) doesn't match the lines (J$12,000)"), the matched customer ("Ocean Grill — is this
  right?"). Buttons: **Confirm** (saves) and **Cancel** (saves nothing). Nothing is saved before Confirm.
- **Limits:** "You have 12 questions and 4 photos left today." When off or used up: "The assistant isn't available right
  now. The guide below still answers most questions."
- **The written guide:** below the box, a contents list by topic (Getting started, Customers, Leads, Deals, Follow-ups,
  Sales, Reports, Team, Security, QuickBooks, Assistant, Your account), each page with numbered steps and screenshots
  from the real app (made by the Playwright tests). Its own search works without the assistant.
- Every screen has a small "?" link to its guide page.
- The guide and the assistant say "the CRM", never the product name (critic #14; part B keeps the product name to the
  sign-up page and email footers).

---

## 17. My account, notifications, search, Recently deleted

- **My account:** name, phone, email (change needs a code and a confirmation link sent to the new address), password,
  two-step sign-in (on, off if allowed, new recovery codes), your devices (where you have signed in; a new one is
  flagged by email), signed-in devices (**Sign out** each, or **Sign out all other devices**), daily reminder on/off.
- **Notifications:** a list (follow-ups given to you, imports finished, QuickBooks problems, alerts for Full access),
  with **Mark all as read**.
- **Search:** results grouped as Customers, Leads, Deals with name, phone and the person who looks after them. Matches
  on any part of a name, and on phone numbers typed with or without spaces and dashes.
- **Recently deleted:** what was deleted in the last 30 days (records, and photos and files), by whom, with
  **Restore**.

---

## 18. States every screen handles

| State | What the person sees |
|---|---|
| Loading | Grey placeholder rows (no spinners longer than 300 ms without a word: "Loading customers…"). |
| Empty | A one-line explanation and the main action ("No leads yet. **Add a lead**"). |
| Saved | "Saved." at the bottom, with Undo where possible. |
| Problem with a box | The box outlined in red, the reason under it, the page scrolled to it. |
| Changed by someone else | "Someone else just changed this. Here is the latest version." Their text is kept to re-apply. |
| Not allowed | "Your access level doesn't include this. Ask your business's owner." (hidden when everyone has Full access, because it can't happen). |
| Not found | "We couldn't find that. It may have been deleted." |
| No connection | "You're offline. We'll try again when you're back." Forms keep their text. |
| Something went wrong | "Something went wrong on our side. Please try again. If it keeps happening, tell your owner this code: 7F3K-92QD." |

---

## 19. Plain words (glossary used in the app and guide)

| Instead of | We say |
|---|---|
| Account owner / tenant | Your business |
| User, seat | Person (on the Plan page: "people") |
| Role, permission | Access level, "what they can do" |
| Owner (of a record), assignee | Looked after by / For |
| Task, reminder | Follow-up |
| Opportunity | Deal |
| Pipeline stage | Stage |
| Activity, interaction | Call, WhatsApp, email, visit, meeting, note ("history") |
| Export / import | Download / bring in from a spreadsheet |
| MFA, 2FA, TOTP | Two-step sign-in, 6-digit code |
| Session expired | You've been signed out to keep your data safe |
| Re-authenticate, step-up | Please type your code |
| Audit log | Security log |
| Soft delete / trash | Recently deleted |
| Churned / at risk | Lapsed / At risk |
| Sync, queue, failed job | Sent to QuickBooks Online, waiting, didn't go through |
| OAuth | Sign in with Intuit |
| Error 4xx/5xx | A plain sentence and what to do |
| Vertical, industry template, industry pack | Your industry, "What kind of business is it?" |
| Custom fields | Extra details |
| Module, add-on | Industry tool |

The word "free" is never used, in any language (a wording test scans every screen string, email template, the guide
and the translations). "QuickBooks" appears only where it names Intuit's real QuickBooks Online: the connection screens
and messages, and the downloads made to be brought into QuickBooks Online, which spec §5 asks for ("Spreadsheet to
bring into QuickBooks Online"; the owner's OK for this wording is asked in OWNER-DECISIONS D16). It is never used for the CRM's own sales or documents, or as a general word for
accounting. A wording test checks that every "QuickBooks" in screen strings, emails and the guide is followed by
"Online" or sits in the QuickBooks screens.

---

## 20. Front-end build notes (for builders)

- Vanilla ES modules, no build step, loaded from `/v/<build>/` with a nonce CSP and Trusted Types. Pages are built with
  DOM calls and `textContent` only (no `innerHTML`), so record text can never become code.
- A tiny router (`history.pushState`) maps paths to screen modules. Each screen exports `render(root, params)` and
  `dispose()`.
- `api.js` adds the CSRF header, handles `401 signed_out` (sign-in page with the reason), `403 step_up_required` (code
  panel, then retry the same call once; downloads retry with the new `grantId`), `403 email_confirm_required`, `409`
  and offline.
- `brand.js` applies `--accent`, header logo, title and favicon from `/api/brand`, and listens on `/api/events`. The
  manifest link is `<link rel="manifest" href="/api/brand/manifest.webmanifest" crossorigin="use-credentials">`;
  without the attribute the browser fetches it without the cookie and gets `401` (critic #19).
- Nothing about other businesses is ever in the page. The "accounts on this device" list stores only links, names and
  logo addresses the person has used, in `localStorage`, and can be cleared from the sign-in page.
- Playwright checks every screen at 390 × 844 and 1440 × 900: no sideways scrolling, tap targets ≥ 44 px, text ≥ 16 px
  in boxes, contrast of accent text ≥ 4.5 : 1, keyboard reach, and a screenshot for the guide and for review.

---

## 21. Choosing your industry (Phase 2; the same browser in Meet Conroy)

Spec part C. Every industry, with its words, stages, extra details, features and Conroy extras, comes from
[industries.json](industries.json), explained in [INDUSTRIES.md](INDUSTRIES.md). The picker looks and works the same
in three places: sign-up ("Step 2 of 5", after step 1 and its email code, before "Add your logo"), Settings › Your
industry (§21.5), and Meet Conroy's "I only want the CRM" path (§21.6). On the neutral sign-up page it uses the neutral
look; inside the CRM, the business's accent colour.

### 21.1 The picker on a phone

- **Heading:** "What kind of business is it?" Under it: "We'll set up your CRM with the words, stages and details your
  kind of business uses. You can change this any time in Settings."
- **Search box** at the top, with its label always visible: "Search for your kind of business". In grey under the box:
  "For example: braids, villa, cambio, church, extra lessons". It matches industry names, their examples, who they are
  for, and the matching words Meet Conroy's Welcome uses, on any part of a word, ignoring capitals and accents. Results
  update as the person types; screen readers hear "12 kinds of business found".
- **Sector chips** under the search box: **All**, then the 14 sectors, each with its count ("Health and care · 14").
  On phones the chips wrap: two rows show, then **More sectors**. One chip is on at a time; with words in the search
  box, a chip narrows the results to that sector.
- **Industry cards**, one column, grouped under sector headings: the industry name in bold, who it is for in grey (two
  lines at most), and its words ("Clients · Bookings"). The whole card is one button, at least 64 px tall. Tapping it
  opens "Where you fit" (§21.2).
- **Suggested for you:** before anything is typed, a short row at the top: Welcome's guess in Meet Conroy, or a match
  on the business name at CRM sign-up (for example "Seagrape Villas" suggests Villas and short-term rentals). Nothing
  shows when nothing matches.
- **Something else** is always the last card, and a secondary button in the bottom bar. Its card says: "Not listed, or
  rather not say? We'll use plain words: customers and deals, and the stages New, Talking, Quote sent and Negotiating.
  You can choose later in Settings."
- **Nothing found:** "We couldn't find that. Try another word, pick a sector, or choose **Something else**."
- **Back** returns to step 1, with everything typed still there.

### 21.2 "Where you fit"

A full screen on phones, a side panel on desktop (§21.4). From top to bottom:

1. The industry name, its sector in grey, who it is for, and its examples as small grey chips.
2. **Your CRM will say:** "Clients instead of customers · Bookings instead of deals".
3. **Your sales stages:** the stages as a step bar (wrapping onto a second line on phones), then "Won: Done and
   rebooked · Lost: Did not book". "You can rename them any time."
4. **Extra details on each client:** each field's name, with its reason in grey ("Colour formula: so any stylist can
   repeat it"). "You can turn any of these off."
5. **What you get, and when:** every feature, grouped by when it arrives (§21.3), each with its name in bold and its
   line under it.
6. **Conroy extras for you:** 3 to 5 extras, each with its name, the industry's own sentence and its label.
7. **Good to know** (only when the industry has one): a neutral grey box with an "i" and the note. Never red: it is
   guidance, not a warning.
8. Bottom bar: the main button **This is my business**, and **Back to the list**. In Settings the main button says
   **Change to this industry** (§21.5).

### 21.3 When each feature arrives

- Groups, in this order, each with a heading and a label in words (never colour alone):
  - **Ready**, with a tick: features of steps that are live now.
  - **Coming in step 3** (then 4, 5 and 6): one group for each step that is not live yet.
  - **Coming with Industry tools (step 7)**: each feature shows its tool's name in grey ("Appointments and bookings").
  - **Not in this build**: the "later" features, each with its reason (INDUSTRIES.md §8).
- "Ready" is worked out from the list of live steps and live tools that the server sends with the page, never from the
  catalogue alone, so nothing shows as ready before it is built. When a phase 7 batch goes live, its tools' features
  move to **Ready**.
- Conroy extras carry "Ready" or "Coming in step N" the same way, or "In Meet Conroy" for the four that live there
  (OWNER-DECISIONS.md D21). Inside Meet Conroy, those four say "In this app".
- Labels use the fixed status colours with their words (§0): green tick for Ready, grey for the rest, never the accent.

### 21.4 The picker on a desktop

- The page widens to 1200 px for this step. Left: the sectors as a list (**All** first, each with its count), and
  **Something else** under them. Middle: the search box across the top, then the cards in a three-column grid, under
  sector headings.
- "Where you fit" opens as a side panel (480 px) on the right, with the cards still visible beside it. **Close** or
  Esc closes it and puts the focus back on the card.
- Keyboard: `/` puts the cursor in the search box; Tab and the arrow keys move between cards; Enter opens one.

### 21.5 Settings › Your industry

- The current industry as a card ("Hair salons and barbershops · chosen 14 December 2026"), with **Change industry**
  and **See where you fit**. With **Something else**: "No industry chosen. **Choose your industry**".
- **Your industry's extra details:** each field with an on/off switch and its reason. Turning one off says "Hidden.
  What you've saved stays, and comes back if you turn it on."
- **Change industry** opens the picker (§21.1). After choosing, a summary shows before anything changes:
  - "Your CRM will say clients and bookings."
  - "Sales stages: **Use the new stages** · **Keep my stages**". Choosing the new ones opens a short matching screen:
    each stage that holds open deals, with a picker for its new stage, a best guess filled in ("Booked, 4 bookings →
    Booked"). A stage that still holds deals stays until it is empty.
  - "Extra details: 8 added. 8 hidden: Colour formula, Hair type and 6 more. What you've saved in them stays, and comes
    back if you switch back." (A salon changing to Nails, lashes and brows.)
  - The button **Change industry** asks for a code once, like other settings (§3.7), then: "Saved. Everyone in Glam
    Lashes and Nails sees this now."
- Shown only to people who may change settings (§14).

### 21.6 In Meet Conroy

- The "I only want the CRM" path gets this browser as its own step, with the same search, chips, cards and "Where you
  fit", in Meet Conroy's own look and from the same catalogue.
- Welcome's guess (one of its 16 kinds of business) opens it with that industry suggested: "We think you're: Hair
  salons and barbershops. **Yes** · **Choose another**".
- Once the CRM is hosted, the path's link to CRM sign-up carries the chosen industry's id (for example
  `?industry=salons-barbers`); sign-up shows it already chosen, with **Change**. An unknown id is ignored.

### 21.7 Accessibility and checks

- Cards are buttons named by the industry; chips are toggle buttons that say whether they are on; the number of results
  is announced; opening "Where you fit" moves the focus to its heading, and closing it moves the focus back.
- The checks in §20 apply at 390 × 844, 320 px and 1440 × 900: no sideways scrolling (the chips wrap), tap targets
  ≥ 44 px, text ≥ 16 px in the search box.
- Every word on these screens comes from the catalogue or the screen strings, and the wording tests scan both.
