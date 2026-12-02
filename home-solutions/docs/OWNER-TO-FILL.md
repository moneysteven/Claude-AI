# What the owner still needs to fill in

Everything on the website and in the Command Centre that shows **[Owner to fill in: …]**, "TBC" or
"Price on request" is listed here, in one place. Nothing has been guessed: until you fill a blank,
customers see "Price on request" (or nothing at all) and staff see the yellow **[Owner to fill in]**
note.

**How to save in the Command Centre:** sign in as the owner, click **Settings** (bottom of the left
menu; on a phone tap **More** in the bottom bar), pick the section on the left, type, then press the blue
**Save changes** button at the top right. The website picks up anything marked *(website)* the next
time a customer loads the page. No code change is needed.

There are **45 items** below. Items 1–38 you can do yourself in the Command Centre. Items 39–45 are
decisions or photos to pass to whoever looks after the website code.

---

## A. Settings → Business details

| # | What to fill in | Where exactly | Now |
|---|---|---|---|
| 1 | **Confirm your opening hours** *(website: hours table and the OPEN NOW / Closed badges)*. Our sources disagree on Saturday: contact page and FindYello say Sat 9:00 AM–3:30 PM, the old site footer says Mon–Sat 9 AM–5 PM, and Google says Sat 10:00 AM–3:00 PM. | Settings → **Business details** → card **Business hours** → set each day → **Save changes**. If one branch keeps different hours: Settings → **Branches** → pick the branch → card **Opening hours** → tick **This branch has its own hours**. | Mon–Fri 9:00 AM–5:00 PM, Sat 9:00 AM–3:30 PM, Sun closed (unconfirmed) |

## B. Settings → Branches (map pins and branch details)

Only the Negril (Head Office) pin is exact. The other 8 are town-level guesses, shown with a dashed
ring on the website map and on the Today map. For each one: open the shop in Google Maps, press and
hold on the building, copy the two numbers (latitude, longitude), then Settings → **Branches** →
pick the branch → card **Map pin** → paste **Latitude** and **Longitude** → untick **This pin is
approximate (town level)** → **Save changes**. *(website)*

| # | Branch | Now (approximate) |
|---|---|---|
| 2 | Exact map pin: **Savanna-la-Mar**, Barracks Road | 18.219, -78.133 |
| 3 | Exact map pin: **Montego Bay**, Fairview Shopping Centre, Bogue | 18.4555, -77.936 |
| 4 | Exact map pin: **Lucea**, Millers Drive | 18.451, -78.173 |
| 5 | Exact map pin: **Green Island**, Main Street | 18.379, -78.27 |
| 6 | Exact map pin: **Falmouth**, 81 Market Street | 18.493, -77.656 |
| 7 | Exact map pin: **Ocho Rios**, White River | 18.41, -77.06 |
| 8 | Exact map pin: **Mandeville**, 31 Ward Avenue | 18.041, -77.507 |
| 9 | Exact map pin: **Santa Cruz**, House of Style Plaza | 18.054, -77.699 |
| 10 | **Confirm the Negril fax number.** The contact page says 876-957-4759; FindYello says 957-4159. | Settings → Branches → Negril (Head Office) → **Fax** | 876-957-4759 |
| 11 | **Confirm how many branches you have.** The website lists 9; FindYello says 10. If there is a 10th, give its name, address, phones and hours to your web person (the Command Centre edits branches but does not add new ones). | Tell your web person | 9 branches |

## C. Settings → Price rules & rates

Made-to-measure windows, doors, showers, railings, blinds and commercial work are priced in the
quote editor as **width × height in square feet × rate per sq ft + finish surcharge per sq ft +
installation per opening**. Until these are filled, staff type each price by hand.

Where: Settings → **Price rules & rates** → table **Made-to-measure rates** → fill the three money
boxes on each row (**Rate / sq ft**, **Finish surcharge / sq ft**, **Installation / opening**, all in
JMD) → **Save changes**. That is 30 boxes in total, all empty now.

| # | Product type (one row each) |
|---|---|
| 12 | Windows – Aluminium |
| 13 | Windows – uPVC |
| 14 | Doors – Aluminium |
| 15 | Doors – uPVC |
| 16 | Showers – Glass |
| 17 | Showers – uPVC |
| 18 | Railings – Glass + 316 stainless |
| 19 | Blinds |
| 20 | Commercial – Aluminium |
| 21 | Commercial – Aluminium + glass |

Same screen, card **Installation, delivery and discounts**:

| # | What to fill in | Box | Now |
|---|---|---|---|
| 22 | Default installation charge per opening (used when a row above has none) | **Installation per opening (JMD)** | empty |
| 23 | Delivery rate, and what it covers (e.g. per trip, within how many miles) | **Delivery rate (JMD)** and **Delivery note** | empty |
| 24 | Biggest discount a sales rep may give, in % | **Sales rep discount limit (%)** | empty = sales reps cannot give discounts |

## D. Settings → GCT

Where: Settings → **GCT** → card **General Consumption Tax** → **Save changes**. Until this is set,
quotes show "GCT: [Owner to fill in]" and no GCT is added.

| # | What to fill in | Box |
|---|---|---|
| 25 | Are you GCT registered? | choose **Yes, registered** / **No, not registered** |
| 26 | GCT registration number (printed on quotes) | **GCT registration number** |
| 27 | GCT rate added to quotes | **GCT rate (%)** |

## E. Settings → Quote terms & validity

Where: Settings → **Quote terms & validity** → card **Printed on every quote** → **Save changes**.

| # | What to fill in | Box |
|---|---|---|
| 28 | How many days a quote stays valid | **Quotes stay valid for (days)** |
| 29 | The terms printed on every quote PDF: payment terms, deposit, lead times, warranty, etc. | **Quote terms** |

## F. Settings → Receipt footer

| # | What to fill in | Where |
|---|---|---|
| 30 | The text at the bottom of counter receipts (returns policy, thank-you note…). Keep it short: receipts are 80 mm wide. | Settings → **Receipt footer** → **Footer text** → **Save changes** |

## G. Settings → WhatsApp number

| # | What to fill in | Where |
|---|---|---|
| 31 | The business WhatsApp number. | Settings → **WhatsApp number** → **WhatsApp number** box → **Save changes**, then press the **Open a chat with…** link under it to check. **Also** give the same number to your web person: the website's own "WhatsApp us" buttons are switched on in the website file `src/config.js` (the line `whatsapp: "TBC"`), and the site is then rebuilt and re-uploaded. Until then the website shows Call and Email instead. |

## H. Settings → Staff & roles

| # | What to fill in | Where |
|---|---|---|
| 32 | Every staff member's **name**, **role** (owner, manager, branch manager, sales rep, installer) and **home branch**. Each person first signs up on the Command Centre sign-in page (**New account**); they then wait until you activate them. | Settings → **Staff & roles** → card **Waiting for activation** → click the person → fill **Name**, **Phone**, **Role**, **Home branch**, tick **Active (can sign in and work)** → **Activate**. Names appear on quotes, receipts and the visit calendar. |

## I. Settings → Website reviews

| # | What to fill in | Where |
|---|---|---|
| 33 | **May the website show customer reviews?** The three reviews on the site are Google reviews (as shown on wanderlog.com). They stay hidden until you choose Yes. | Settings → **Website reviews** → choose **Yes, show reviews** or **No, keep reviews hidden** → **Save changes** *(website)* |

## J. Catalogue & stock → website products

Where: click **Catalogue & stock** in the left menu → click the product → fill in → **Save changes**.
A blank price shows "Price on request" on the website. *(website)*

| # | What to fill in | Now |
|---|---|---|
| 34 | **Current prices for the 10 steel and wrought-iron doors.** The prices on the site are from your online store as archived in **February 2025**. Check each one, type today's price in **Price (JMD)**, and change **Price note** (it says "archived Feb 2025"). The 10 doors: 6-Panel Steel Door 32″×80″ White, 32″×80″ Bronze, 36″×80″ White, 36″×80″ Bronze (each JMD $25,650.00); Fanlight / Cathedral Door 36″×80″ (JMD $33,850.00); Half Door Side Lite 12″×80″ (JMD $32,969.00); Oval Lite Door 36″×80″ (JMD $55,200.00); Wrought Iron French, Texas and Tuscany Doors 36″×96″ (each JMD $170,000.00). | archived Feb 2025 prices |
| 35 | **Cost prices** (what each product costs you) for all 36 products, in **Unit cost (JMD)**. Only the owner and managers ever see these; profit reports stay blank until they are filled. | 0 of 36 filled |
| 36 | **Which finishes each product comes in** (tick boxes under **Finishes allowed**). Please check especially: the Tube Swing Door spec says "clear or bronze anodised, white", but it is offered with the house finishes (White, Black, Bronze, Wood); is Wood offered on uPVC as well as aluminium? | as on the website today |
| 37 | **Spec lines** (one short line, e.g. "3″ frame, 2 moving panels") for the 27 products that have none: optional, nothing is shown until you add one. | 9 of 36 have a spec |

The other 26 products (made-to-measure windows, doors, showers, railings, blinds, commercial) stay
"Price on request" on purpose: staff price them on each quote using the rates in items 12–21.

## K. Catalogue & stock → Counter stock

| # | What to fill in | Where |
|---|---|---|
| 38 | **Your counter stock** (tiles, bathroom fixtures, kitchen supplies, hardware, glass, profiles): none is loaded, because we never invent stock. For each item: name, SKU / barcode, unit, sell price, cost price, and per branch the opening quantity and reorder level. | **Catalogue & stock** → **Counter stock** → **Add stock item** (or **Import CSV** on the same screen). Opening quantities: tab **Stock-take**, for each branch. |

## L. Not a screen setting: your deposit policy

How much deposit you take on a job is not set anywhere yet (jobs show "Deposit due: [Owner to fill in:
deposit policy]"). Write it in your **Quote terms** (item 29). Staff then type the amount in **Deposit
due (JMD)** on each job (**Jobs** → open the job → card **Dates and installer**).

## M. Decisions for your web person (website code)

These are in the website code, not in the Command Centre. Tell your web person your answer; they
change it and re-upload the site.

| # | Decision or material needed | Now |
|---|---|---|
| 39 | **Should branch managers see cost prices?** | No (only owner and managers see costs) |
| 40 | **Logo colour:** the word "Solutions" in your logo file is navy; should it be sky blue? | navy |
| 41 | **A real before/after photo pair** of the same opening from the same angle, to replace the "Sample" pair on the website. | sample photos, labelled "Sample" |
| 42 | **More real project photos** (with permission to publish, and the place / type of job), and **permission to show the West Isle images** as a Home Solutions project. | some stock "Inspiration" photos |
| 43 | **Frame depths per series** on the "Why" section (L-Series 3″, Heavy Series door 2.625″, uPVC 3⅛″, aluminium 2¼″): are these right? | as on the old site |
| 44 | **How you price aluminium vs uPVC** for the "Budget" row of the website comparison (it now says "Priced per size: price on request"). | "Price on request" |
| 45 | **Your Google rating** (3.9 stars from 63 reviews in 2025) is not shown because we could not confirm it is current. Re-check on Google if you want it displayed. Also: once item 34 is done, ask for the website line "Prices: … (archived Feb 2025) …" to be updated. | hidden / archived note |

**Optional, not needed once the Command Centre is live:** a Formspree form id (`forms.formspreeId`
in `src/config.js`). It is only a backup that sends website requests by email if the database is
ever not connected. With the database connected, quote and site-visit requests (and photos) go
straight to the Command Centre.
