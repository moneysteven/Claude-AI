# Conroy CRM: industries, and where each business fits

Design, 14 December 2026. This page answers the owner's industries request (SPEC.md part C). The list itself is one
file, [industries.json](industries.json), which both the CRM web app and the Meet Conroy app read; this page explains it
in plain words and lists every industry. How it is built: [PHASES.md](PHASES.md) (the industry pack in phase 2, and
phase 7, Industry tools). The screens: [UI.md](UI.md) §21. The decisions behind it, with the defaults:
[OWNER-DECISIONS.md](OWNER-DECISIONS.md) D17 to D21.

Contents:

1. [What this is](#1-what-this-is)
2. [What "when" means](#2-what-when-means)
3. [The Conroy extras](#3-the-conroy-extras)
4. [Sectors at a glance](#4-sectors-at-a-glance)
5. [Every sector and industry](#5-every-sector-and-industry)
6. [How the industry choice shapes the CRM](#6-how-the-industry-choice-shapes-the-crm)
7. [Industry tools (step 7)](#7-industry-tools-step-7)
8. [Not in this build](#8-not-in-this-build)
9. [For the builders: the file and its rules](#9-for-the-builders-the-file-and-its-rules)

---

## 1. What this is

The owner asked, word for word (SPEC.md part C):

> Okay, so in addition to what I already have for the benefits of this, my unique CRM, I want you to add all the
> industries that uses CRM and their features to this specific CRM, so that when someone clicks CRM only, they can see
> where they would fall into play. So have all sectors that uses CRM with their feature, with my additional feature as
> well, making their work easier.

How this answers it:

- **"All sectors that uses CRM."** 145 kinds of business in 14 sectors: the industries where customer-management
  software is commonly sold and used around the world, and the ones common in Jamaica and the Caribbean (villas, car
  rental, cambios and remittances, credit unions and microfinance, partner (savings) groups, route taxis, hardware
  stores, higglers, churches, extra lessons, funeral homes, call centres, exporters, agro-processing and carnival
  bands).
- **"Their features."** Each industry lists the 6 to 10 things it most relies on, in its own words, and says when each
  one arrives (§2). 1,248 features in all.
- **"With my additional feature as well."** Each industry shows 3 to 5 of the owner's own features, the Conroy extras
  (§3), each written for that kind of business. No two industries share the same sentence.
- **"When someone clicks CRM only, they can see where they would fall into play."** Meet Conroy's "I only want the CRM"
  path gets an industry browser: a search box, sector chips, industry cards and a "Where you fit" page that shows the
  features and when each arrives (UI.md §21). The CRM web app asks the same question at sign-up and in Settings, and the
  answer shapes the CRM: what customers and deals are called, the sales stages, the extra details kept on each customer,
  suggested follow-ups and the sample data (§6).
- **"Making their work easier."** What steps 2 to 6 build (customers, leads, sales stages, the call and WhatsApp log,
  follow-ups, reports, QuickBooks Online, the assistant) will work in each industry's own words from the start. The
  tools that only some industries need (appointment calendars, renewals, class lists, deposits, job sheets and so on)
  become a new step 7, Industry tools, after the assistant (§7).
- **Honest.** Every feature says when it arrives. Nothing is shown as working before it is built, and what this build
  will not do is listed with the reason (§8).

In numbers:

- 14 sectors and 145 industries.
- 1,248 features: 407 in step 2, 25 in step 3, 130 in step 4, 37 in step 5, 19 in step 6, 598 with Industry tools in
  step 7, and 32 that wait for later.
- 25 Industry tools, each shared by several industries.
- 14 Conroy extras, shown 3 to 5 at a time for each industry.
- 119 industries carry a "Good to know" line about licences or private details.

---

## 2. What "when" means

Every feature carries one of these labels.

| Label | What it means |
|---|---|
| Step 1 (built) | Sign-up, your logo, name and colour on every screen, and each business kept apart. Done. |
| Step 2 | Customers, leads, sales stages, the call and WhatsApp log, follow-ups and the daily reminder email, products and sales, the dashboard, sample data, spreadsheets, and the industry pack (§6). |
| Step 3 | Team, departments, access levels and security. |
| Step 4 | Reports (sales by week, month, quarter or year and by person, and where leads come from), and who is Active, At risk or Lapsed, and who is due to reorder. |
| Step 5 | QuickBooks Online. |
| Step 6 | The assistant: questions in plain words (including sales by item or by customer, which the step 4 reports do not show), and photo to data. |
| Step 7 | Industry tools (§7): a new step after the assistant. |
| Later | Not planned in this build. §8 says why for each one. |
| In Meet Conroy | Only for some Conroy extras: in the Meet Conroy phone app's preview, not in the CRM web app. |

On screen, the "Where you fit" page works the label out from what is really built at that moment: "Ready" for a step
that is live, "Coming in step 4" for one that is not (UI.md §21.3). So the same page stays honest as the steps arrive.

---

## 3. The Conroy extras

These are the owner's own features. Each industry's section shows 3 to 5 of them, in that business's words. "Shown for"
counts the industries that show the extra.

| Extra | What it does | When it arrives | Shown for |
|---|---|---|---|
| **Your own brand** (`brand`) | Your logo, name and colour on every screen, your sign-in page and your emails. | Built (CRM step 1) | 13 |
| **One-tap call and WhatsApp** (`whatsapp`) | Call or WhatsApp any customer in one tap, then answer "How did it go?" to log it. | CRM step 2 | 127 |
| **Follow-ups that repeat** (`followups`) | Follow-ups that repeat on their own, and a reminder email each morning for each person. | CRM step 2 | 65 |
| **Photo to data** (`photo`) | Snap an order form, invoice, business card or delivery slip; Conroy fills it in and you confirm. | CRM step 6 | 72 |
| **Ask in plain words** (`ask`) | Ask "Who's due to reorder?" or "What were sales this month?" and get the answer. | CRM step 6 | 37 |
| **Keep customers coming back** (`retention`) | Know who is Active, At risk or Lapsed, and who is due to reorder. | CRM step 4 | 66 |
| **QuickBooks Online** (`quickbooks`) | Customers, invoices, payments and balances kept in step with QuickBooks, or spreadsheets in its layout. | CRM step 5 | 31 |
| **Departments and org chart** (`team`) | Each person sees only their part of the business; the owner can "View as" anyone. | CRM step 3 (a "View as" preview is in Meet Conroy now) | 40 |
| **Bank-style safety** (`security`) | Two-step sign-in, a log nobody can edit, and alerts when someone opens too many records. | CRM step 3 | 38 |
| **Conroy the salesperson** (`salesman`) | Conroy writes the follow-up message, the offer and the words that close the sale. | In the Meet Conroy app (ready in preview); not in the CRM web app | 98 |
| **Made for your country** (`country`) | Your currency and time zone, with guidance on registering and on tax where you live. | Currency and time zone are built (CRM step 1); registration and tax guidance is in the Meet Conroy preview | 14 |
| **Money in one place** (`accounts`) | Invoices, expenses and sales tax together, with a cloud computer for filing on the tax website. | In the Meet Conroy app's CRM & Accounting preview; the cloud computer is a later add-on | 3 |
| **Digital first** (`digital`) | Conroy shows how to run it from your phone instead of buying equipment, so you start with less money. | In the Meet Conroy app (ready in preview); not in the CRM web app | 28 |
| **Sell online through Whop** (`sellonline`) | Sell products, bookings and digital files online, with checkout shown as powered by Whop. | In the Meet Conroy app's Storefront; its server is being finished | 52 |

Four extras (Conroy the salesperson, Money in one place, Digital first and Sell online through Whop) live in the Meet
Conroy app, not in the CRM web app. They are labelled "in Meet Conroy" everywhere, and are not promised inside the CRM
web app (OWNER-DECISIONS.md D21 says how to change that).

---

## 4. Sectors at a glance

- **[Shops and selling](#shops-and-selling)** (14): Shops, online sellers, dealers, florists, home-based reps and
  informal importers.
- **[Food and hospitality](#food-and-hospitality)** (5): Restaurants, cookshops, caterers, bakers, hotels, guesthouses
  and villas.
- **[Beauty, fitness and pet care](#beauty-fitness-and-pet-care)** (9): Salons, barbers, nails, spas, makeup, tattoo,
  gyms, trainers and pet grooming.
- **[Home and trade services](#home-and-trade-services)** (14): Plumbers, electricians, cleaners, mechanics, solar,
  laundry, water delivery and waste.
- **[Health and care](#health-and-care)** (14): Doctors, hospitals, dentists, pharmacies, therapists, carers and vets.
- **[Farming, making and trade](#farming-making-and-trade)** (14): Farms, food and drink makers, tailors, printers,
  factories, wholesalers and exporters.
- **[Property and building](#property-and-building)** (9): Real estate, rentals, coworking, builders, roofers,
  architects, surveyors and cabinets.
- **[Travel, transport and logistics](#travel-transport-and-logistics)** (11): Tours, taxis, car rental, couriers,
  warehouses, marinas, air charters and fuel stations.
- **[Events, fun and leisure](#events-fun-and-leisure)** (10): Planners, venues, DJs, promoters, carnival bands, fun
  parks, theatres, gaming and golf.
- **[Creative and media](#creative-and-media)** (7): Photographers, designers, film makers, media, musicians, artists
  and talent agencies.
- **[Money and professional](#money-and-professional)** (14): Accountants, lawyers, insurers, lenders, credit unions,
  cambios, savings groups, advisers.
- **[Business and tech services](#business-and-tech-services)** (10): Self-employed, IT, consultants, marketing,
  staffing, call centres, telecoms and utilities.
- **[Learning](#learning)** (7): Schools, tutors, daycares, colleges, training centres, driving, music and dance
  schools.
- **[Community, faith and public](#community-faith-and-public)** (7): Churches, charities, clubs, unions, funeral homes,
  public services and campaigns.

---

## 5. Every sector and industry

Each industry has, in this order:

- who it fits, with examples;
- **Words**: what the CRM calls customers and deals for that business;
- **Sales stages**: the steps a deal goes through; the last two are the won and the lost outcome (§6);
- **Extra details**: the fields kept on each customer (the owner can turn each one off);
- **Suggested follow-ups** and the **Sample business** used for sample data;
- **Good to know**: licences and privacy rules, where they apply;
- **Features**, each with when it arrives; a step 7 feature names its Industry tool (§7);
- **Conroy extras** for that business, with when each arrives.

### Shops and selling

Shops, online sellers, dealers, florists, home-based reps and informal importers.

Industries: [Retail shops and boutiques](#retail-shops-and-boutiques) · [Supermarkets and grocery
shops](#supermarkets-and-grocery-shops) · [Online stores and social sellers](#online-stores-and-social-sellers) ·
[Hardware and building supplies](#hardware-and-building-supplies) · [Phone and electronics
shops](#phone-and-electronics-shops) · [Furniture and appliance stores](#furniture-and-appliance-stores) · [Auto parts
and accessories](#auto-parts-and-accessories) · [Car dealers](#car-dealers) · [Jewellers and watch
shops](#jewellers-and-watch-shops) · [Direct sellers and home-based reps](#direct-sellers-and-home-based-reps) ·
[Florists and gift baskets](#florists-and-gift-baskets) · [Cannabis dispensaries and herb
houses](#cannabis-dispensaries-and-herb-houses) · [Higglers and informal importers](#higglers-and-informal-importers) ·
[Liquor and wine shops](#liquor-and-wine-shops)

#### Retail shops and boutiques

For shops with walk-in and regular customers: boutiques, gift shops, shoe stores, beauty supply.

*Examples:* Clothing boutique, Shoe store, Gift shop, Beauty supply store, Bookshop and stationery, Variety store,
Sports goods shop, Baby store.

- **Words:** customers (for customers) and orders (for deals).
- **Sales stages:** New enquiry → Showed items → Put aside → Deposit paid; won: **Collected**; lost: **Did not buy**.
- **Extra details on each customer:** Birthday · Sizes · Favourite styles and colours · Preferred contact · VIP customer
  · How they found us · Items put aside · Store credit.
- **Suggested follow-ups:** Message regulars who haven't visited in two months; Birthday greeting with a small treat the
  week before; Remind customers to collect items put aside after 7 days.
- **Sample business:** Ochi Threads Boutique.

Features:

- **Customer cards with sizes and style notes** (step 2): Each regular's sizes, favourite colours and past buys, so any
  staff member can serve them well.
- **Sales with items** (step 2): Record what each customer bought, so you know their taste and when they last came in.
- **Holds and special orders** (step 2): Follow items put aside or ordered in for a customer, from deposit to collected.
- **Regulars who stopped coming** (step 4): See good customers who haven't visited in their usual time, so you can
  invite them back.
- **Best sellers and slow movers** (step 6): Ask 'What sold most this month, and what sold least?' and get sales by
  item.
- **New stock messages to the right people** (step 7, Group messages and special dates): When new stock lands, pick
  everyone who buys that size or style and message them together.
- **Birthday treats** (step 7, Group messages and special dates): A reminder before each customer's birthday, with a
  small offer ready to send.
- **Loyalty points** (step 7, Loyalty and gift cards): Points for every purchase and a reward when a customer reaches
  your target.
- **Lay-away plans** (step 7, Deposits and payment plans): Customer pays in parts; see what is still owed and when the
  next payment is due.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): Open a regular's WhatsApp in one tap to send the new dress in her size, then
  log whether she's coming to try it.
- **Keep customers coming back** (step 4): See which regulars haven't visited in their usual time, so you invite them
  back before they shop elsewhere.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the 'new arrivals in your size' message and a friendly
  offer for customers you haven't seen.
- **Sell online through Whop** (in Meet Conroy): Put your best pieces online with checkout powered by Whop, so customers
  can buy after closing time.
- **Digital first** (in Meet Conroy): Keep customer cards and sales on your phone at the counter, with no extra computer
  to buy.

#### Supermarkets and grocery shops

For supermarkets, corner shops, mini-marts and grocery delivery services with regular customers.

*Examples:* Supermarket, Corner shop, Mini-mart, Grocery delivery, Butcher and fish shop, Fruit and vegetable stall,
Health food store, Wholesale shop selling retail.

- **Words:** customers (for customers) and orders (for deals).
- **Sales stages:** New enquiry → Price list sent → Trial order; won: **Regular order agreed**; lost: **Not going
  ahead**.
- **Extra details on each customer:** Account type · Delivery area · Usual delivery day · Pays by · Buys on account ·
  Credit limit · Loyalty card number · Shopping notes.
- **Suggested follow-ups:** Confirm next week's standing order every Friday; Call account customers whose payment is
  overdue; Thank new delivery customers after their first order.
- **Sample business:** Spanish Town Family Mart.
- **Good to know:** Food handlers need a permit, and selling alcohol or tobacco needs a licence from the local
  authority.

Features:

- **Business and household accounts** (step 2): Offices, schools, restaurants and families who order often, each with
  their usual list.
- **Weekly order check-ins** (step 2): A repeating follow-up each week to confirm the usual order by phone or WhatsApp.
- **Orders with items and prices** (step 2): Record each order line by line, so totals are right and you know what each
  customer buys.
- **Who's late to restock** (step 4): See households and businesses who usually order by now but haven't.
- **Account sales report** (step 6): Ask 'What did each account buy this week?' and get sales by customer or by item.
- **Standing orders that copy themselves** (step 7, Stock, batches and special orders): The usual list becomes next
  week's order on its own, ready for you to confirm.
- **Delivery runs by area** (step 7, Deliveries and routes): Group the day's delivery orders by area, with gate and
  contact notes for the driver.
- **On-account limits** (step 7, Deposits and payment plans): See who buys on credit and get a warning before an order
  takes them past their limit.
- **Loyalty points** (step 7, Loyalty and gift cards): Points on every purchase and rewards for your most loyal
  shoppers.

Conroy extras:

- **Photo to data** (step 6): Snap a customer's handwritten shopping list and Conroy turns it into an order for you to
  confirm.
- **One-tap call and WhatsApp** (step 2): Confirm the weekly order on WhatsApp in one tap and log it, so the driver
  knows what's going.
- **Follow-ups that repeat** (step 2): A repeating Friday reminder to call each office and school account about next
  week's order.
- **Keep customers coming back** (step 4): Spot account customers who've stopped ordering before you lose them to the
  next shop.
- **Ask in plain words** (step 6): Ask 'What did Mary's Cookshop buy this month?' or 'Which accounts are due to
  reorder?'.

#### Online stores and social sellers

For people who sell online, by website, Instagram or WhatsApp, and deliver or ship to buyers.

*Examples:* Instagram shop, WhatsApp seller, Online boutique, Hair and beauty products online, Phone accessories online,
Home-made snacks by order, Printed shirts on demand, Digital downloads seller.

- **Words:** customers (for customers) and orders (for deals).
- **Sales stages:** Asked about item → Price sent → Payment pending → Paid → Out for delivery; won: **Delivered**; lost:
  **Cancelled**.
- **Extra details on each customer:** Social media handle · Delivery address · Delivery method · Pays by · Size or shade
  · How they found us · Country · Wants new drop alerts.
- **Suggested follow-ups:** Remind buyers who said 'I'll pay later' after one day; Ask for a photo review three days
  after delivery; Tell past buyers when their favourite item is back in stock.
- **Sample business:** Yaad Glow Beauty Online.
- **Good to know:** Never keep card numbers in notes; take card payments only through a proper checkout, and get
  permission before sending offers.

Features:

- **Every chat becomes a customer** (step 2): Turn an Instagram or WhatsApp enquiry into a customer and a sale in
  progress in one step.
- **Order stages from asked to delivered** (step 2): See at a glance who asked, who paid and whose parcel is on the
  road.
- **Nothing ships before payment** (step 2): A Payment pending stage, so you only send parcels once the money is in.
- **Repeat and lapsed buyers** (step 4): See who buys again and who hasn't ordered in their usual time.
- **Where buyers found you** (step 4): Which places bring enquiries that turn into sales, month by month.
- **Courier and tracking numbers** (step 7, Deliveries and routes): Record the courier and tracking number and send the
  customer an update.
- **Review requests after delivery** (step 7, Group messages and special dates): Ask for a photo review a few days after
  each parcel arrives.
- **Pre-orders and restock lists** (step 7, Stock, batches and special orders): Buyers waiting for an item to come back,
  messaged the day it lands.
- **Unfinished checkout reminders** (later): Remind buyers who left items in their online cart.

Conroy extras:

- **Sell online through Whop** (in Meet Conroy): Put your items in a shop with checkout powered by Whop, so buyers pay
  before you ship.
- **One-tap call and WhatsApp** (step 2): Answer the 'how much?' message, then log it as an order in one tap so no buyer
  is forgotten.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the reply that turns 'how much?' into a paid order, and
  your new drop announcement.
- **Digital first** (in Meet Conroy): Run the whole shop from your phone: no shopfront and no till, just customers,
  chats and orders.
- **Keep customers coming back** (step 4): See buyers who haven't ordered in their usual time and give them a reason to
  come back.

#### Hardware and building supplies

For hardware stores, lumber yards and building suppliers serving builders and homeowners.

*Examples:* Hardware store, Lumber and steel yard, Plumbing and electrical supplies, Paint shop, Tile and bathroom
showroom, Roofing and zinc supplier.

- **Words:** customers (for customers) and orders (for deals).
- **Sales stages:** New enquiry → Quote sent → Deciding → Order confirmed; won: **Delivered and paid**; lost: **Lost**.
- **Extra details on each customer:** Customer type · Trade account · Price level · Credit limit · Payment terms ·
  Current building site · Stage of the build · Site contact phone · Usual items · Tax number.
- **Suggested follow-ups:** Follow up on a quote two days after sending it; Ask about the next stage when a job's last
  delivery goes out; Remind credit customers a few days before payment is due.
- **Sample business:** May Pen Builders Depot.

Features:

- **Contractor accounts** (step 2): Each builder with their crew contacts, current jobs and what they usually buy.
- **Quote follow-up** (step 2): Track every materials quote and get reminded to call before they buy elsewhere.
- **Next stage of the build** (step 2): Note each job's stage and set a follow-up to offer the next materials in time.
- **Orders with product lines** (step 2): Record each order's items, so you know what every customer buys.
- **Builders who've gone quiet** (step 4): See contractors who used to buy every week but haven't been in lately.
- **Credit accounts and balances** (step 5): Credit invoices, payments and balances kept in step with QuickBooks.
- **Quotes from a materials list** (step 7, Quotes, prices and measurements): Turn a builder's list into a priced quote
  with contractor prices filled in.
- **Delivery schedule** (step 7, Deliveries and routes): Book each delivery by truck, date and site, with a photo and
  signature at drop-off.
- **Special orders** (step 7, Stock, batches and special orders): Track items ordered in for a customer, the deposit,
  and call them when it lands.
- **Credit limit warnings** (step 7, Deposits and payment plans): A warning at the counter when a contractor is near or
  over their limit.

Conroy extras:

- **Photo to data** (step 6): Snap a contractor's hand-written material list and Conroy turns it into an order for you
  to confirm.
- **One-tap call and WhatsApp** (step 2): Open a contractor's WhatsApp in one tap to send a quote or "your steel has
  arrived", and log the reply.
- **QuickBooks Online** (step 5): Credit accounts, invoices and payments match QuickBooks, so the counter knows who
  owes.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the quote follow-up and the roofing offer for builders
  whose jobs are reaching that stage.
- **Keep customers coming back** (step 4): See contractors who used to buy every week but have gone quiet, before a
  rival wins them.

#### Phone and electronics shops

For phone shops, repair counters and electronics stores selling devices, accessories and repairs.

*Examples:* Phone shop, Phone repair counter, Computer store, Electronics store, TV and sound store, Gaming store,
Camera store, Phone, top-up and accessories stall.

- **Words:** customers (for customers) and orders (for deals).
- **Sales stages:** Enquiry → Price given → Deposit or approval → Ordered or in repair → Ready for pick-up; won:
  **Collected and paid**; lost: **Not going ahead**.
- **Extra details on each customer:** Device and model · IMEI or serial number · Purchase date · Warranty end date ·
  Trade-in device · On a payment plan · Repair problem.
- **Suggested follow-ups:** Message when a repair is ready, then again after 3 days; Offer an upgrade or trade-in 18
  months after purchase; Remind customers a month before their warranty ends.
- **Sample business:** Half Way Tree Phone Hub.
- **Good to know:** Keep customers' passcodes out of notes, and take ID when buying used phones so you don't buy stolen
  goods.

Features:

- **Customers with their devices** (step 2): Each customer's phones and computers with model, IMEI and purchase date.
- **Orders and repairs on one board** (step 2): From price given to ordered or in repair, ready, and collected.
- **Ready for pick-up messages** (step 2): Tell customers their repair or order is ready with one tap, and log it.
- **Accessory and repair sales report** (step 6): Ask 'Which accessories and repairs earned the most this month?' and
  get the answer by item.
- **Repair job sheets** (step 7, Requests and repairs): Device, IMEI, fault, price, photos of damage and status for
  every repair.
- **Warranty tracking** (step 7, Equipment and warranties): Warranty dates for each device and repair, checked before
  you charge.
- **Upgrade-ready list** (step 7, Group messages and special dates): Customers whose phones are about 18 to 24 months
  old, ready for an upgrade offer.
- **Trade-ins** (step 7, Stock, batches and special orders): Record the device handed in, its condition and the value
  given.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): Tell a customer their screen repair is ready by WhatsApp in one tap, and log
  when they'll collect.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the upgrade offer for customers whose phones are nearly two
  years old.
- **Photo to data** (step 6): Snap a business customer's card and Conroy adds them as a lead, or snap your receipt to
  log the sale.
- **Bank-style safety** (step 3): Two-step sign-in and an alert if someone opens too many customer records, so numbers
  stay private.
- **Keep customers coming back** (step 4): See accessory and repair customers who haven't been back, and invite them in.

#### Furniture and appliance stores

For stores selling furniture, appliances and home goods, often with delivery and payment plans.

*Examples:* Furniture store, Appliance store, Mattress shop, Kitchen and cabinet showroom, Home décor store, Office
furniture supplier, Air-conditioner seller, Furniture maker's showroom.

- **Words:** customers (for customers) and orders (for deals).
- **Sales stages:** Browsing → Quote given → Deposit paid → Paying in parts; won: **Delivered**; lost: **Did not buy**.
- **Extra details on each customer:** Items they liked · Room size · On a payment plan · Deposit paid · Balance owing ·
  Delivery address · Delivery date · Warranty end date.
- **Suggested follow-ups:** Call shoppers who browsed but didn't buy within 3 days; Remind payment plan customers 3 days
  before each payment; Check in a week after delivery and ask for a review.
- **Sample business:** Mobay Home Comfort Furniture.
- **Good to know:** Payment plans that charge interest can fall under consumer credit and hire-purchase rules; keep
  agreements and IDs private.

Features:

- **Showroom shoppers** (step 2): Note what each shopper looked at, so you can follow up when they're ready.
- **Payment plan reminders** (step 2): A monthly repeat follow-up to remind each customer of their next payment.
- **Orders with items** (step 2): Record each order line by line, from sofa to fridge.
- **Past buyers ready for more** (step 4): Buyers who haven't been back since a big purchase, so you can offer what goes
  with it.
- **Deposits and balances** (step 7, Deposits and payment plans): Deposit, each payment made and the balance left on
  every order.
- **Delivery scheduling** (step 7, Deliveries and routes): Book each delivery with the truck, date, address and a call
  the day before.
- **Made-to-order tracking** (step 7, Projects and progress): Fabric, colour and size for custom pieces, followed until
  delivery.
- **Warranty and service calls** (step 7, Equipment and warranties): Warranty dates and repair visits kept with each
  sale.

Conroy extras:

- **Follow-ups that repeat** (step 2): A monthly reminder for each payment plan customer, and a daily email of who to
  call today.
- **One-tap call and WhatsApp** (step 2): Open the customer's WhatsApp in one tap to send the sofa photo, then log their
  answer.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the follow-up for shoppers who left without buying, with a
  fair offer to come back.
- **Money in one place** (in Meet Conroy): Deposits, payment plans, invoices and sales tax in one place, ready for tax
  time.
- **Photo to data** (step 6): Snap a signed delivery slip and Conroy fills in the sale on the customer for you to
  confirm.

#### Auto parts and accessories

For parts stores, tyre shops and accessory sellers serving drivers, mechanics and fleets.

*Examples:* Auto parts store, Tyre shop, Battery and electrical parts, Car accessories store, Used parts yard, Motorbike
parts shop, Truck parts supplier, Car audio shop.

- **Words:** customers (for customers) and orders (for deals).
- **Sales stages:** Part asked for → Price given → Special order placed → Part arrived; won: **Collected and paid**;
  lost: **Not taken**.
- **Extra details on each customer:** Customer type · Vehicles · Chassis number · Trade account · Trade discount (%) ·
  Credit limit · Deposit paid · Old part to return.
- **Suggested follow-ups:** Call when a special-order part arrives; Remind customers to collect after 5 days; Offer a
  battery check 18 months after purchase.
- **Sample business:** Cross Roads Auto Parts.

Features:

- **Mechanic, taxi and fleet accounts** (step 2): Every garage and fleet with their contacts, vehicles and what they
  usually buy.
- **Special-order stages** (step 2): Follow each special order from asked to arrived to collected and paid.
- **Battery and tyre check-ins** (step 2): Set a follow-up for when a customer's battery or tyres are likely due.
- **Top parts and best garages** (step 6): Ask 'Which parts sold most this month?' or 'Which garages bought the most?'
  and get the list.
- **Vehicles on each customer** (step 7, Your trade's own records): Keep each customer's cars and chassis numbers, so
  the right part is found fast.
- **Deposits and old-part returns** (step 7, Stock, batches and special orders): Record the deposit on special orders
  and old parts due back for credit.
- **Trade prices for mechanics** (step 7, Quotes, prices and measurements): Trade discounts that fill in on their own
  for each garage.
- **Parts that fit each car** (later): Look up which parts fit a customer's vehicle from a parts catalogue.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): Tell a mechanic his part has arrived by WhatsApp in one tap, and log when he's
  coming.
- **Photo to data** (step 6): Snap a mechanic's handwritten parts list and Conroy fills in the order for you to check.
- **Keep customers coming back** (step 4): See garages and taxi operators who usually buy weekly but haven't been in.
- **Ask in plain words** (step 6): Ask 'Which parts sold most this month?' or 'Which garages are due to reorder?' and
  get the answer.
- **QuickBooks Online** (step 5): Garage invoices, payments and balances stay in step with QuickBooks Online.

#### Car dealers

For new and used car dealers, and importers of used cars from Japan and elsewhere.

*Examples:* Used car dealer, New car dealer, Car importer, Car lot, Motorbike dealer, Truck and bus dealer, Car broker.

- **Words:** buyers (for customers) and deals (for deals).
- **Sales stages:** New enquiry → Test drive booked → Price agreed → Loan in progress; won: **Car delivered**; lost:
  **Lost**.
- **Extra details on each buyer:** Car wanted · Budget · Paying by · Loan approved · Trade-in car · Trade-in value
  offered · Chassis number · Date car delivered.
- **Suggested follow-ups:** Call 2 days after a test drive; Check in a month after hand-over and ask for referrals;
  Remind buyers before their insurance and fitness are due.
- **Sample business:** Old Harbour Auto Imports.
- **Good to know:** In Jamaica, used-car importers need Trade Board certification; buyer IDs and loan papers must be
  kept private.

Features:

- **Buyer enquiries in one place** (step 2): Walk-ins, calls and online enquiries, each with the car they want and their
  budget.
- **Stages from enquiry to hand-over** (step 2): Test drive, price agreed, loan and delivered, so no buyer is left
  waiting.
- **After-sale check-ins** (step 2): Follow-ups after the sale to see how the car is going and ask for referrals.
- **Salespeople see their own buyers** (step 3): Each salesperson sees only their buyers; the owner sees all.
- **Sales by salesperson** (step 4): Who closes the most deals and how fast, against their target each month.
- **Cars on the lot** (step 7, Listings and units): Each car with photos, price, mileage and chassis number, matched to
  waiting buyers.
- **Test drive bookings** (step 7, Appointments and bookings): Book test drives on a calendar, with the car ready and
  the salesperson told.
- **Loan and paperwork checklist** (step 7, Paperwork checklists): Bank or credit union loan, insurance, registration
  and fitness ticked off for each sale.
- **New arrivals to waiting buyers** (step 7, Listings and units): When a shipment lands, see every buyer who asked for
  that model.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): Open a buyer's WhatsApp in one tap to send photos of a car, then log 'coming
  Saturday to test drive'.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the follow-up after a test drive and the words that close
  the deal on price.
- **Departments and org chart** (step 3): Each salesperson sees only their own buyers; you can 'View as' anyone to check
  their follow-ups.
- **Photo to data** (step 6): Snap a buyer's business card and Conroy adds them as a lead with their phone and email.
- **Bank-style safety** (step 3): Buyer IDs and loan papers are protected by two-step sign-in and a log nobody can edit.

#### Jewellers and watch shops

For jewellery stores, goldsmiths and watch shops that sell, make to order and repair.

*Examples:* Jewellery store, Goldsmith, Watch shop, Custom ring maker, Jewellery repair counter, Bridal jewellery,
Costume jewellery shop.

- **Words:** clients (for customers) and orders (for deals).
- **Sales stages:** Enquiry → Design or quote → Deposit paid → Being made or fixed → Ready to collect; won:
  **Collected**; lost: **Did not go ahead**.
- **Extra details on each client:** Ring size · Metal they like · Stones they like · Birthday · Anniversary · Partner's
  name · Wish list · Repair details · Insured value.
- **Suggested follow-ups:** Call the partner three weeks before an anniversary; Tell the client the day a repair is
  ready; Invite clients for a cleaning and check every six months.
- **Sample business:** King Street Gold & Gems.
- **Good to know:** Large cash sales and buying gold can fall under anti-money-laundering rules; keep ID records and
  values private.

Features:

- **Client cards with sizes and wishes** (step 2): Ring size, metals, stones, wish list and important dates on every
  client.
- **Custom and repair stages** (step 2): From design or quote to deposit, making or fixing, ready and collected.
- **Clients ready for their next piece** (step 4): See good clients you haven't seen in a while.
- **Sales by staff member** (step 4): Who sells the most each month, against their target, and how fast they close.
- **Repair envelopes** (step 7, Requests and repairs): Item, damage noted at drop-off, photos, price and status for
  every repair.
- **Birthday and anniversary reminders** (step 7, Group messages and special dates): A reminder weeks before each date,
  so the partner hears from you first.
- **Wish list matches** (step 7, Listings and units): When a matching piece comes in, see every client who wished for
  it.
- **Appraisals and certificates** (step 7, Your trade's own records): Keep valuations and stone certificates with each
  piece.

Conroy extras:

- **Follow-ups that repeat** (step 2): Set a follow-up three weeks before each anniversary, and get a daily email of
  which partners to call.
- **One-tap call and WhatsApp** (step 2): Open his WhatsApp in one tap to send the ring from her wish list, then log his
  answer.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the anniversary message to the partner and the words that
  close a custom design.
- **Photo to data** (step 6): Snap a handwritten repair envelope and Conroy fills in the customer and the repair as a
  sale to confirm.
- **Bank-style safety** (step 3): Two-step sign-in and a log nobody can edit protect clients' addresses and what their
  pieces are worth.

#### Direct sellers and home-based reps

For people who sell a brand's products from home, by catalogue, parties, WhatsApp or door to door.

*Examples:* Beauty products rep, Health and wellness products rep, Kitchenware party seller, Perfume seller, Catalogue
seller, Clothing rep, Team leader with other sellers.

- **Words:** customers (for customers) and orders (for deals).
- **Sales stages:** New contact → Catalogue given → Order taken → Paid; won: **Delivered**; lost: **Not now**.
- **Extra details on each customer:** Products they use · Shade, size or scent · Usually reorders · Birthday · Might
  join as a seller · Hosted a party · Pays by.
- **Suggested follow-ups:** Refill reminder a week before the usual reorder; Thank-you message after each delivery;
  Birthday greeting with a small offer.
- **Sample business:** Beauty by Tasha, Mandeville.
- **Good to know:** Get each person's permission before sending them offers, and follow your brand's rules on what you
  can claim.

Features:

- **Customers and what they use** (step 2): Every customer with the products, shades and sizes they buy.
- **Orders with items** (step 2): Record each order line by line, so totals and reorders are right.
- **New sellers you are recruiting** (step 2): Tag people who might join as sellers and follow up with each, apart from
  your buyers.
- **Your own selling team** (step 3): Add the sellers you lead; each sees only their own customers.
- **Refill reminders** (step 4): Know when each customer's product is running out, from how often they usually buy.
- **Monthly sales report** (step 6): Ask 'What did I sell this month, and to whom?' and see your best products.
- **Home parties and hosts** (step 7, Events and tickets): Guests, orders and host rewards for each party.
- **Birthday greetings** (step 7, Group messages and special dates): A reminder before each customer's birthday, with a
  message ready to send.
- **New catalogue to the right customers** (step 7, Group messages and special dates): When a new catalogue or product
  lands, pick who buys that kind and message them together.
- **Samples and testers given** (step 7, Stock, batches and special orders): Which samples each customer tried, with a
  follow-up to ask how they liked them.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): Message a customer that her cream is due for a refill in one tap, and log her
  order.
- **Keep customers coming back** (step 4): Know who's due to reorder and who has gone quiet, without flipping through a
  notebook.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the refill reminder, the party invitation and the offer for
  new customers.
- **Digital first** (in Meet Conroy): Run everything from your phone: customers, orders and reminders, no computer
  needed.
- **Departments and org chart** (step 3): If you lead other sellers, each sees only their own customers and you can
  'View as' any of them.

#### Florists and gift baskets

For florists, gift basket makers and balloon shops serving birthdays, funerals, weddings and offices.

*Examples:* Flower shop, Gift basket maker, Balloon and gift shop, Wedding and event florist, Sympathy and funeral
flowers, Office and hotel arrangements, Flower delivery by order.

- **Words:** customers (for customers) and orders (for deals).
- **Sales stages:** New enquiry → Design and price sent → Paid or deposit → Being made; won: **Delivered**; lost:
  **Cancelled**.
- **Extra details on each customer:** Occasion · Occasion date · Delivery address · Card message · Flowers and colours
  liked · Recipient's phone · Weekly arrangement · Company account.
- **Suggested follow-ups:** Remind last year's Valentine's buyers three weeks before; Confirm tomorrow's office
  arrangements the afternoon before; Remind a customer a week before their partner's birthday.
- **Sample business:** Blossom and Bloom Florist, Mandeville.

Features:

- **Customers and who they send to** (step 2): Each customer with the people they send flowers to, the occasions and
  every order.
- **Orders with items** (step 2): Record each bouquet, basket and balloon order line by line, with the price.
- **Weekly office and hotel arrangements** (step 2): Offices and hotels with a weekly or monthly arrangement, as
  follow-ups that repeat.
- **Funeral-home and hotel accounts** (step 2): Funeral homes, churches and hotels that order often, with contacts and
  usual order.
- **Best sellers by month** (step 6): Ask 'Which arrangements sold most this month?', so you buy the right stems.
- **Occasion reminders** (step 7, Group messages and special dates): A reminder before each customer's Valentine's,
  Mother's Day, birthday or anniversary order.
- **Same-day delivery runs** (step 7, Deliveries and routes): Today's deliveries by area and time, with the card message
  and a photo at the door.
- **Holiday pre-orders with deposits** (step 7, Deposits and payment plans): Valentine's and Mother's Day pre-orders
  with deposits taken and balances due.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): Open the customer's WhatsApp in one tap to send a photo of the bouquet, then
  log that it was delivered.
- **Follow-ups that repeat** (step 2): A weekly follow-up repeats for each office arrangement, with a morning email of
  who to call.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the Valentine's pre-order message and the note that wins a
  hotel's weekly flowers.
- **Sell online through Whop** (in Meet Conroy): Sell bouquets, baskets and Mother's Day pre-orders online through Whop,
  with checkout shown as powered by Whop.
- **Keep customers coming back** (step 4): See customers who order for every birthday or holiday but haven't ordered
  this year, and remind them.

#### Cannabis dispensaries and herb houses

For licensed cannabis dispensaries, herb houses and therapeutic retail serving patients and visitors.

*Examples:* Licensed herb house, Therapeutic dispensary, Cannabis retail for visitors, Wellness and edibles shop,
Dispensary with consultations, Licensed grower selling to retailers.

- **Words:** customers (for customers) and orders (for deals).
- **Sales stages:** New enquiry → ID and permit checked → First purchase; won: **Regular customer**; lost: **Did not
  return**.
- **Extra details on each customer:** Age checked with ID · Permit or prescription · Permit expires · Visitor or local ·
  Products liked · OK to send offers · Loyalty points.
- **Suggested follow-ups:** Remind a customer a month before their permit ends; Thank first-time customers who agreed to
  messages; Check in each month with partner hotels and tour desks.
- **Sample business:** Green Leaf Herb House, Negril.
- **Good to know:** Needs a Cannabis Licensing Authority licence in Jamaica (or your country's licence); check ID and
  age, keep permit records, and only send offers to people who agreed.

Features:

- **Customer cards with permit status** (step 2): Each customer with ID check, permit or prescription status and what
  they buy.
- **Sales with items** (step 2): Record each sale line by line, so you know what each customer buys.
- **Hotel and tour partner contacts** (step 2): Hotels and tour desks that send visitors, with every call and visit.
- **Repeat buyers** (step 4): Customers due to buy again and those who have gone quiet.
- **Loyalty points** (step 7, Loyalty and gift cards): Points on every purchase and a reward at your target, seen at the
  counter.
- **Permit expiry warnings** (step 7, Policies, contracts and renewals): A warning when a customer's permit or
  prescription has run out.
- **Partner referrals** (step 7, Partners and commissions): Visitors sent by each hotel or tour desk, and any commission
  owed.
- **Product health details** (later): Dosing and health notes for patients need a licensed clinical system.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): WhatsApp a regular who agreed to offers that a new product is in, in one tap,
  and log their reply.
- **Keep customers coming back** (step 4): See regulars past their usual time between purchases, and invite back only
  those who agreed.
- **Bank-style safety** (step 3): Two-step sign-in and a log nobody can edit protect permit and ID records for
  inspections.
- **Made for your country** (step 1 and Meet Conroy): Your currency and time zone, with guidance on registering and on
  tax for a licensed business.

#### Higglers and informal importers

For higglers and informal commercial importers who buy abroad and sell to vendors and the public.

*Examples:* Informal commercial importer, Shopping trips to Miami, Buying trips to Panama or China, Market vendor
reselling goods, Barrel goods seller, Clothes and shoes higgler, Personal shopper for overseas goods.

- **Words:** customers (for customers) and orders (for deals).
- **Sales stages:** Asked for item → Deposit paid → Bought on trip → Arrived; won: **Collected and paid**; lost:
  **Cancelled**.
- **Extra details on each customer:** Item wanted · Size or colour · Price agreed · Deposit paid · Trip · Vendor buying
  in bulk · Collect from.
- **Suggested follow-ups:** Tell customers a week before each buying trip; Message customers the day their goods arrive;
  Remind customers to collect after five days.
- **Sample business:** Pauline's Trip Imports, Downtown Kingston.
- **Good to know:** Goods brought in to sell must be declared and duty paid at customs, and your business registered for
  tax.

Features:

- **Customers and what they asked for** (step 2): Each customer with the items, sizes and prices they asked for, and
  every message.
- **Pre-order stages** (step 2): Each order from asked for to deposit, bought, arrived and collected.
- **'Your item has landed' calls** (step 2): Call or WhatsApp in one tap when goods arrive, and log when they'll
  collect.
- **Vendor customers** (step 2): Market vendors who buy in bulk, with what they usually take.
- **Best customers and items** (step 6): Ask 'Which customers and items brought in the most this month?' and get the
  answer in seconds.
- **Pre-order list for each trip** (step 7, Stock, batches and special orders): Everything customers ordered for the
  next trip, by store, size and price.
- **Deposits and balances** (step 7, Deposits and payment plans): Deposits taken before the trip and balances due when
  goods arrive.
- **New stock to the right buyers** (step 7, Group messages and special dates): When the barrel lands, message everyone
  who buys that kind of item.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): WhatsApp 'your shoes have landed' in one tap, and log the day the customer
  will collect and pay.
- **Digital first** (in Meet Conroy): Run pre-orders, deposits and customers from your phone, with no shop to rent.
- **Sell online through Whop** (in Meet Conroy): Take pre-orders and deposits online through Whop before your trip, with
  checkout shown as powered by Whop.
- **Made for your country** (step 1 and Meet Conroy): Your currency and time zone, with guidance on registering and on
  customs duty and tax at home.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the 'going to Miami, place your orders' message and the
  reminder to collect.

#### Liquor and wine shops

For liquor stores, wine shops and bar suppliers selling by the bottle and by the case.

*Examples:* Liquor store, Wine shop, Bar and party supplies, Rum and spirits shop, Beer depot, Airport liquor counter.

- **Words:** customers (for customers) and orders (for deals).
- **Sales stages:** New enquiry → Price list sent → Order placed → Delivered or collected; won: **Paid**; lost: **Not
  going ahead**.
- **Extra details on each customer:** Customer type · Age checked with ID · Favourite drinks · Party date · Cases
  ordered · Trade account · Delivery address.
- **Suggested follow-ups:** Confirm party orders two days before delivery; Call bar accounts before their usual order
  day; Invite regulars to the next tasting a week before.
- **Sample business:** Cask and Cane Liquor Store, Mandeville.
- **Good to know:** Selling alcohol needs a spirit licence from the local authority (the municipal corporation in
  Jamaica); check age and ID, and never sell to minors.

Features:

- **Customers and what they drink** (step 2): Each customer with favourite drinks, events and every order.
- **Party and wedding case orders** (step 2): Case orders for parties and weddings, from price list to delivered and
  paid.
- **Bar and restaurant accounts** (step 2): Bars and restaurants that order weekly, with their usual list.
- **Due to reorder** (step 4): Bar accounts and regulars past their usual reorder time.
- **Party drinks calculator** (step 7, Quotes, prices and measurements): Work out cases and mixers from the guest count,
  with trade prices.
- **Tastings** (step 7, Events and tickets): Wine and rum tastings with sign-ups, who came and what they bought.
- **Loyalty points** (step 7, Loyalty and gift cards): Points on every purchase for regulars, seen at the counter.
- **Delivery runs** (step 7, Deliveries and routes): The day's case deliveries by area, with ID checked at the door.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): Open a party host's WhatsApp in one tap to send the case price list, and log
  the order and delivery day.
- **Keep customers coming back** (step 4): See bars and regulars who usually reorder each week but haven't, and call
  them first.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the wedding drinks offer and the Christmas case-deal
  message.
- **Follow-ups that repeat** (step 2): A weekly follow-up repeats for each bar account's order, with a morning email of
  who to call.

### Food and hospitality

Restaurants, cookshops, caterers, bakers, hotels, guesthouses and villas.

Industries: [Restaurants, bars and cafes](#restaurants-bars-and-cafes) · [Catering and food
trucks](#catering-and-food-trucks) · [Bakeries and cake makers](#bakeries-and-cake-makers) · [Hotels and
guesthouses](#hotels-and-guesthouses) · [Villas and short-term rentals](#villas-and-short-term-rentals)

#### Restaurants, bars and cafes

For restaurants, cook shops, jerk centres, bars, lounges and cafes that want regulars back.

*Examples:* Restaurant, Jerk centre, Cook shop, Bar and lounge, Cafe and coffee shop, Seafood spot, Sports bar, Juice
and smoothie bar.

- **Words:** guests (for customers) and bookings (for deals).
- **Sales stages:** New enquiry → Menu and price sent → Deposit paid → Confirmed; won: **Event done and paid**; lost:
  **Cancelled or lost**.
- **Extra details on each guest:** Birthday · Favourite dishes and drinks · Allergies or diet · Visits · Last visit ·
  Party size · Occasion · Company account · Heard about us from.
- **Suggested follow-ups:** Confirm a table or party booking the day before; Send a birthday offer one week before a
  regular's birthday; Check in with a regular who hasn't visited in 30 days.
- **Sample business:** Pimento Hill Grill and Bar.
- **Good to know:** Allergy notes are health details, so keep them only with the guest's agreement and share them only
  with the kitchen.

Features:

- **Guest list with favourites and allergies** (step 2): Every regular with birthday, favourite dishes, allergies and
  notes from each visit.
- **Party and group booking stages** (step 2): Track each party from enquiry to menu sent to deposit to the night
  itself.
- **Office and catering orders** (step 2): Offices that order lunch often, with their usual order and when they're due
  again.
- **Regulars who stopped coming** (step 4): See regulars who came every week but haven't been in for a month.
- **Table reservations** (step 7, Rooms, tables and seats): Book tables by date, time and party size, and see the
  night's bookings at a glance.
- **Set menus and party quotes** (step 7, Quotes, prices and measurements): Build a set menu priced per head for a
  party, with the deposit and final numbers.
- **Loyalty stamps and points** (step 7, Loyalty and gift cards): Every tenth meal or a points balance for each regular,
  seen when they pay.
- **Birthday month list** (step 7, Group messages and special dates): Guests with birthdays this month, ready for a
  treat offer.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): WhatsApp a guest to confirm Saturday's table for eight in one tap, and log who
  confirmed.
- **Keep customers coming back** (step 4): See regulars whose usual spend has stopped coming in, and send them a reason
  to return.
- **Photo to data** (step 6): Snap a handwritten party order and Conroy fills it in as a sale for you to confirm.
- **Ask in plain words** (step 6): Ask "Who are my top 20 regulars?" or "How many party bookings this month?" and get a
  plain answer.
- **Digital first** (in Meet Conroy): Take party orders on WhatsApp and keep every regular on your phone, instead of
  buying a booking system.

#### Catering and food trucks

For caterers, food trucks, office lunch delivery, meal plans and mobile bars.

*Examples:* Wedding and event caterer, Food truck, Office lunch delivery, Weekly meal plans, Mobile bar service, Pop-up
food stall, Canteen contractor, Party trays and platters, Home kitchen and lunch orders.

- **Words:** clients (for customers) and bookings (for deals).
- **Sales stages:** New enquiry → Tasting or menu sent → Quote sent → Deposit paid; won: **Catered and paid**; lost:
  **Lost or cancelled**.
- **Extra details on each client:** Event date · Number of guests · Venue and parish · Service style · Price per head ·
  Allergies and diet · Deposit paid · Final numbers due · Equipment needed.
- **Suggested follow-ups:** Ask for final guest numbers one week before the event; Remind the client of the balance
  three days before the event; Ask how it went and for a referral the day after.
- **Sample business:** Yard Taste Catering.
- **Good to know:** Allergy and diet notes are health details, so keep them private and share them only with the kitchen
  team.

Features:

- **Client records** (step 2): Every client with past events, menus chosen, guest counts and every call.
- **Booking stages** (step 2): Move each event from enquiry to tasting to deposit to the day, with value and date.
- **Repeat office orders** (step 2): Offices that order lunch every week, with their usual order and when it's due.
- **Best months and where bookings come from** (step 4): See which months bring the most sales, and where your booked
  events came from.
- **Menus and quotes per head** (step 7, Quotes, prices and measurements): Build a quote from your menu and guest count,
  with service charge and deposit.
- **Event and truck calendar** (step 7, Appointments and bookings): Every event, truck stop and delivery by date, so you
  never book two in one slot.
- **Final numbers and prep list** (step 7, Events and tickets): Chase final guest numbers, then list the food and
  equipment to prepare.
- **Where the truck parks** (step 7, Group messages and special dates): Where the food truck will be each day, to share
  with regulars and offices.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): Open a client's WhatsApp in one tap to send the menu and quote, then log what
  they thought of the tasting.
- **Follow-ups that repeat** (step 2): Follow-ups chase the deposit, then the final numbers a week out, then a thank-you
  the day after.
- **Photo to data** (step 6): Snap a handwritten catering order and Conroy fills it in for you to confirm.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the quote message and the follow-up that turns a tasting
  into a booked wedding.
- **QuickBooks Online** (step 5): Wedding deposits, office lunch invoices and balances kept in step with QuickBooks
  Online.

#### Bakeries and cake makers

For bakeries, home bakers, cake designers and pastry shops taking custom orders.

*Examples:* Bakery, Home cake maker, Wedding cake designer, Pastry and patty shop, Cupcake business, Bread for shops,
Christmas fruit cake orders.

- **Words:** customers (for customers) and orders (for deals).
- **Sales stages:** New enquiry → Design and price sent → Deposit paid → Baking; won: **Collected and paid**; lost:
  **Cancelled or lost**.
- **Extra details on each customer:** Pick-up or delivery date · Flavour and filling · Servings or tiers · Design and
  colours · Inspiration photo · Message on the cake · Allergies · Deposit paid · Occasion date.
- **Suggested follow-ups:** Confirm the design and take the deposit a week before the date; Tell the customer the cake
  is ready on pick-up morning; Remind them of the occasion a month before it comes round next year.
- **Sample business:** Sweetsop Cake Studio.
- **Good to know:** Food handlers need a permit, and allergy notes are health details, so keep them only with the
  customer's agreement.

Features:

- **Customer records** (step 2): Every customer with past orders, favourite flavours, occasions and every message.
- **Order stages** (step 2): Each custom order from enquiry to deposit to baking to pick-up, with price and date.
- **Standing orders from shops** (step 2): Shops and cafes that take bread or patties each week, with their usual order.
- **Busy seasons** (step 4): See which months sell most: Christmas, Mother's Day, graduation.
- **Baking calendar** (step 7, Projects and progress): Every cake due each day, so you never take more orders than you
  can bake.
- **Custom cake order card** (step 7, Projects and progress): Flavour, tiers, colours, message and inspiration photo on
  one order.
- **Deposit and balance** (step 7, Deposits and payment plans): Deposit taken, balance due at pick-up, and who still
  owes.
- **Next year's occasion reminder** (step 7, Group messages and special dates): A reminder a few weeks before each
  customer's birthday or anniversary comes round.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): Open the customer's WhatsApp in one tap to send a photo of the cake, and log
  when they'll collect.
- **Photo to data** (step 6): Snap a handwritten cake order and Conroy fills in the customer and the cake as a sale for
  you to confirm.
- **Follow-ups that repeat** (step 2): A follow-up dated a month before each customer's birthday or anniversary, so the
  next cake comes from you.
- **Sell online through Whop** (in Meet Conroy): Take Christmas cake pre-orders and deposits online through Whop, with
  checkout shown as powered by Whop.
- **Digital first** (in Meet Conroy): Run orders from your phone and send cake photos on WhatsApp, so a home baker can
  start without a shop.

#### Hotels and guesthouses

For small hotels, guesthouses, inns, bed and breakfasts, eco-lodges and hostels.

*Examples:* Boutique hotel, Guesthouse, Bed and breakfast, Inn, Hostel, Eco-lodge, Small resort, Apartment hotel.

- **Words:** guests (for customers) and bookings (for deals).
- **Sales stages:** New enquiry → Rates sent → Deposit paid → Confirmed → Checked in; won: **Stayed and paid**; lost:
  **Cancelled or lost**.
- **Extra details on each guest:** Arrival date · Number of nights · Number of guests · Room type wanted · Booked
  through · Special requests · Flight and arrival time · Home country · Birthday or anniversary · Company or group.
- **Suggested follow-ups:** Message the guest three days before arrival to confirm their time and requests; Thank the
  guest the day after check-out and ask for a review; Invite last year's guests back two months before their usual
  season.
- **Sample business:** Blue Mahoe Guest House.
- **Good to know:** Hotels and guest houses in Jamaica need a tourism licence, and guests' passport and contact details
  must be kept private under data protection law.

Features:

- **Guest records with stay history** (step 2): Every guest with past stays, rooms, spending, requests and every call or
  message.
- **Booking stages from enquiry to check-out** (step 2): Move each booking from enquiry to deposit to confirmed, with
  its value and arrival date.
- **Guests who haven't come back** (step 4): See past guests who usually return each year but haven't booked again.
- **Where your bookings come from** (step 4): See which brings the most stays: direct, travel agents, booking websites
  or walk-ins.
- **Rooms and nights calendar** (step 7, Rooms, tables and seats): See which rooms are taken each night and add a
  booking without booking a room twice.
- **Before-arrival and after-stay messages** (step 7, Group messages and special dates): Ask for arrival time and
  requests before they come, and thank them after they leave.
- **Deposits and balances due** (step 7, Deposits and payment plans): Each booking's deposit, what's paid and what's
  left, with a reminder before arrival.
- **Group and company bookings** (step 7, Rooms, tables and seats): Weddings, sports teams and companies with many
  rooms, one contact and one bill.
- **Travel agent and booking-site commissions** (step 7, Partners and commissions): Commission owed on each stay booked
  through a travel agent or a booking website.
- **Booking-site calendars kept in step** (later): Keeping booking websites' calendars in step with your rooms is not
  part of this build.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): WhatsApp a guest the directions and check-in time in one tap, then log what
  time they'll arrive.
- **Photo to data** (step 6): Snap a guest's registration card and Conroy fills in their name, phone and email for you
  to confirm.
- **Keep customers coming back** (step 4): See guests who came every winter but haven't booked this year, and invite
  them back before they go elsewhere.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the welcome-back offer for past guests and the reply that
  turns a rate question into a booking.
- **Made for your country** (step 1 and Meet Conroy): Room rates in your currency and time zone, with guidance on
  registering and on tax, such as GCT in Jamaica.

#### Villas and short-term rentals

For villa owners and managers, holiday homes and hosts of short-stay apartments and rooms.

*Examples:* Villa with cook and housekeeper, Villa management company, Holiday apartment, Short-stay room host, Beach
cottage, Townhouse rented by the night, Long stays for visitors from abroad.

- **Words:** guests (for customers) and bookings (for deals).
- **Sales stages:** New enquiry → Quote sent → Deposit paid → Balance paid; won: **Stay complete**; lost: **Cancelled or
  lost**.
- **Extra details on each guest:** Villa or unit · Check-in date · Check-out date · Number of guests · Security deposit
  · Booked through · Extras wanted · Celebration · Property owner.
- **Suggested follow-ups:** Ask for the balance 30 days before arrival; Send directions and check-in details two days
  before arrival; Return the security deposit and ask for a review three days after check-out.
- **Sample business:** Seagrape Villas Negril.
- **Good to know:** Holiday homes rented to visitors in Jamaica need a tourism licence, and guests who booked through a
  booking website should only get offers if they agreed.

Features:

- **Guest records with past stays** (step 2): Every guest with their stays, villa, group size, extras and every message.
- **Booking stages** (step 2): Move each booking from enquiry to quote to deposit to balance paid, with dates and value.
- **Past guests to invite back** (step 4): Guests who booked direct before and the dates they like, to invite back.
- **Calendar for each villa** (step 7, Rooms, tables and seats): Each villa's booked nights in one view, so no night is
  promised twice.
- **Deposit, balance and security deposit** (step 7, Deposits and payment plans): What each guest paid, what's due
  before arrival, and the security deposit to return.
- **Arrival details and house rules** (step 7, Group messages and special dates): Send directions, check-in time, Wi-Fi
  and house rules before each stay.
- **Cleaning and staff schedule** (step 7, Staff, volunteers and shifts): Who cleans, cooks and greets for each stay,
  set from the check-in and check-out dates.
- **Owner statements** (step 7, Partners and commissions): For managers: each owner's rent or bookings, money in, costs
  and what they are owed.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): WhatsApp the guest the directions and check-in time in one tap, then log when
  they arrived.
- **Follow-ups that repeat** (step 2): Follow-ups for the balance 30 days out, the cleaning before arrival and the
  deposit return after.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the reply to a villa enquiry and the offer that wins a
  direct booking from a past guest.
- **Sell online through Whop** (in Meet Conroy): Take villa bookings and deposits online through Whop, with checkout
  shown as powered by Whop.
- **Departments and org chart** (step 3): Each staff member sees only the guests given to them, while the owner can
  "View as" anyone.

### Beauty, fitness and pet care

Salons, barbers, nails, spas, makeup, tattoo, gyms, trainers and pet grooming.

Industries: [Hair salons and barbershops](#hair-salons-and-barbershops) · [Nails, lashes and
brows](#nails-lashes-and-brows) · [Spas and massage](#spas-and-massage) · [Makeup artists and bridal
beauty](#makeup-artists-and-bridal-beauty) · [Aesthetic and skin clinics](#aesthetic-and-skin-clinics) · [Tattoo and
piercing studios](#tattoo-and-piercing-studios) · [Gyms and fitness studios](#gyms-and-fitness-studios) · [Personal
trainers and yoga](#personal-trainers-and-yoga) · [Pet grooming and boarding](#pet-grooming-and-boarding)

#### Hair salons and barbershops

For hair salons, barbers, braiders and loc studios with regulars who come back every few weeks.

*Examples:* Hair salon, Barbershop, Braiding studio, Loc studio, Natural hair salon, Wigs and hair extensions, Mobile
hairstylist, Kids' cuts.

- **Words:** clients (for customers) and bookings (for deals).
- **Sales stages:** New enquiry → Consultation → Booked → Deposit paid; won: **Done and rebooked**; lost: **Did not
  book**.
- **Extra details on each client:** Usual stylist or barber · Hair type · Colour formula · Sensitive scalp or allergies
  · Visits every · Birthday · Products they use · Missed bookings.
- **Suggested follow-ups:** Remind the client when she's due back, based on her usual visit gap; Birthday greeting with
  a small treat the week before; Message regulars who haven't been in for two months.
- **Sample business:** Crown and Glory Hair Studio Half Way Tree.
- **Good to know:** In Jamaica barbers, hairdressers and salons need a licence from the parish municipal corporation
  after a public health inspection.

Features:

- **Client cards with style history** (step 2): Each client's stylist, formula, past styles and every message.
- **Rebook follow-ups** (step 2): A follow-up dated for when each regular is due back, set again after each visit.
- **Product sales by client** (step 2): What each client bought, so you know when to offer a refill.
- **Each stylist's own book** (step 3): Stylists see their own clients; the owner sees everyone and the takings.
- **Regulars who stopped coming** (step 4): Clients past their usual visit time, with how many days late, so you can
  invite them back.
- **Booking calendar with walk-ins** (step 7, Appointments and bookings): Booked clients and the walk-in queue on one
  screen, with reminders.
- **Deposits for long services** (step 7, Appointments and bookings): Deposits to hold braids, colour and extensions,
  kept against the booking.
- **Loyalty and referral rewards** (step 7, Loyalty and gift cards): A reward after every 10 visits and for each friend
  they bring.
- **Chair rent for booth renters** (step 7, Deposits and payment plans): Weekly chair rent owed and paid by each renter.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): Send a regular a one-tap WhatsApp when she's due for her retouch, and log her
  new booking.
- **Photo to data** (step 6): Snap a new client's filled-in contact card and Conroy adds her as a customer for you to
  confirm.
- **Keep customers coming back** (step 4): See which regulars are At risk or Lapsed, so you call before they try the
  salon down the road.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the 'we miss you' message and the offer for a client's next
  colour.
- **Sell online through Whop** (in Meet Conroy): Sell hair products and gift vouchers you honour by hand online through
  Whop, with checkout shown as powered by Whop.

#### Nails, lashes and brows

For nail techs, lash artists, brow studios and waxing bars with fills every two to three weeks.

*Examples:* Nail salon, Nail tech at home, Lash studio, Brow and threading bar, Waxing studio, Microblading, Pedicure
spa, Mobile nail service.

- **Words:** clients (for customers) and bookings (for deals).
- **Sales stages:** New enquiry → Patch test done → Booked → Deposit paid; won: **Done and rebooked**; lost: **Did not
  book**.
- **Extra details on each client:** Usual tech · Lash map · Nail set · Patch test date · Reactions to note · Fill every
  · Consent form signed · Deposit held.
- **Suggested follow-ups:** Fill reminder two weeks after each set; Microblading touch-up reminder at six weeks; Message
  clients who haven't booked in six weeks.
- **Sample business:** Glam Lashes and Nails Ocho Rios.
- **Good to know:** Beauty services in Jamaica need a parish licence and public health inspection; keep patch test and
  consent records for lash, tint and microblading work.

Features:

- **Client cards with set details** (step 2): Each client's lash map, nail set and colours, so any tech can match them.
- **Fill follow-ups** (step 2): A follow-up dated for when each client's fill is due, set again after each visit.
- **Clients who stopped coming** (step 4): Clients past their usual fill time, so you can invite them back.
- **Patch tests and consent forms** (step 7, Forms, consent and waivers): Patch test dates and signed consent before
  lash, tint and microblading work.
- **Deposits to hold full sets** (step 7, Appointments and bookings): A deposit for full sets and microblading, kept
  against the booking.
- **Online booking by service** (step 7, Appointments and bookings): Clients book a full set, fill or removal, each with
  the right length of time.
- **Microblading touch-ups** (step 7, Appointments and bookings): Book the touch-up six to eight weeks after the first
  session.
- **Loyalty card** (step 7, Loyalty and gift cards): A reward after every 10 fills or sets.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): Open her WhatsApp in one tap when her fill is due, then log the booking she
  makes.
- **Photo to data** (step 6): Snap a paper consent form and Conroy fills in her details for you to confirm.
- **Digital first** (in Meet Conroy): Run your clients and follow-ups from your phone at the nail table, with no extra
  computer to buy.
- **Sell online through Whop** (in Meet Conroy): Sell press-ons, aftercare kits and gift vouchers you honour by hand
  through Whop, checkout shown as powered by Whop.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the 'time for your fill' message and a birthday offer for a
  full set.

#### Spas and massage

For day spas, massage therapists, hotel spas and wellness centres.

*Examples:* Day spa, Massage therapist, Hotel and resort spa, Facial and skin studio, Couples' spa, Mobile massage,
Sauna and steam room, Wellness retreat.

- **Words:** guests (for customers) and bookings (for deals).
- **Sales stages:** New enquiry → Intake form done → Booked → Deposit paid; won: **Visited and rebooked**; lost: **Did
  not book**.
- **Extra details on each guest:** Pressure preferred · Areas to avoid · Health note on form · Preferred therapist ·
  Package sessions left · Membership · Birthday · Staying at.
- **Suggested follow-ups:** Rebook monthly regulars four weeks after their last visit; Remind members a week before
  their membership renews; Thank first-time guests the next day with an offer to come back.
- **Sample business:** Blue Mountain Day Spa.
- **Good to know:** Keep guests' health forms private, and check your parish licence and public health rules for spa and
  beauty services.

Features:

- **Guest cards with preferences** (step 2): Pressure, preferred therapist, oils and past treatments for every guest.
- **Rebook follow-ups** (step 2): A repeating follow-up for monthly regulars, in each therapist's morning email.
- **Guests who stopped coming** (step 4): Regulars past their usual visit, with how many days late, so you can invite
  them back.
- **Intake forms on the phone** (step 7, Forms, consent and waivers): Guests give their details and sign consent on the
  phone before they arrive.
- **Packages and memberships** (step 7, Memberships and packages): Sell packs of massages and monthly memberships, and
  see what's left.
- **Gift cards** (step 7, Loyalty and gift cards): Sell gift cards and see what's been used and what's left on each.
- **Room and therapist calendar** (step 7, Appointments and bookings): Book rooms, couples' suites and therapists
  together, with reminders.
- **Hotel and tour partners** (step 7, Partners and commissions): Hotels, villas and tour desks that send guests, and
  what each is owed.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): WhatsApp a regular that her monthly massage is due in one tap, and log her
  booking.
- **Sell online through Whop** (in Meet Conroy): Sell gift cards and massage packages online through Whop, with checkout
  shown as powered by Whop.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the Mother's Day gift card offer and the follow-up for a
  first-time guest.
- **Keep customers coming back** (step 4): See members whose usual monthly payment hasn't come in, so you call before
  they lapse.
- **Your own brand** (built in step 1): Your spa's logo and colour on your printed price lists and quotes, and on your
  team's sign-in page.

#### Makeup artists and bridal beauty

For makeup artists working for themselves, bridal hair and makeup teams, and photoshoot artists.

*Examples:* Self-employed makeup artist, Bridal hair and makeup team, Photoshoot and film makeup, Prom and graduation
glam, Makeup classes, Mobile glam team.

- **Words:** clients (for customers) and events (for deals).
- **Sales stages:** New enquiry → Quote sent → Trial booked → Contract and deposit; won: **Event done**; lost: **Did not
  book**.
- **Extra details on each client:** Event date · Event type · Location · Number of faces · Ready by · Travel fee ·
  Balance due · Skin type and shade.
- **Suggested follow-ups:** Follow up three days after sending a quote; Remind the bride to book her trial two months
  before the wedding; Remind the client of the balance a week before the event.
- **Sample business:** Island Glam Bridal Beauty.

Features:

- **Enquiries with dates and places** (step 2): Each enquiry with the event date, place, number of faces and every
  message.
- **Quotes in sales stages** (step 2): Each event from quote to trial to deposit to done.
- **Quote follow-ups** (step 2): A follow-up for every quote sent, in your morning email.
- **Trial linked to the big day** (step 7, Appointments and bookings): The trial and the wedding on one client card,
  each with its own time.
- **Bridal party list and prices** (step 7, Quotes, prices and measurements): Each person in the party with their
  service and price.
- **Deposits and balances** (step 7, Deposits and payment plans): Hold the date when the deposit is paid, and chase the
  balance before the day.
- **Day-of timeline** (step 7, Events and tickets): Who sits in the chair when, so everyone is ready on time.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): Open the bride's WhatsApp in one tap to send her trial photos, and log the
  look she chose.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the quote, the follow-up and the words that get the deposit
  paid.
- **Sell online through Whop** (in Meet Conroy): Take deposits and sell makeup classes online through Whop, with
  checkout shown as powered by Whop.
- **Digital first** (in Meet Conroy): Run your enquiries and follow-ups from your phone on the go, with no office or
  computer to buy.

#### Aesthetic and skin clinics

For aesthetic doctors, nurse injectors, skin clinics and laser studios.

*Examples:* Aesthetic clinic, Nurse injector, Skin and acne clinic, Laser hair removal, Body contouring, Skin doctor's
practice, Teeth whitening studio, Cosmetic surgery office.

- **Words:** clients (for customers) and treatments (for deals).
- **Sales stages:** New enquiry → Consultation booked → Consultation done → Treatment booked; won: **Treated and
  rebooked**; lost: **Did not go ahead**.
- **Extra details on each client:** Treatments of interest · Last treatment · Top-up due · Consultation quote · Consent
  signed · Skin type · Package sessions left · How they found us.
- **Suggested follow-ups:** Follow up three days after a consultation that didn't book; Top-up reminder 12 weeks after
  an injectable treatment; Check on the client the day after a treatment.
- **Sample business:** Radiance Skin and Aesthetics Kingston.
- **Good to know:** Injections and medical lasers must be done by licensed medical staff, and client photos and
  treatment details are sensitive health data.

Features:

- **Consultation follow-ups** (step 2): Clients who said 'let me think about it' get a follow-up, not silence.
- **Treatments in sales stages** (step 2): Each consultation and quote from enquiry to booked to treated.
- **Top-up recall** (step 2): A follow-up dated for each client's top-up, such as three months after injectables, set at
  each visit.
- **Consultations that didn't book** (step 4): Quotes given but not booked, with the value waiting.
- **Consent forms before treatment** (step 7, Forms, consent and waivers): Clients sign consent on their phone before
  each treatment.
- **Packages and skin plans** (step 7, Memberships and packages): Laser courses and monthly skin plans, with sessions
  left.
- **Online booking with deposits** (step 7, Appointments and bookings): Clients book a consultation online and pay a
  deposit to hold it.
- **Before-and-after photos** (later): Clinical photos need a secure records system and the client's written consent.
- **Product batch per client** (later): Which product batch was used on whom belongs in a clinical records system.

Conroy extras:

- **Conroy the salesperson** (in Meet Conroy): Conroy writes the follow-up for a client who wanted time to think, and a
  fair package offer.
- **Follow-ups that repeat** (step 2): A follow-up dated for each top-up, with a morning email of who to call, so no
  client drifts away.
- **One-tap call and WhatsApp** (step 2): WhatsApp a client that her top-up is due in one tap, then log her booking.
- **Bank-style safety** (step 3): Two-step sign-in and a log nobody can edit protect every client file.
- **Sell online through Whop** (in Meet Conroy): Sell skincare and laser packages online through Whop, with checkout
  shown as powered by Whop.

#### Tattoo and piercing studios

For tattoo artists, piercing studios and permanent makeup artists who book by consultation.

*Examples:* Tattoo studio, Independent tattoo artist, Piercing studio, Cover-up specialist, Guest artist spots,
Permanent makeup.

- **Words:** clients (for customers) and bookings (for deals).
- **Sales stages:** New enquiry → Consultation → Design approved → Deposit paid; won: **Session done**; lost: **Did not
  book**.
- **Extra details on each client:** Artist · Idea and placement · Size · Quote · Deposit paid · Age checked with ID ·
  Sessions needed · Reference photos.
- **Suggested follow-ups:** Send aftercare tips the day after a session; Offer a touch-up four weeks after the session;
  Follow up a week after a consultation with no deposit.
- **Sample business:** Ink Island Tattoo Studio Negril.
- **Good to know:** Check your local health rules for tattoo and piercing studios, and check ID and age before working
  on anyone.

Features:

- **Enquiries with ideas** (step 2): Each enquiry with the idea, placement, size and every message.
- **Consultation to session** (step 2): Follow each piece from consultation to design approved to deposit to session.
- **Each artist's own clients** (step 3): Artists see their own clients; the owner sees everything.
- **Deposits and quotes** (step 7, Deposits and payment plans): Deposits held against each booking, with what's left to
  pay.
- **Consent forms and ID check** (step 7, Forms, consent and waivers): Signed consent on the phone and a note that ID
  was checked.
- **Aftercare and touch-ups** (step 7, Group messages and special dates): Aftercare tips after each session and a
  touch-up booked four to six weeks later.
- **Waitlist for busy artists** (step 7, Appointments and bookings): A waitlist for each artist, with cancelled slots
  offered first.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): Open the client's WhatsApp in one tap to send the design sketch, and log
  whether they approved it.
- **Departments and org chart** (step 3): Each artist sees only the clients given to them; the owner can 'View as'
  anyone.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the follow-up for an enquiry that never paid the deposit.
- **Sell online through Whop** (in Meet Conroy): Take deposits and sell aftercare and gift vouchers you honour by hand
  through Whop, checkout shown as powered by Whop.

#### Gyms and fitness studios

For gyms, group class studios, bootcamps, spin, dance fitness and martial arts schools.

*Examples:* Gym, Group fitness studio, Bootcamp, Spin studio, Dance fitness, Martial arts school, Swim school, Pilates
studio.

- **Words:** members (for customers) and memberships (for deals).
- **Sales stages:** New enquiry → Tour or trial booked → Trial class done → Offer made; won: **Joined**; lost: **Did not
  join**.
- **Extra details on each member:** Plan · Joined on · Renewal date · Last visit · Goal · Paid up to · How they found us
  · Membership on pause.
- **Suggested follow-ups:** Call trial guests the day after their first class; Check in with members who haven't visited
  in three weeks; Remind members a week before their membership renews.
- **Sample business:** Iron Lion Fitness Portmore.
- **Good to know:** Health questions and injuries are sensitive data; keep signed waivers safe.

Features:

- **Enquiries to members** (step 2): Every enquiry from tour to trial class to joined, with follow-ups.
- **Trial follow-ups** (step 2): Calls before and after each trial class, in the sales staff's morning email.
- **Members drifting away** (step 4): Members whose monthly payment hasn't come in their usual time, before they cancel.
- **Payments and balances** (step 5): Who is behind on payments, kept in step with QuickBooks Online.
- **Check-in at the door** (step 7, Memberships and packages): Members check in by phone or name, so you see who is
  coming.
- **Class timetable and bookings** (step 7, Classes and enrolment): Book classes with space limits and a waitlist.
- **Pauses and class packs** (step 7, Memberships and packages): Pause a membership for travel or injury, and track
  classes left on a pack.
- **Bring-a-friend rewards** (step 7, Loyalty and gift cards): A reward for members who bring a friend who joins.
- **Sign-up forms and waivers** (step 7, Forms, consent and waivers): New members fill in their details and sign the
  membership terms and waiver on their phone.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): One-tap WhatsApp to a trial guest the evening after class, then log whether
  they joined.
- **Keep customers coming back** (step 4): See members whose monthly payment hasn't come in their usual time, so a
  trainer calls before they cancel.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the 'last day of your trial' offer and the January comeback
  message.
- **Ask in plain words** (step 6): Ask 'Which leads came from Instagram this month?' or 'Whose follow-ups are due
  today?'.
- **Sell online through Whop** (in Meet Conroy): Sell memberships, class packs and day passes online through Whop, with
  checkout shown as powered by Whop.

#### Personal trainers and yoga

For personal trainers, online coaches, yoga and Pilates teachers working alone or in a small studio.

*Examples:* Personal trainer, Online fitness coach, Yoga teacher, Yoga studio, Pilates instructor, Running coach,
Fitness for seniors, Office wellness classes.

- **Words:** clients (for customers) and packages (for deals).
- **Sales stages:** New enquiry → Consultation booked → Assessment done → Package bought; won: **Renewed**; lost: **Did
  not start**.
- **Extra details on each client:** Goal · Package · Sessions left · Package ends · Starting measurements · Injuries or
  limits · Waiver signed · Trains at.
- **Suggested follow-ups:** Talk about renewing when three sessions are left; Check in on new clients on day 3, 7 and
  14; Message clients who missed two sessions in a row.
- **Sample business:** Yard Fit Personal Training.
- **Good to know:** Clients' health questions and injuries are sensitive data, so keep them private, and keep signed
  waivers safe.

Features:

- **Client records and goals** (step 2): Each client's goal, starting point, sessions and every message in one place.
- **Consultation to package bought** (step 2): Follow each enquiry from consultation to assessment to package bought.
- **Check-ins on day 3, 7 and 14** (step 2): Follow-ups in the first two weeks, when new clients most often stop.
- **Clients going quiet** (step 4): Clients who haven't bought a new package in their usual time, sorted by how long.
- **Session packs and class passes** (step 7, Memberships and packages): Sell 10-session packs, monthly plans and class
  passes, and see what's left.
- **Renewal alerts** (step 7, Memberships and packages): A nudge when a client has three sessions or two weeks left.
- **Progress check-ins** (step 7, Your trade's own records): Weight, measurements and photos each month, so clients see
  their progress.
- **Workshops, retreats and teacher training** (step 7, Events and tickets): Sign-ups, deposits and payment plans for
  retreats and teacher training.
- **Waivers before the first session** (step 7, Forms, consent and waivers): Clients sign a waiver on their phone before
  training starts.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): One-tap WhatsApp check-in on day 3, 7 and 14, then log how the client is
  doing.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the renewal message when three sessions are left, and the
  offer that wins it.
- **Sell online through Whop** (in Meet Conroy): Sell session packs, online programmes and retreat spots through Whop,
  with checkout shown as powered by Whop.
- **Digital first** (in Meet Conroy): Run clients, check-ins and follow-ups from your phone between sessions, with no
  laptop needed.
- **Ask in plain words** (step 6): Ask 'What did I sell this month?' or 'Which clients are due to rebuy?' and get the
  list.

#### Pet grooming and boarding

For groomers, mobile grooming vans, kennels, doggy daycare and pet sitters.

*Examples:* Dog grooming salon, Mobile grooming van, Boarding kennel, Doggy daycare, Cat boarding, Pet sitter and dog
walker, Dog training school, Pet shop with grooming.

- **Words:** pet owners (for customers) and bookings (for deals).
- **Sales stages:** New enquiry → Shots checked → Booked → Deposit paid; won: **Done and collected**; lost: **Did not
  book**.
- **Extra details on each pet owner:** Pets · Shots expire · Temperament · Usual groom · Groom every · Feeding and
  medicine notes · Vet's number · Daycare days left.
- **Suggested follow-ups:** Rebook the next groom six weeks after the last; Remind owners to bring current shot cards
  before a stay; Remind owners about holiday boarding a month before Christmas.
- **Sample business:** Pampered Paws Grooming Kingston.
- **Good to know:** Ask for proof of each pet's vaccinations before boarding or daycare, and keep it on file.

Features:

- **Owner and pet records** (step 2): Each owner with notes on their pets and every call.
- **Rebooking follow-ups** (step 2): A follow-up dated for when each pet is due back, set again after each groom.
- **Pets overdue for a groom** (step 4): Regulars past their usual time, so you can invite them back.
- **Shot expiry check** (step 7, Policies, contracts and renewals): A warning before a booking if the pet's shots have
  run out.
- **Kennel and daycare bookings** (step 7, Rooms, tables and seats): Book runs and play groups by size, with space left
  each day.
- **Daily photo report cards** (step 7, Group messages and special dates): Send owners a photo and a note on how their
  pet's day went.
- **Daycare packs and deposits** (step 7, Memberships and packages): Sell packs of daycare days, take deposits, and see
  what's left.
- **Mobile grooming routes** (step 7, Deliveries and routes): Plan the van's stops by area and send each owner your
  arrival time.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): Open the owner's WhatsApp in one tap to send a photo of the freshly groomed
  dog, and log the next groom date.
- **Follow-ups that repeat** (step 2): A next-groom follow-up is set after each visit, and you get a morning email of
  who to call.
- **Digital first** (in Meet Conroy): Run owners, pets' notes and follow-ups from your phone, with no front-desk
  computer to buy.
- **Sell online through Whop** (in Meet Conroy): Sell daycare packs, shampoo and treats online through Whop, with
  checkout shown as powered by Whop.
- **Keep customers coming back** (step 4): See which regular pets are At risk or Lapsed before their owners try another
  groomer.

### Home and trade services

Plumbers, electricians, cleaners, mechanics, solar, laundry, water delivery and waste.

Industries: [Water, ice and gas delivery](#water-ice-and-gas-delivery) · [Plumbing, electrical and AC
services](#plumbing-electrical-and-ac-services) · [Cleaning services](#cleaning-services) · [Mechanics, auto repair and
detailing](#mechanics-auto-repair-and-detailing) · [Landscaping and gardening](#landscaping-and-gardening) · [Appliance
repair](#appliance-repair) · [Solar sellers and installers](#solar-sellers-and-installers) · [Pest
control](#pest-control) · [Pools, water tanks and pumps](#pools-water-tanks-and-pumps) · [Security guards and alarm
companies](#security-guards-and-alarm-companies) · [Moving and storage](#moving-and-storage) · [Laundry and dry
cleaning](#laundry-and-dry-cleaning) · [Waste collection, recycling and scrap](#waste-collection-recycling-and-scrap) ·
[Fire safety and equipment servicing](#fire-safety-and-equipment-servicing)

#### Water, ice and gas delivery

For businesses that deliver bottled water, ice, cooking gas or truck water on a regular round.

*Examples:* Bottled water delivery, Ice supplier, Cooking gas delivery, Water truck service, Water purification plant,
Office water cooler supplier, Ice for events.

- **Words:** customers (for customers) and orders (for deals).
- **Sales stages:** New enquiry → Price given → First delivery; won: **Regular delivery**; lost: **Stopped or lost**.
- **Extra details on each customer:** Delivery address · Route or area · Delivery day · How often · Bottles or cylinders
  held · Deposit paid · Customer type · Gate and access notes.
- **Suggested follow-ups:** Ask regular customers the day before their delivery; Call customers who missed their usual
  order; Remind customers to put out empty bottles or cylinders.
- **Sample business:** Clear Spring Water & Ice, Morant Bay.
- **Good to know:** Drinking water and cooking gas sellers need health and safety approvals; Conroy keeps records but
  not those licences.

Features:

- **Customers by route and day** (step 2): Every home and office tagged with their route and delivery day.
- **Regular delivery follow-ups** (step 2): Weekly or monthly repeats, so every customer is called or visited on time.
- **Orders with items** (step 2): Record each delivery: bottles, bags of ice or cylinders, and the price.
- **Drivers see their own list** (step 3): Each driver sees only the customers on their list.
- **Due for a refill** (step 4): From each customer's usual gap, see who will run out this week.
- **Sales by driver** (step 4): Which drivers bring in the most, month by month, against their targets.
- **Bottle and cylinder deposits** (step 7, Deposits and payment plans): Who holds how many empties and what deposit
  they paid.
- **Delivery routes** (step 7, Deliveries and routes): Today's stops in order for each driver, with gate notes.
- **Proof of delivery and empties** (step 7, Deliveries and routes): A photo or signature at each drop, with empties
  collected and cash taken.

Conroy extras:

- **Follow-ups that repeat** (step 2): A weekly repeat for each customer's delivery day, and a morning email listing
  today's drops.
- **One-tap call and WhatsApp** (step 2): Ask 'Same as usual this week?' by WhatsApp in one tap and log the answer for
  the driver.
- **Photo to data** (step 6): Snap a signed delivery slip and Conroy fills in the order for you to confirm.
- **Keep customers coming back** (step 4): See customers who usually order every two weeks but haven't called.
- **Departments and org chart** (step 3): Each driver sees only the customers on their list; the owner can 'View as' any
  driver to check their day.

#### Plumbing, electrical and AC services

For plumbers, electricians, AC and refrigeration technicians and handymen, for homes and businesses.

*Examples:* Plumber, Electrician, AC installation and service, Refrigeration technician, Water heater installer,
Handyman, Generator service, Building maintenance contractor.

- **Words:** customers (for customers) and jobs (for deals).
- **Sales stages:** New call → Visit booked → Quote sent → Quote accepted; won: **Job done and paid**; lost: **Lost**.
- **Extra details on each customer:** Service address · Type of work · Urgent · Equipment brand and model · Serial
  number · Installed on · Warranty ends · Last service date · Gate code or access notes · Home or business.
- **Suggested follow-ups:** Remind the customer the day before the visit; Follow up on a quote three days after sending
  it; Remind AC customers when their cleaning or service is due.
- **Sample business:** Coolbreeze Electrical, Plumbing & AC.
- **Good to know:** Electrical work must be done by a licensed electrician and passed by a licensed inspector before the
  power company connects supply (JPS in Jamaica).

Features:

- **Customer and job history** (step 2): Every visit, quote and call for a customer in one place, before you knock.
- **Quote follow-ups** (step 2): A follow-up for each quote, and a reminder email each morning of who to call.
- **Repeat service follow-ups** (step 2): Monthly AC cleaning for offices set as a follow-up that repeats on its own.
- **Customers who stopped calling** (step 4): See regular customers who haven't booked in a long time and win them back.
- **Equipment at each address** (step 7, Equipment and warranties): Each AC unit, water heater or panel with brand,
  model, serial, install date and warranty.
- **Job calendar for each technician** (step 7, Jobs and site visits): Book visits by technician and area so nobody
  crosses town twice.
- **Yearly service plans** (step 7, Memberships and packages): Service plans with visits included; see who is due and
  whose plan needs renewing.
- **Job sheet with photos and sign-off** (step 7, Jobs and site visits): Note parts used, take before and after photos,
  and get the customer's sign-off.
- **Certificates on file** (step 7, Paperwork checklists): Keep electrical work and inspection certificates with the
  job, ready for the power company.
- **Quotes with parts and labour** (step 7, Quotes, prices and measurements): Build a quote from parts and labour at
  your prices, and send it the same day.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): Send "On my way" by WhatsApp in one tap, then log what was fixed and what's
  needed next.
- **Photo to data** (step 6): Snap a customer's handwritten job request and Conroy adds them as a lead for you to
  confirm.
- **Keep customers coming back** (step 4): See which customers are At risk because their AC service is overdue, and call
  them first.
- **Digital first** (in Meet Conroy): Run customers, follow-ups and sales from your phone, with no office computer to
  buy.

#### Cleaning services

For home, office and commercial cleaners, including move-out, after-building and janitorial crews.

*Examples:* Home cleaning, Office and janitorial cleaning, Cleaning after building work, Move-in and move-out cleaning,
Villa and holiday home turnover, Carpet and upholstery cleaning, Windows and pressure washing.

- **Words:** clients (for customers) and jobs (for deals).
- **Sales stages:** New enquiry → Walk-through done → Quote sent → Trial clean done; won: **Signed up**; lost: **Lost**.
- **Extra details on each client:** Property type · Rooms or square feet · How often · Preferred day and time · Key or
  gate code · Pets at home · Special instructions · Price per visit · Contract end date.
- **Suggested follow-ups:** Remind the client the day before each clean; Ask for a review the day after a first clean;
  Start renewal talks 60 days before an office contract ends.
- **Sample business:** Spotless Isle Cleaning Co..
- **Good to know:** You hold keys and alarm codes, so keep them only on the client's record and log who sees them.

Features:

- **Client records with instructions** (step 2): Each client's address, instructions, pets and every call and message in
  one place.
- **Quote follow-ups** (step 2): A follow-up for every quote, so offices and homes don't go to another cleaner.
- **Regular cleans that repeat** (step 2): Weekly or monthly clients set as follow-ups that repeat, so no visit is
  missed.
- **Keys and codes kept private** (step 3): Only staff who look after a client can see their keys and codes, and access
  is logged.
- **Clients you could lose** (step 4): Regular clients whose usual payment hasn't come in, so you call before they
  leave.
- **Crew schedule** (step 7, Jobs and site visits): Plan each crew's day by area, and move a job when a cleaner calls in
  sick.
- **Room-by-room checklists** (step 7, Jobs and site visits): Checklists the cleaner ticks on their phone, with photos
  when each room is done.
- **Site checks and contract renewals** (step 7, Policies, contracts and renewals): Score office cleans on a site check,
  and get a reminder 60 days before a contract ends.
- **Keys held, with sign-out** (step 7, Your trade's own records): Which client keys you hold, who signed each out and
  when it came back.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): WhatsApp "Your cleaner is on the way" in one tap, and log any note the client
  sends back.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the quote message for an office manager and the follow-up
  that wins the contract.
- **Bank-style safety** (step 3): Keys and gate codes sit behind two-step sign-in, and you get an alert if someone opens
  too many records.
- **Digital first** (in Meet Conroy): Start with your phone and Conroy: clients, repeating follow-ups and notes, without
  renting an office.

#### Mechanics, auto repair and detailing

For garages, mechanics, body shops and car detailers, for cars, taxis and fleets.

*Examples:* Mechanic garage, Body and paint shop, Car detailing and valet, Mobile detailing, Auto electrician, Taxi and
fleet servicing, Car wash.

- **Words:** customers (for customers) and jobs (for deals).
- **Sales stages:** New enquiry → Vehicle checked → Estimate sent → Approved; won: **Done and collected**; lost:
  **Lost**.
- **Extra details on each customer:** Make and model · Year · Licence plate · Mileage · Chassis number · Last service
  date · Next service due · Insurance claim · Detailing package.
- **Suggested follow-ups:** Remind the customer when the next service is due; Follow up the day after an estimate if
  there is no answer; Call three days after a big repair to check the car is running well.
- **Sample business:** Crossroads Auto Care & Detailing.

Features:

- **Customer and vehicle history** (step 2): Every job, estimate and call for a customer in one place.
- **Estimate follow-ups** (step 2): A follow-up for each estimate, and a reminder email each morning.
- **Next service follow-ups** (step 2): A follow-up on each car's next service date so customers come back to you.
- **Customers who stopped coming** (step 4): See regular customers who missed their usual service and are At risk.
- **Several vehicles for one customer** (step 7, Your trade's own records): Taxi owners and fleets with each vehicle's
  own history and next service.
- **Estimates with photos** (step 7, Quotes, prices and measurements): Send photos of the worn part with the estimate,
  and record the customer's yes.
- **Insurance jobs** (step 7, Cases and files): Track the assessor's visit, the approval and the payment on each body
  job.
- **Parts on order** (step 7, Stock, batches and special orders): Parts ordered, from which supplier and when they
  arrive, so no car is forgotten.
- **Detailing plans** (step 7, Memberships and packages): Monthly wash plans and coating check-ups, with who is due this
  week.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): WhatsApp "Your car is ready" in one tap, and log when the customer will
  collect.
- **Photo to data** (step 6): Snap a handwritten job card and Conroy fills in the customer and the work as a sale for
  you to confirm.
- **Keep customers coming back** (step 4): See regular customers who are At risk because they missed their usual
  service.
- **Ask in plain words** (step 6): Ask "Which customers are due back?" and get the list with numbers to call.

#### Landscaping and gardening

For gardeners, landscapers, lawn crews and tree cutters serving homes, schemes, hotels and offices.

*Examples:* Lawn and yard upkeep, Landscape design and build, Tree cutting and trimming, Irrigation installer, Plant
nursery with garden service, Hotel and resort grounds, Housing scheme upkeep, Bush and lot clearing.

- **Words:** clients (for customers) and jobs (for deals).
- **Sales stages:** New enquiry → Site visit done → Quote sent → Deciding; won: **Job booked**; lost: **Lost**.
- **Extra details on each client:** Property address · Yard size · Service wanted · How often · Gate code or access
  notes · Water on site · Price per visit · Contract end date · Before and after photos.
- **Suggested follow-ups:** Remind the client the day before the crew comes; Follow up on a quote three days after
  sending it; Offer tree trimming to past clients before hurricane season.
- **Sample business:** Greenleaf Yard & Garden Care.
- **Good to know:** Spraying weed and pest chemicals may need a Pesticides Control Authority licence in Jamaica (or your
  country's licence).

Features:

- **Client and property records** (step 2): Each client's yard, gate code, notes and every call in one place.
- **Regular visits that repeat** (step 2): Weekly or monthly visits set as follow-ups that repeat, with a reminder email
  each morning.
- **Quote follow-ups** (step 2): A follow-up for each quote so the job doesn't go to someone else.
- **Clients you could lose** (step 4): See regular clients who stopped booking and are At risk.
- **Quotes from yard measurements** (step 7, Quotes, prices and measurements): Price from yard size, beds and hedges,
  with good, better and best options.
- **Crew routes by area** (step 7, Deliveries and routes): Group visits by area so each crew spends less time on the
  road.
- **Contract renewals** (step 7, Policies, contracts and renewals): Hotel and scheme contracts flagged before they end,
  so they don't go to another bidder.
- **Job photos** (step 7, Jobs and site visits): Before and after photos on each job, ready to show the client.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): Open the client's WhatsApp in one tap to send before and after photos, and log
  whether they're happy.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the tree trimming offer before hurricane season and the
  follow-up to past clients.
- **Follow-ups that repeat** (step 2): Weekly lawn cuts repeat on their own, with a reminder email to each crew leader
  every morning.
- **Photo to data** (step 6): Snap a hand-written order for plants and Conroy fills in the items and prices for you to
  confirm.

#### Appliance repair

For technicians and shops repairing fridges, washers, stoves, microwaves and kitchen equipment.

*Examples:* Fridge and chiller repair, Washer and dryer repair, Stove and oven repair, Microwaves and small appliances,
Restaurant kitchen equipment, TV and electronics repair, Warranty repair agent.

- **Words:** customers (for customers) and repairs (for deals).
- **Sales stages:** New call → Visit booked → Checked and quoted → Waiting on parts; won: **Repaired and paid**; lost:
  **Not repaired**.
- **Extra details on each customer:** Appliance type · Brand and model · Serial number · Problem reported · Under
  warranty · Part on order · Part ordered on · Repair price · Home visit or drop-off.
- **Suggested follow-ups:** Tell the customer when their part has arrived; Call a week after the repair to check it's
  working; Follow up on a quote two days after sending it.
- **Sample business:** Coldspot Appliance Repairs.

Features:

- **Customer records** (step 2): Every call, quote and repair for a customer in one place.
- **Quote follow-ups** (step 2): A follow-up for each quote, and a reminder email each morning.
- **Repeat customers** (step 4): See customers and businesses who come back, and those who stopped.
- **Appliances on file** (step 7, Equipment and warranties): Each appliance with brand, model, serial number and past
  repairs.
- **Waiting on parts list** (step 7, Requests and repairs): Jobs waiting on parts, what was ordered and when, so no
  customer is forgotten.
- **Warranty jobs** (step 7, Equipment and warranties): Maker and store warranty jobs kept apart, with claim numbers and
  payments.
- **Visit schedule** (step 7, Jobs and site visits): Book home visits by technician and area.

Conroy extras:

- **Photo to data** (step 6): Snap a signed job slip and Conroy fills in the customer and the repair as a sale for you
  to confirm.
- **One-tap call and WhatsApp** (step 2): WhatsApp "your part has arrived" in one tap and log when they want the visit.
- **Ask in plain words** (step 6): Ask "How many repairs are at each stage?" and see where the work is waiting.
- **Follow-ups that repeat** (step 2): A follow-up when you order a part, so you call the customer the day it lands.

#### Solar sellers and installers

For businesses that sell and install solar panels, batteries, inverters and solar water heaters.

*Examples:* Solar panel installer, Battery and inverter backup, Solar water heaters, Solar for farms and water pumps,
Commercial solar, Energy audits, Backup power and generators, Energy-saving lights and fans.

- **Words:** customers (for customers) and projects (for deals).
- **Sales stages:** New enquiry → Bill and site checked → Proposal sent → Financing in progress → Deposit paid; won:
  **Installed and running**; lost: **Lost**.
- **Extra details on each customer:** Average monthly light bill · Light bill account number · Roof type · System size
  in kilowatts · Battery backup wanted · Paying with · Net billing licence · Installed on · Inverter serial number.
- **Suggested follow-ups:** Call three days after sending the proposal; Check on the net billing application every two
  weeks until it is approved; Remind the customer when panel cleaning or a battery check is due.
- **Sample business:** Hillside Sun Energy.
- **Good to know:** Grid-tied systems need the power company's approval (in Jamaica a net billing licence and JPS
  contract), and wiring must pass a licensed inspector.

Features:

- **Enquiries with their light bill** (step 2): Each enquiry with their light bill and roof type, so you call the best
  fits first.
- **Sales stages to installation** (step 2): Move each project from proposal to financing to installed, with value and
  expected date.
- **After-install check-ins** (step 2): A follow-up dated for each panel cleaning and battery check, set again after
  each visit.
- **Where your customers come from** (step 4): See how many sales come from referrals, social media or events.
- **Site visit bookings** (step 7, Appointments and bookings): Book site visits on a calendar, with the address and
  photos to take.
- **Savings proposal** (step 7, Quotes, prices and measurements): Turn the light bill into a proposal with system size,
  price and monthly savings.
- **Loan and connection paperwork** (step 7, Paperwork checklists): Bank loan, permits, net billing licence, power
  company contract and meter change, ticked off.
- **Installation schedule** (step 7, Jobs and site visits): Book crews and equipment for each install, and see what is
  waiting on parts.
- **Install job sheets with photos** (step 7, Jobs and site visits): Crew, materials, before and after photos and the
  customer's sign-off.
- **Systems and warranties** (step 7, Equipment and warranties): Panel, inverter and battery serials, install date and
  warranty end for each system.

Conroy extras:

- **Photo to data** (step 6): Snap a customer's light bill and Conroy adds them as a lead with name and address for you
  to confirm.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the savings message and the follow-up that helps a family
  decide on solar.
- **One-tap call and WhatsApp** (step 2): Open the customer's WhatsApp in one tap to send the proposal, then log whether
  they're going to the bank or paying cash.
- **Ask in plain words** (step 6): Ask "How many jobs are at each stage, from proposal to installed?" and get the
  counts.
- **Money in one place** (in Meet Conroy): Deposits, invoices, panel and battery costs and sales tax on each install in
  one place, ready for tax time.

#### Pest control

For pest control and fumigation companies treating homes, restaurants, hotels, farms and warehouses.

*Examples:* Home pest control, Termite treatment, Rat and mouse control, Fumigation, Mosquito spraying, Restaurant and
hotel accounts, Warehouse and factory accounts, Bed bug treatment.

- **Words:** customers (for customers) and jobs (for deals).
- **Sales stages:** New call → Inspection booked → Quote sent → Deciding; won: **Treatment booked**; lost: **Lost**.
- **Extra details on each customer:** Property type · Pests found · Area treated · Products used · Last treatment · Next
  treatment due · Termite warranty ends · Bait stations · Children or pets on site.
- **Suggested follow-ups:** Remind the customer two days before treatment, with the steps to prepare; Call two weeks
  after treatment to check the pests are gone; Book the termite re-inspection before the warranty ends.
- **Sample business:** Island Shield Pest Control.
- **Good to know:** Pest control operators need a Pesticides Control Authority licence and must keep records of the
  pesticides they use for three years.

Features:

- **Customer and property history** (step 2): Every inspection, quote, treatment and call for a customer in one place.
- **Quote follow-ups** (step 2): A follow-up for each quote, and a reminder email each morning.
- **Monthly treatments that repeat** (step 2): Monthly restaurant and hotel visits set as follow-ups that repeat on
  their own.
- **Accounts you could lose** (step 4): Monthly accounts past their usual time between paid treatments, before they
  switch.
- **Treatment records** (step 7, Jobs and site visits): Each visit's pests, products, amounts and areas treated, kept
  for inspectors.
- **Bait station checks** (step 7, Jobs and site visits): Number each station, note activity on every visit, and print a
  report for the client.
- **Termite warranties** (step 7, Equipment and warranties): Warranty end dates flagged 90 days ahead, with the yearly
  re-inspection booked.
- **Visit reports for businesses** (step 7, Jobs and site visits): A signed visit report restaurants and hotels can show
  the health inspector.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): WhatsApp the steps to prepare for fumigation in one tap, and log that the
  family confirmed.
- **Photo to data** (step 6): Snap a hand-written job slip and Conroy fills in the customer and the treatment sold for
  you to confirm.
- **Keep customers coming back** (step 4): See monthly accounts past their usual time between paid visits, and call
  before they switch.
- **Your own brand** (built in step 1): Your logo and colours on your printed quotes and statements, so hotels and
  restaurants see a proper company.

#### Pools, water tanks and pumps

For pool cleaners, water tank and pump installers, and water filter and treatment companies.

*Examples:* Pool cleaning and service, Pool building and repair, Water tank installation, Tank cleaning, Pumps and
pressure systems, Water filters and treatment, Rainwater harvesting.

- **Words:** customers (for customers) and jobs (for deals).
- **Sales stages:** New enquiry → Site visit done → Quote sent → Deciding; won: **Job booked**; lost: **Lost**.
- **Extra details on each customer:** Property address · Service type · Size in gallons · Equipment brand and model ·
  Installed on · Filter last changed · Last pool readings · Gate code or access notes · Usual visit day.
- **Suggested follow-ups:** Remind the customer the day before the pool visit; Offer tank cleaning to each customer once
  a year; Remind filter customers when a filter change is due.
- **Sample business:** Bluefield Pools & Water Services.

Features:

- **Customer records** (step 2): Every customer with their pool, tank or pump, calls and notes in one place.
- **Weekly pool visits that repeat** (step 2): Weekly or monthly visits set as follow-ups that repeat, with a reminder
  email each morning.
- **Quote follow-ups** (step 2): A follow-up for each quote for a tank, pump or filter.
- **Pools you could lose** (step 4): Villa and hotel pools past their usual time between paid visits.
- **Pool visit log** (step 7, Jobs and site visits): Chlorine and pH readings, chemicals added and photos on every
  visit, sent to the owner.
- **Equipment at each property** (step 7, Equipment and warranties): Pumps, filters, heaters and tanks with brand,
  install date and warranty.
- **Filter and tank cleaning due** (step 7, Equipment and warranties): Filter changes and tank cleaning flagged when
  due, from the last service date.
- **Visits by area** (step 7, Jobs and site visits): Group the week's visits by area so each technician spends less time
  on the road.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): Open the owner's WhatsApp in one tap to send the readings and a photo after
  each visit, and log the reply.
- **Follow-ups that repeat** (step 2): Weekly pool visits repeat on their own, with a reminder email to each technician
  each morning.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the dry-season water tank offer and the follow-up that
  books the installation.
- **Photo to data** (step 6): Snap a signed service slip and Conroy fills in the customer and the work done as a sale to
  confirm.

#### Security guards and alarm companies

For guard companies, alarm and camera installers, monitoring and response, and gate motor fitters.

*Examples:* Security guard company, Alarm installation, CCTV cameras, Monitoring and response, Electric fence and gate
motors, Access control and intercoms, Event security, Cash in transit, Locksmith.

- **Words:** clients (for customers) and contracts (for deals).
- **Sales stages:** New enquiry → Site survey done → Proposal sent → Negotiating; won: **Contract signed**; lost:
  **Lost**.
- **Extra details on each client:** Site address · Service type · Guards or cameras needed · Hours covered · Monthly fee
  · Contract end date · Emergency contact at site · Equipment installed · Guard licence expiry.
- **Suggested follow-ups:** Follow up a week after sending the proposal; Start renewal talks 60 days before a contract
  ends; Book the yearly alarm and camera check for each client.
- **Sample business:** Ironwood Security & Alarms.
- **Good to know:** Security companies and every guard must be licensed by the Private Security Regulation Authority;
  keep licence dates on file.

Features:

- **Client and site records** (step 2): Every client with their sites, contacts, calls and notes in one place.
- **Proposal follow-ups** (step 2): A follow-up for each proposal and site survey, and a reminder email each morning.
- **Supervisors see only their clients** (step 3): Supervisors see only the clients given to them; balances only for
  people you allow.
- **Monthly billing and balances** (step 5): Monthly guard and monitoring invoices, payments and balances in step with
  QuickBooks.
- **Contract renewals** (step 7, Policies, contracts and renewals): Contract end dates flagged 60 days ahead so you can
  renew before a rival bids.
- **Post instructions for guards** (step 7, Staff, volunteers and shifts): Each post's instructions and contacts,
  updated in one place and read by every guard.
- **Incident log** (step 7, Requests and repairs): Guards log incidents with time and photos, and the client gets a
  report.
- **Installs and service calls** (step 7, Jobs and site visits): Track alarm and camera installs and service calls, with
  the equipment at each site.

Conroy extras:

- **Bank-style safety** (step 3): Two-step sign-in and a log nobody can edit, so you can show clients their site details
  are safe.
- **Departments and org chart** (step 3): Each supervisor sees only the clients given to them; the owner can "View as"
  anyone.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the proposal letter for a plaza or school and the follow-up
  that closes it.
- **One-tap call and WhatsApp** (step 2): One tap to WhatsApp a client after a call-out, then log what happened.

#### Moving and storage

For home and office movers, removal vans, overseas moves and storage units.

*Examples:* Home movers, Office moves, Removal van and truck hire, Storage units, Furniture delivery, Overseas moves and
returning residents, Piano and heavy items.

- **Words:** customers (for customers) and moves (for deals).
- **Sales stages:** New enquiry → Walk-through booked → Quote sent → Deciding; won: **Move booked**; lost: **Lost**.
- **Extra details on each customer:** Moving from · Moving to · Move date · Home size · Stairs or tight access · Special
  items · Storage needed · Deposit paid · Storage unit number · Storage rent due day.
- **Suggested follow-ups:** Confirm the move two days before, with the time and crew; Ask for a review the day after the
  move; Remind storage customers three days before rent is due.
- **Sample business:** Swift Haul Movers & Storage.

Features:

- **Customer records** (step 2): Every customer with their addresses, dates, items and calls in one place.
- **Quote follow-ups** (step 2): A follow-up for each quote, so you book the date before another mover does.
- **Storage rent follow-ups** (step 2): A follow-up that repeats each month for every storage customer.
- **Who owes storage rent** (step 5): Storage invoices, payments and balances kept in step with QuickBooks.
- **Item list and quote** (step 7, Quotes, prices and measurements): List each room's items, boxes and big pieces, and
  price the move from it.
- **Move calendar and trucks** (step 7, Rentals and vehicles): See which trucks and crews are booked each day, so you
  never double-book.
- **Storage units** (step 7, Listings and units): Each unit, who rents it, since when, and which units are empty.
- **Damage notes with photos** (step 7, Jobs and site visits): Photos at pickup and delivery, to settle any damage claim
  fairly.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): WhatsApp the crew's arrival time the day before, and log that the customer is
  packed and ready.
- **Photo to data** (step 6): Snap a customer's business card and Conroy adds them as a moving lead for you to call
  back.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the quote message and the follow-up that books the date
  before a rival does.
- **Follow-ups that repeat** (step 2): Monthly storage rent follow-ups repeat on their own, with a reminder email every
  morning.

#### Laundry and dry cleaning

For laundromats, dry cleaners, wash-and-fold services and linen laundries for hotels and villas.

*Examples:* Dry cleaner, Laundromat, Wash-and-fold service, Pickup and delivery laundry, Hotel and villa linen laundry,
Uniform laundry for companies, Shoe and bag cleaning.

- **Words:** customers (for customers) and tickets (for deals).
- **Sales stages:** Dropped off → Washing → Ready to collect; won: **Collected**; lost: **Not collected**.
- **Extra details on each customer:** Ticket number · Drop-off date · Ready by · Items · Pickup and delivery · Delivery
  address · Starch and fold notes · Business account.
- **Suggested follow-ups:** Message the customer the day their clothes are ready; Remind customers who haven't collected
  after 7 days; Confirm hotel linen pickups the afternoon before.
- **Sample business:** Fresh Fold Laundry and Dry Cleaning, Half Way Tree.

Features:

- **Tickets by customer** (step 2): Each drop-off as a sale with its items and price, so you see what every customer
  brings.
- **'Ready to collect' messages** (step 2): Call or WhatsApp the customer in one tap when their clothes are ready, and
  log it.
- **Business and hotel accounts** (step 2): Hotels, villas and companies with their contacts, usual loads and every
  call.
- **Regulars who stopped coming** (step 4): Customers past their usual time between drop-offs, so you can invite them
  back.
- **Pickup and delivery runs** (step 7, Deliveries and routes): Today's pickups and deliveries by area for the driver,
  with who has paid.
- **Monthly wash plans** (step 7, Memberships and packages): Wash-and-fold plans with loads included each month, and
  what's used.
- **Linen contracts** (step 7, Policies, contracts and renewals): Hotel and villa linen contracts with rates and end
  dates, flagged before they end.
- **Items not collected** (step 7, Stock, batches and special orders): Clothes left past 30 days, with reminders before
  they are given away.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): WhatsApp 'Your clothes are ready' in one tap, and log when the customer will
  collect.
- **Follow-ups that repeat** (step 2): A weekly follow-up repeats for each hotel's linen pickup, with a morning email of
  who to call.
- **Keep customers coming back** (step 4): See regulars who usually drop off every week but haven't come in, and send
  them a reason to return.
- **Digital first** (in Meet Conroy): Run tickets, customers and follow-ups from a phone at the counter, with no till
  system to buy.
- **Sell online through Whop** (in Meet Conroy): Sell wash-and-fold plans and pickup slots online through Whop, with
  checkout shown as powered by Whop.

#### Waste collection, recycling and scrap

For private waste collectors, skip hire, recyclers and scrap metal dealers serving homes and firms.

*Examples:* Private garbage collection, Skip and bin hire, Commercial waste contracts, Plastic and bottle recycling,
Scrap metal dealer, Used oil and battery collection, Building debris removal.

- **Words:** customers (for customers) and contracts (for deals).
- **Sales stages:** New enquiry → Site visit → Price sent → Trial pickup; won: **Contract signed**; lost: **Lost**.
- **Extra details on each customer:** Pickup day · How often · Bins or skips · Waste type · Site address · Contract end
  date · Monthly fee · Seller's ID checked.
- **Suggested follow-ups:** Remind customers the evening before their pickup day; Start renewal talks 60 days before a
  contract ends; Collect a hired skip on its agreed date.
- **Sample business:** Clean Sweep Waste and Recycling, Old Harbour.
- **Good to know:** Waste collectors need a licence from the waste authority (the NSWMA in Jamaica), and scrap dealers
  need a scrap metal licence and must keep sellers' ID records.

Features:

- **Accounts with pickup day** (step 2): Each home, shop and site with its pickup day, waste type and every call.
- **Pickups that repeat** (step 2): Weekly or monthly pickups set as follow-ups that repeat, in the crew's morning
  email.
- **Scrap sold by weight** (step 2): Record each load you sell with its weight and price, line by line.
- **Monthly bills** (step 5): Monthly pickup invoices, payments and balances kept in step with QuickBooks Online.
- **Collection routes** (step 7, Deliveries and routes): Each day's pickups in route order for each truck, with missed
  stops noted.
- **Skip and bin hire** (step 7, Rentals and vehicles): Which skips are out, at which site, since when, and when to
  collect them.
- **Contracts and renewals** (step 7, Policies, contracts and renewals): Commercial contracts with rates and end dates,
  flagged 60 days before they end.
- **Seller ID records for scrap** (step 7, Paperwork checklists): Each seller's ID check and what they sold, kept ready
  for inspections.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): WhatsApp 'The truck is in your area today' in one tap, and log any missed
  pickup the customer reports.
- **Follow-ups that repeat** (step 2): Weekly pickups repeat on their own for every account, with a morning email to
  each crew leader.
- **QuickBooks Online** (step 5): Monthly pickup bills, payments and balances for each account kept in step with
  QuickBooks Online.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the proposal for a plaza or school and the follow-up that
  wins the contract.
- **Keep customers coming back** (step 4): See commercial accounts whose monthly payment has stopped, and call before
  they switch collectors.

#### Fire safety and equipment servicing

For fire extinguisher servicing, fire alarm and sprinkler contractors and safety equipment sellers.

*Examples:* Fire extinguisher servicing, Fire alarm installation, Sprinkler and hose reel service, Safety signs and
equipment, Fire safety training, Emergency lighting checks.

- **Words:** clients (for customers) and jobs (for deals).
- **Sales stages:** New enquiry → Site survey done → Quote sent → Approved; won: **Serviced and certified**; lost:
  **Lost**.
- **Extra details on each client:** Site address · Number of extinguishers · Alarm or sprinkler system · Last service
  date · Next service due · Fire certificate expires · Site contact · Contract type.
- **Suggested follow-ups:** Remind the client a month before the yearly service; Confirm the visit the day before; Send
  the certificate the day after the service.
- **Sample business:** Safeguard Fire and Safety Services.
- **Good to know:** Businesses need fire safety approval from the fire service (the Jamaica Fire Brigade in Jamaica),
  and servicing should follow the maker's instructions and national standards.

Features:

- **Client and site records** (step 2): Each client with their sites, contacts and every call and visit.
- **Quote follow-ups** (step 2): A follow-up for each quote, in your morning email.
- **Next service follow-ups** (step 2): A follow-up dated for each site's next service, set again after each visit.
- **Billing and balances** (step 5): Service invoices, payments and balances kept in step with QuickBooks Online.
- **Equipment at each site** (step 7, Equipment and warranties): Each extinguisher, panel and sprinkler with its next
  service date.
- **Inspection job sheets** (step 7, Jobs and site visits): What was checked, refilled or replaced at each visit, with
  the client's sign-off.
- **Certificates on file** (step 7, Paperwork checklists): Service certificates for each site, ready when the fire
  inspector visits.
- **Yearly renewals** (step 7, Policies, contracts and renewals): Service contracts and certificates flagged before they
  run out.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): WhatsApp a site manager the service date in one tap, and log who will let the
  technician in.
- **Follow-ups that repeat** (step 2): Monthly checks repeat on their own for alarm contracts, in each technician's
  morning email.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the offer for a business whose certificate is nearly due,
  and the quote follow-up.
- **Keep customers coming back** (step 4): See businesses past their usual time between paid services, and call before
  their certificate runs out.
- **Your own brand** (built in step 1): Your logo and colours on your printed quotes and statements, and on your team's
  sign-in page.

### Health and care

Doctors, hospitals, dentists, pharmacies, therapists, carers and vets.

Industries: [Medical clinics and doctors](#medical-clinics-and-doctors) · [Dental clinics](#dental-clinics) ·
[Pharmacies](#pharmacies) · [Optometrists and opticians](#optometrists-and-opticians) · [Physiotherapy and
rehab](#physiotherapy-and-rehab) · [Labs and diagnostic centres](#labs-and-diagnostic-centres) · [Counselling and mental
health](#counselling-and-mental-health) · [Home care and elderly care](#home-care-and-elderly-care) ·
[Chiropractors](#chiropractors) · [Hearing care and audiology](#hearing-care-and-audiology) · [Nutrition and weight
loss](#nutrition-and-weight-loss) · [Natural and holistic health](#natural-and-holistic-health) · [Veterinary
clinics](#veterinary-clinics) · [Private hospitals and medical travel](#private-hospitals-and-medical-travel)

#### Medical clinics and doctors

For family doctors, private clinics, urgent care and specialists who want patients back on time.

*Examples:* Family doctor's office, Medical centre with several doctors, Urgent care clinic, Specialist practice,
Children's doctor, Antenatal and women's health, Company and school medicals, Travel and vaccine clinic.

- **Words:** patients (for customers) and visits (for deals).
- **Sales stages:** New enquiry → Appointment booked → Seen by doctor → Follow-up booked; won: **Regular patient**;
  lost: **Did not come back**.
- **Extra details on each patient:** Date of birth · Preferred doctor · Health insurance · Insurance member number ·
  Next check-up due · Referred by · Emergency contact · OK to send reminders · Company account.
- **Suggested follow-ups:** Call to book the yearly check-up 11 months after the last one; Call two days after a visit
  to see how the patient is doing; Remind the patient to book the follow-up or collect their results.
- **Sample business:** Mandeville Family Medical Centre.
- **Good to know:** Health details are sensitive data under laws such as Jamaica's Data Protection Act, so keep clinical
  notes in a medical records system and only contact and visit details here.

Features:

- **Patient contact records** (step 2): Each patient's details, insurer, preferred doctor and every call and message in
  one place.
- **Follow-ups after each visit** (step 2): A follow-up for results, referrals and the next check-up, set again after
  each visit.
- **Each doctor's patients kept to that doctor** (step 3): Staff see only the patients given to them; balances only for
  people you allow.
- **Patients who stopped coming** (step 4): Regular patients past their usual time between paid visits, so you can
  invite them back.
- **Appointment calendar and reminders** (step 7, Appointments and bookings): Book by doctor and room, send reminders,
  and keep a list of missed appointments.
- **Company and school medicals** (step 7, Events and tickets): Group medicals for employers and schools: who's booked,
  seen and invoiced.
- **Referrals to specialists and labs** (step 7, Cases and files): Track each referral sent out and chase the reply or
  the result date.
- **Intake and consent forms** (step 7, Forms, consent and waivers): New patients give contact details and sign consent
  on their phone; histories stay in your records system.
- **Insurer approvals and claims** (step 7, Cases and files): Pre-approvals and claims sent to each insurer, with the
  date to chase the answer.
- **Medical charts and prescriptions** (later): Clinical and private notes, results and prescriptions need a medical
  records system.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): Remind a patient of their check-up by WhatsApp in one tap, then log whether
  they booked.
- **Follow-ups that repeat** (step 2): Monthly blood pressure checks repeat on their own, listed in each nurse's morning
  email.
- **Bank-style safety** (step 3): Patient files get two-step sign-in, a log nobody can edit, and an alert if someone
  opens too many.
- **Departments and org chart** (step 3): Each doctor and nurse sees only the patients given to them; the owner can
  'View as' anyone to check.
- **QuickBooks Online** (step 5): Visit fees, insurance payments and company medical invoices kept in step with
  QuickBooks Online.

#### Dental clinics

For dentists, dental surgeries and orthodontists who live on regular cleanings and treatment plans.

*Examples:* Family dentist, Dental surgery, Orthodontist (braces), Cosmetic and whitening, Children's dentist, Oral
surgeon, Denture clinic, Dental group with branches.

- **Words:** patients (for customers) and treatment plans (for deals).
- **Sales stages:** New enquiry → Exam booked → Treatment plan given → Plan accepted; won: **Treatment done**; lost:
  **Did not go ahead**.
- **Extra details on each patient:** Date of birth · Last cleaning · Cleaning every · Treatment plan value · Plan given
  on · Dental insurance · Nervous patient · Parent or guardian · Preferred contact.
- **Suggested follow-ups:** Cleaning reminder four weeks before it's due; Call two weeks after a treatment plan is given
  if it isn't booked; Check on the patient the day after an extraction or root canal.
- **Sample business:** Portmore Smiles Dental.
- **Good to know:** Dental records are sensitive health data, so keep charts and X-rays in a dental records system and
  limit who can open each patient.

Features:

- **Patient and family records** (step 2): Each patient with family members linked, insurer, and every call and message.
- **Treatment plans in sales stages** (step 2): Every plan given, its value and stage, so no accepted plan is forgotten.
- **Cleaning recall** (step 2): A follow-up dated six months ahead, set again after each cleaning, in your morning
  email.
- **Plans given but not booked** (step 4): The value of treatment plans still waiting, stage by stage, and how many each
  dentist gets accepted.
- **Patients overdue for a cleaning** (step 4): Patients past their usual time between paid cleanings, sorted by how
  long.
- **Chair calendar with reminders** (step 7, Appointments and bookings): Book by dentist, hygienist and chair, with
  reminders and a missed-visit list.
- **Payment plans for big treatment** (step 7, Deposits and payment plans): Braces and implants paid in parts, with
  what's still owed and when.
- **Braces visits from start to finish** (step 7, Appointments and bookings): Monthly adjustments tracked from fitting
  to removal and retainers.
- **Consent forms** (step 7, Forms, consent and waivers): Patients sign consent on their phone; health histories stay in
  your dental records system.
- **Tooth charts and X-rays** (later): Tooth charts, X-rays and clinical notes need a dental records system.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): Remind patients of their cleaning by WhatsApp in one tap, and log who
  confirmed.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes a kind follow-up for a treatment plan not booked yet, so it
  never sounds like a bill.
- **Keep customers coming back** (step 4): See who is Active, At risk or Lapsed on cleanings, so the hygienist's book
  stays full.
- **Photo to data** (step 6): Snap a new patient's filled-in contact form and Conroy adds their details for you to
  confirm.
- **QuickBooks Online** (step 5): Treatment payments, insurance cheques and balances kept in step with QuickBooks
  Online.

#### Pharmacies

For community pharmacies and drug stores that keep regulars on their monthly medicines.

*Examples:* Community pharmacy, Drug store with front shop, Pharmacy with delivery, Compounding pharmacy, Pharmacy with
branches, Medical supplies counter, Hospital outpatient pharmacy.

- **Words:** customers (for customers) and refills (for deals).
- **Sales stages:** Prescription in → Being filled → Ready to collect → Out for delivery; won: **Collected**; lost:
  **Did not collect**.
- **Extra details on each customer:** Date of birth · Government drug card · Health insurance · On monthly medicines ·
  Next refill date · Prefers delivery · Delivery address · Their doctor · Loyalty points.
- **Suggested follow-ups:** Call regulars three days before their monthly refill is due; Remind customers to collect a
  ready prescription after two days; Ask the doctor for a new prescription when one refill is left.
- **Sample business:** Cross Roads Community Pharmacy.
- **Good to know:** Pharmacies and pharmacists must be registered with the Pharmacy Council of Jamaica, and medicine
  histories are sensitive health data.

Features:

- **Customer records** (step 2): Regulars with contact details, doctor, insurer and drug card, and every call.
- **Refill follow-ups** (step 2): A repeating follow-up for each regular's monthly refill, in your morning email.
- **Front-shop sales by customer** (step 2): What each customer buys in the shop: vitamins, baby care, beauty.
- **Who's due or late for a refill** (step 4): Regulars due or late for their refill, based on when they usually come.
- **One refill day a month** (step 7, Appointments and bookings): One pickup or delivery day each month for each
  regular, so refills come together.
- **'Ready' messages and delivery runs** (step 7, Deliveries and routes): Tell customers when it's ready, plan delivery
  runs and log drop-offs.
- **Loyalty points** (step 7, Loyalty and gift cards): Points on front-shop buys and a reward when they reach your
  target.
- **Repeat prescription requests** (step 7, Cases and files): Track each request to a doctor for a new prescription; the
  medicine details stay in your pharmacy system.
- **Vaccination and screening days** (step 7, Events and tickets): Flu shot and blood pressure screening days, with
  sign-ups and who came.
- **Dispensing records** (later): Prescription and dispensing registers belong in your pharmacy system.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): WhatsApp 'Your refill is ready' in one tap, and log whether they're collecting
  or want delivery.
- **Keep customers coming back** (step 4): See regulars who are late for their monthly refill, so you call before they
  run out.
- **Ask in plain words** (step 6): Ask 'Who is due for their refill this week?' and get a list to call.
- **Photo to data** (step 6): Snap a nursing home's handwritten order and Conroy fills in the sale for you to confirm.
- **Sell online through Whop** (in Meet Conroy): Sell vitamins, baby care and beauty items online through Whop, with
  checkout shown as powered by Whop.

#### Optometrists and opticians

For eye doctors, optical shops and contact lens clinics that recall yearly exams and sell glasses.

*Examples:* Optometrist, Optical shop, Contact lens clinic, Eye doctor's office, Mobile eye testing, School and company
eye checks, Sunglasses and frames store.

- **Words:** patients (for customers) and orders (for deals).
- **Sales stages:** Exam booked → Exam done → Frames chosen → Order at the lab → Ready to collect; won: **Collected**;
  lost: **Did not order**.
- **Extra details on each patient:** Last eye exam · Prescription expires · Wears · Lens supply · Frame style notes ·
  Vision insurance · Lab job number · Date of birth.
- **Suggested follow-ups:** Book the yearly eye exam 11 months after the last one; Tell the patient the day their
  glasses are ready, and again after a week if not collected; Remind contact lens wearers to reorder a week before their
  supply runs out.
- **Sample business:** Clearview Optical Spanish Town.
- **Good to know:** Eye exam results are health data and eye care staff must be registered to practise, so keep full
  exam records in a clinical system.

Features:

- **Patient records with eyewear history** (step 2): Each patient's exams, glasses and lens orders, and every call, in
  one place.
- **Orders from exam to collection** (step 2): Each glasses order from frames chosen to lab to ready to collect.
- **Exam recall** (step 2): A follow-up dated 11 months after each exam, set again at the next one.
- **Contact lens reorders** (step 4): See who is due to reorder lenses, based on how often they usually buy.
- **Examined but didn't order** (step 4): Patients who had an exam but didn't buy, so you can follow up on frames.
- **Prescription expiry alerts** (step 7, Policies, contracts and renewals): A reminder before each prescription runs
  out, so the patient books a new exam.
- **Lab tracking and 'ready' messages** (step 7, Projects and progress): Track each job at the lab and tell the patient
  the day it's ready.
- **School and company eye days** (step 7, Events and tickets): Book group eye checks, list who was tested and who needs
  glasses.
- **Eye exam results** (later): Full exam records, readings and scans need a clinical records system.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): WhatsApp 'Your glasses are ready' in one tap, and log when they collected.
- **Keep customers coming back** (step 4): See who is due to reorder contact lenses before they buy them somewhere else.
- **Photo to data** (step 6): Snap a handwritten glasses order and Conroy fills in the frames and lenses sold for you to
  confirm.
- **Sell online through Whop** (in Meet Conroy): Sell lens solution, sunglasses and lens reorders online through Whop,
  with checkout shown as powered by Whop.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the follow-up for a patient who tried frames but didn't
  buy, with a fair offer.

#### Physiotherapy and rehab

For physiotherapists, sports rehab, occupational and speech therapists helping patients finish care.

*Examples:* Physiotherapy clinic, Sports injury rehab, Occupational therapy, Speech therapy, Home-visit physio, Stroke
and after-surgery rehab, Children's therapy, Work injury rehab.

- **Words:** patients (for customers) and care plans (for deals).
- **Sales stages:** New referral → Assessment booked → Care plan agreed → Sessions under way; won: **Care finished**;
  lost: **Dropped out**.
- **Extra details on each patient:** Referred by · Area being treated · Sessions in plan · Sessions done · Paid by ·
  Visits insurer approved · Last visit · Goal.
- **Suggested follow-ups:** Call the same day a session is missed; Remind the patient to book a review when two sessions
  are left; Check in 30, 60 and 90 days after care ends.
- **Sample business:** Liguanea Physio and Rehab.
- **Good to know:** Therapists in Jamaica must be registered with the Council for Professions Supplementary to Medicine,
  and treatment details are sensitive health data.

Features:

- **Referral sources** (step 2): Every doctor, surgeon and coach who sends patients, with a thank-you after each.
- **Care plans in stages** (step 2): Each patient from referral to assessment to care finished, with sessions planned.
- **Missed-session follow-ups** (step 2): A follow-up the same day a session is missed, in the therapist's morning
  email.
- **Check-ins after care ends** (step 2): Calls 30, 60 and 90 days after discharge to see how they're doing.
- **Patients dropping out** (step 4): Patients whose usual gap between paid visits has passed, so you can call.
- **Referrals by doctor** (step 4): Which doctors and coaches send the most patients, month by month.
- **Visits used and visits left** (step 7, Memberships and packages): Visits used against the plan and insurer's
  approval, with a warning near the end.
- **Home exercise check-ins** (step 7, Group messages and special dates): Send exercise sheets and check in on day 3, 7
  and 14, when most patients stop.
- **Treatment notes and assessments** (later): Clinical notes, measurements and progress scores need a clinical records
  system.

Conroy extras:

- **Follow-ups that repeat** (step 2): Follow-ups set 30, 60 and 90 days after care ends, so past patients come back
  when pain returns.
- **One-tap call and WhatsApp** (step 2): One tap to WhatsApp a patient who missed a session, then log when they're
  coming back.
- **Keep customers coming back** (step 4): See patients At risk because their usual gap between paid visits has passed,
  before they stop for good.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the thank-you note to a referring doctor and the message
  that brings a past patient back.
- **Ask in plain words** (step 6): Ask 'Which doctors sent the most new patients this year?' or 'Who is due a follow-up
  call today?'.

#### Labs and diagnostic centres

For medical labs, imaging and diagnostic centres that win doctors' referrals and serve walk-ins.

*Examples:* Medical laboratory, Sample collection centre, X-ray and ultrasound, MRI and CT centre, Home sample
collection, Company health screening, Drug testing for employers, Pathology lab.

- **Words:** clients (for customers) and accounts (for deals).
- **Sales stages:** New contact → Office visited → Trying our service → Sending tests; won: **Regular account**; lost:
  **Lost account**.
- **Extra details on each client:** Contact type · Office manager · Tests sent per month · Last visit by our rep ·
  Pick-up route · Results sent by · Price list · Account balance.
- **Suggested follow-ups:** Visit or call each regular doctor's office once a month; Call any office sending fewer tests
  than usual; Remind companies of their yearly staff screening.
- **Sample business:** Island Diagnostic Lab Montego Bay.
- **Good to know:** Test results are sensitive health data and labs need proper approval, so keep results in your lab
  system, never in messages or in Conroy.

Features:

- **Doctor and company accounts** (step 2): Each referring doctor, clinic and company with contacts, prices and visits.
- **Sales visits and follow-ups** (step 2): Plan rep visits to doctors' offices and log what was promised.
- **Accounts gone quiet** (step 4): Doctors and companies past their usual time between orders, so the rep calls this
  week.
- **Tests by account and month** (step 6): Ask 'Which doctors and companies sent us the most this month?' and see who is
  growing.
- **Company screening days** (step 7, Events and tickets): Book staff screenings for a company, list who came, and send
  one invoice.
- **Home collection bookings** (step 7, Appointments and bookings): Book home sample visits by area and time, with the
  day's route for the collector.
- **Courier pick-up runs** (step 7, Deliveries and routes): Pick-up times for each doctor's office, and a note if a run
  is missed.
- **Results to doctors and patients** (later): Sending test results needs a lab results system with proper safeguards.

Conroy extras:

- **Ask in plain words** (step 6): Ask 'Which doctors sent fewer tests this month than last?' and get the list to call.
- **Keep customers coming back** (step 4): See doctors' offices that are At risk or Lapsed, before another lab takes
  their tests.
- **QuickBooks Online** (step 5): Account invoices, insurer payments and doctor balances kept in step with QuickBooks
  Online.
- **Departments and org chart** (step 3): Each rep sees only the doctors' offices given to them, and the owner can 'View
  as' anyone.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the follow-up after visiting a doctor's office and the
  offer for a company screening day.

#### Counselling and mental health

For counsellors, psychologists, family therapists and coaches who need private, gentle follow-up.

*Examples:* Private counsellor, Psychologist, Marriage and family therapist, Child and youth counselling, Addiction
recovery support, Employee help programme, Group therapy, Life coach.

- **Words:** clients (for customers) and bookings (for deals).
- **Sales stages:** New enquiry → Call to check fit → Intake forms sent → First session booked; won: **Seeing
  regularly**; lost: **Did not start**.
- **Extra details on each client:** Preferred counsellor · How they found us · Paid by · Session type · Forms signed ·
  Safe to leave messages · Best time to contact · Sessions left on package · Emergency contact.
- **Suggested follow-ups:** Reply to every new enquiry the same day; Remind the client to finish intake forms before the
  first session; Gentle check-in if no session has been booked in a month.
- **Sample business:** Harbour View Counselling Centre.
- **Good to know:** Counselling details are highly sensitive, so ask how each client wants to be contacted and keep
  session notes in a secure clinical system.

Features:

- **Private client records** (step 2): Contact details, counsellor and every call kept private, with no session notes on
  show.
- **Enquiry to first session** (step 2): Follow each enquiry from first call to intake forms to first session.
- **Only your own clients** (step 3): Each counsellor sees only their own clients; the owner sees everyone.
- **Who opened what** (step 3): A log nobody can edit of who opened each client file, and when.
- **Waitlist** (step 7, Appointments and bookings): A waitlist by counsellor and time of day, with cancelled slots
  offered first.
- **Intake and consent forms** (step 7, Forms, consent and waivers): Clients sign consent and contact forms on their
  phone before the first session.
- **Session packages** (step 7, Memberships and packages): Sell packs of sessions and see how many each client has left.
- **Employer and school accounts** (step 7, Partners and commissions): Employers and schools who send people, with
  sessions used and invoices.
- **Session notes** (later): Therapy notes and assessments need a secure clinical records system.

Conroy extras:

- **Bank-style safety** (step 3): Two-step sign-in, a log nobody can edit, and an alert if a staff member opens too many
  client files.
- **Departments and org chart** (step 3): Each counsellor sees only their own clients, and the owner can 'View as'
  anyone to check.
- **One-tap call and WhatsApp** (step 2): For clients who agreed: a one-tap WhatsApp to confirm a session, with no
  private details in it.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes a warm, careful reply to a new enquiry and a gentle
  follow-up note, for you to check before sending.
- **Follow-ups that repeat** (step 2): A check-in with clients who finished, at 3 and 6 months, so nobody falls through
  the cracks.

#### Home care and elderly care

For home care agencies, nursing homes and caregivers that families trust with a parent.

*Examples:* Home care agency, Nursing home, Residential care home, Private nurses, Caregiver placement, Day centre for
seniors, Comfort care at home, Care arranged by family abroad.

- **Words:** families (for customers) and placements (for deals).
- **Sales stages:** New enquiry → Home visit or tour → Care assessed → Price agreed; won: **Care started**; lost:
  **Chose elsewhere**.
- **Extra details on each family:** Person needing care · Care needed · Family member who pays · Lives abroad · Start
  date wanted · Hours per week · Weekly fee · Caregiver assigned · Referred by.
- **Suggested follow-ups:** Call the family the day after their tour or home visit; Send the family abroad an update
  every two weeks; Review the care plan and fee with the family every three months.
- **Sample business:** Golden Years Care Home St. Ann.
- **Good to know:** In Jamaica nursing homes must be registered with the Ministry of Health and Wellness, and residents'
  health details are sensitive data.

Features:

- **Family and enquiry records** (step 2): Each family, the person needing care, who pays, and every call in one place.
- **From enquiry to care started** (step 2): Track tours, assessments and prices agreed, so no worried family waits for
  a call.
- **Referral partners** (step 2): Hospitals, doctors and churches who send families, with thank-you follow-ups.
- **Updates for families abroad** (step 2): Repeating follow-ups to update children overseas on how their parent is
  doing.
- **Monthly fees and balances** (step 5): Fees billed and paid, kept in step with QuickBooks Online.
- **Open beds and caregiver hours** (step 7, Rooms, tables and seats): See open beds or caregiver hours before you
  promise a start date.
- **Caregiver matching** (step 7, Staff, volunteers and shifts): Caregivers with skills, areas and hours, matched to
  each family's needs.
- **Visit schedule and check-ins** (step 7, Staff, volunteers and shifts): Who visits whom and when, with a note if a
  visit is missed.
- **Care and medicine records** (later): Medicine charts and care notes need a proper care records system.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): WhatsApp a daughter in New York a quick update in one tap, then log what you
  told her.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes a warm reply to a worried family and the follow-up after
  their tour.
- **QuickBooks Online** (step 5): Monthly fees, family payments and balances kept in step with QuickBooks Online.
- **Departments and org chart** (step 3): Nurses and caregivers see only the families they serve; the owner can 'View
  as' anyone.
- **Made for your country** (step 1 and Meet Conroy): Your currency and time zone, with guidance on registering your
  care business and on tax where you work.

#### Chiropractors

For chiropractors and spine and posture clinics moving patients from first visit to a care plan.

*Examples:* Chiropractic clinic, Sports chiropractor, Family and pregnancy care, Posture and spine centre, Mobile
chiropractor, Wellness centre with a chiropractor.

- **Words:** patients (for customers) and care plans (for deals).
- **Sales stages:** New enquiry → First visit booked → Exam and report → Care plan started; won: **Maintenance care**;
  lost: **Did not start**.
- **Extra details on each patient:** How they found us · Referred by · Visits in plan · Visits done · Last visit · Paid
  by · Maintenance every · Prepaid plan.
- **Suggested follow-ups:** Call the same day a visit is missed; Review progress with the patient at the halfway visit;
  Invite patients back for a check-up eight weeks after their last visit.
- **Sample business:** Back in Line Chiropractic Montego Bay.
- **Good to know:** Patients' health details are sensitive data, and chiropractors should check they are registered to
  practise where they work.

Features:

- **New patient follow-ups** (step 2): Every enquiry followed from first call to exam to care plan.
- **Missed visit follow-ups** (step 2): A same-day follow-up when a care plan visit is missed.
- **Patients falling behind** (step 4): Patients past their usual time between paid visits, sorted by how long.
- **Care plan visit count** (step 7, Memberships and packages): Visits used and left on each plan, with a review at the
  halfway point.
- **Book the whole plan at once** (step 7, Appointments and bookings): Book all of a care plan's visits in one go, with
  reminders.
- **Maintenance memberships** (step 7, Memberships and packages): Monthly maintenance plans after care ends, with visits
  used.
- **Health fair and workplace screenings** (step 7, Events and tickets): Sign-ups from screenings at health fairs and
  offices, followed up as new enquiries.
- **Exam notes and X-rays** (later): Clinical notes and X-rays need a clinical records system.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): One-tap WhatsApp when a visit is missed, then log the new time.
- **Follow-ups that repeat** (step 2): Monthly maintenance check-ins after care ends repeat on their own.
- **Keep customers coming back** (step 4): See patients whose usual time between paid visits has passed, before they
  stop coming.
- **Photo to data** (step 6): Snap one health-fair enquiry card and Conroy adds that person as a lead for you to
  confirm.

#### Hearing care and audiology

For audiologists and hearing aid clinics that test, fit and look after hearing aids for years.

*Examples:* Audiologist, Hearing aid clinic, Ear wax removal, Children's hearing tests, Workplace hearing checks, Mobile
hearing tests.

- **Words:** patients (for customers) and fittings (for deals).
- **Sales stages:** Hearing test booked → Tested → Quote given → Trial with aids; won: **Bought and fitted**; lost:
  **Did not buy**.
- **Extra details on each patient:** Last hearing test · Hearing aids bought · Warranty ends · Hearing aid model ·
  Battery size · Trial ends · Family member who helps · Paid by.
- **Suggested follow-ups:** Call two days before a hearing aid trial ends; Remind patients of their yearly hearing test;
  Offer a check-up three months before the warranty ends.
- **Sample business:** Sound Life Hearing Centre Mandeville.
- **Good to know:** Hearing test results are health data, and tests and fittings should be done by qualified, registered
  staff.

Features:

- **Tested but didn't buy** (step 2): Patients tested who didn't buy, with gentle follow-ups over the months.
- **Test and cleaning recall** (step 2): A follow-up dated for the next hearing test or cleaning, set again after each
  visit.
- **Battery reorders** (step 4): See who is due for batteries, based on how often they buy.
- **Trial period tracking** (step 7, Projects and progress): Trial start and end dates, with a call before the trial
  ends.
- **Warranty and upgrade dates** (step 7, Equipment and warranties): A reminder before each warranty ends to check and
  service the aids.
- **Repairs sent out** (step 7, Requests and repairs): Track aids sent for repair and tell the patient when they're
  back.
- **Hearing test results** (later): Hearing charts and clinical notes need a clinical records system.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): WhatsApp the daughter who helps her mother in one tap, and log when they're
  coming in.
- **Keep customers coming back** (step 4): See who is due to reorder batteries, so they never run out.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes a patient, kind follow-up for someone tested who isn't
  ready to buy yet.
- **Follow-ups that repeat** (step 2): Monthly battery check-ins repeat for each patient, and staff get a morning list
  of who to call.

#### Nutrition and weight loss

For dietitians, nutritionists, weight loss clinics and health coaches with weekly check-ins.

*Examples:* Dietitian, Nutritionist, Weight loss clinic, Diabetes nutrition coaching, Sports nutrition, Online health
coach, Meal prep with coaching.

- **Words:** clients (for customers) and programmes (for deals).
- **Sales stages:** New enquiry → Consultation booked → Plan agreed → Programme started; won: **Programme finished**;
  lost: **Did not start**.
- **Extra details on each client:** Goal · Programme · Programme ends · Starting weight · Latest weight · Check-in day ·
  Sent by a doctor · Food preferences.
- **Suggested follow-ups:** Weekly check-in on the client's chosen day; Offer the next programme two weeks before this
  one ends; Monthly check-in for three months after the programme.
- **Sample business:** Nourish Nutrition and Wellness.
- **Good to know:** Weight and health conditions are sensitive data, and medical nutrition advice should come from a
  registered dietitian.

Features:

- **Weekly check-in follow-ups** (step 2): A repeating weekly check-in for each client, in your morning email.
- **Consultation to programme** (step 2): Follow each enquiry from consultation to programme started.
- **After-programme check-ins** (step 2): Monthly check-ins for three months after the programme ends.
- **Clients going quiet** (step 4): Clients who haven't paid for a new month in their usual time, before they give up.
- **Progress tracking** (step 7, Your trade's own records): Weight and measurements each week, with a simple chart.
- **Programmes and packages** (step 7, Memberships and packages): 4, 8 and 12-week programmes with sessions left and end
  dates.
- **Meal plans and food diaries** (step 7, Your trade's own records): Send meal plans and collect food diaries on the
  phone.
- **Medical nutrition notes** (later): Notes for clients with diabetes or kidney disease need a clinical records system.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): One-tap WhatsApp on check-in day, then log the client's weight and how the
  week went.
- **Follow-ups that repeat** (step 2): Weekly check-ins repeat on their own, and monthly ones start when the programme
  ends.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the offer for the next programme two weeks before this one
  ends.
- **Sell online through Whop** (in Meet Conroy): Sell programmes, meal plans and recipe books online through Whop, with
  checkout shown as powered by Whop.
- **Ask in plain words** (step 6): Ask 'Which check-in calls are overdue this week?' and get the list to message.

#### Natural and holistic health

For herbalists, naturopaths, acupuncturists and holistic wellness practitioners.

*Examples:* Herbalist, Naturopath, Acupuncturist, Ital wellness and juicing, Reflexology, Herbal shop with
consultations, Reiki and energy work.

- **Words:** clients (for customers) and consultations (for deals).
- **Sales stages:** New enquiry → Consultation booked → Remedy given → Follow-up booked; won: **Regular client**; lost:
  **Did not return**.
- **Extra details on each client:** Remedies bought · Remedy runs out · Follow-up every · Diet · Things to avoid ·
  Referred by · Package sessions left.
- **Suggested follow-ups:** Call a week before a client's remedy runs out; Book the follow-up consultation four weeks
  after the first; Invite past clients to the next wellness day.
- **Sample business:** Roots Herbal Wellness Centre.
- **Good to know:** Health details are sensitive data, so keep them private, and don't claim a remedy cures an illness
  when you sell it.

Features:

- **Client records** (step 2): Each client's remedies, visits and every call in one place.
- **Follow-up consultations** (step 2): A follow-up dated for each client's next check, in your morning email.
- **Remedy and product sales** (step 2): What each client bought, from teas and tonics to oils.
- **Who's due to reorder** (step 4): Clients due for more of their remedy, based on how often they buy.
- **Intake forms on the phone** (step 7, Forms, consent and waivers): New clients fill in their details and sign consent
  on the phone before the first visit.
- **Session packages** (step 7, Memberships and packages): Packs of acupuncture or reflexology sessions, with what's
  left.
- **Workshops and wellness days** (step 7, Events and tickets): Sign-ups and payments for talks, retreats and wellness
  days.
- **Health notes** (later): Health histories and treatment notes need a secure clinical records system.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): WhatsApp a client that her tea blend is ready in one tap, and log when she's
  collecting.
- **Keep customers coming back** (step 4): See who is due to reorder their remedy before they run out.
- **Sell online through Whop** (in Meet Conroy): Sell teas, tonics and oils online through Whop, with checkout shown as
  powered by Whop.
- **Photo to data** (step 6): Snap a handwritten order list and Conroy fills in the sale for you to confirm.

#### Veterinary clinics

For vets and animal hospitals caring for pets, farm animals and horses.

*Examples:* Small animal clinic, Animal hospital, Mobile vet, Farm and livestock vet, Horse vet, Emergency pet clinic,
Spay and neuter clinic, Pet medicine counter.

- **Words:** pet owners (for customers) and visits (for deals).
- **Sales stages:** New enquiry → Visit booked → Seen → Treatment agreed; won: **Regular client**; lost: **Did not
  come**.
- **Extra details on each pet owner:** Pets · Pet's birthday · Next shots due · Monthly prevention · Spayed or neutered
  · Weight · Farm animals · Temperament notes.
- **Suggested follow-ups:** Remind owners two weeks before yearly shots are due; Call the day after surgery to check on
  the pet; Monthly reminder for heartworm and flea treatment.
- **Sample business:** Hope Road Animal Clinic.
- **Good to know:** Vets in Jamaica must be registered with the Jamaica Veterinary Board, and some animal medicines can
  only be sold on a vet's prescription.

Features:

- **Owner records with pet notes** (step 2): Each owner with notes on their pets, contact details and every call in one
  place.
- **Shot and check-up follow-ups** (step 2): A follow-up dated for each pet's next shots or check-up, set again after
  each visit.
- **Clients who stopped coming** (step 4): Owners past their usual time between paid visits, before a pet misses its
  care.
- **Pet cards with vaccine history** (step 7, Your trade's own records): Each pet's shots, weight and due dates, with a
  printable vaccine record.
- **Reminders sent to owners** (step 7, Group messages and special dates): Shot, deworming and heartworm reminders sent
  before each is due.
- **Wellness plans paid monthly** (step 7, Memberships and packages): Yearly care paid monthly: shots, check-ups and
  dental, with what's used.
- **Farm visit rounds** (step 7, Jobs and site visits): Plan farm visits by parish, with herd numbers and what was done.
- **Medical notes and lab results** (later): Full clinical records for animals belong in your veterinary system.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): WhatsApp an owner that Bella is due for her shots in one tap, and log when
  they're bringing her.
- **Follow-ups that repeat** (step 2): Monthly heartworm reminders repeat on their own, and each nurse gets a morning
  list.
- **Keep customers coming back** (step 4): See owners At risk or Lapsed, so the front desk calls before a pet misses its
  shots.
- **Photo to data** (step 6): Snap a new owner's filled-in contact form and Conroy adds them as a client for you to
  confirm.
- **Sell online through Whop** (in Meet Conroy): Sell pet food, flea treatment and toys online through Whop, with
  checkout shown as powered by Whop.

#### Private hospitals and medical travel

For private hospitals, surgical centres and medical travel desks serving local and overseas patients.

*Examples:* Private hospital, Day surgery centre, Medical travel desk, Maternity hospital, Surgical and scan centre,
Dialysis centre.

- **Words:** patients (for customers) and care packages (for deals).
- **Sales stages:** Enquiry → Doctor referral → Quote sent → Booked; won: **Treated**; lost: **Did not go ahead**.
- **Extra details on each patient:** Referring doctor · Treatment of interest · Home country · Travel dates · Insurer ·
  Quote value · OK to send reminders.
- **Suggested follow-ups:** Reply to every overseas enquiry within a day; Call the referring doctor after each patient
  is treated; Check on the patient a week after they go home.
- **Sample business:** Seaview Private Hospital.
- **Good to know:** Hospitals must be registered with the health ministry (the Ministry of Health and Wellness in
  Jamaica); health details are sensitive data, so keep clinical records in a hospital system.

Features:

- **Patient enquiry records** (step 2): Each enquiry with contact details, referring doctor and every call and email.
- **Enquiry to treatment stages** (step 2): Each enquiry from referral to quote, booked and treated.
- **Referring doctor records** (step 2): Doctors who refer patients, with visits and thank-you follow-ups.
- **Referrals by doctor** (step 4): Which doctors and sources send the most patients, month by month.
- **Treatment packages and quotes** (step 7, Quotes, prices and measurements): Package prices for surgery, stay and
  tests, quoted to each patient.
- **Travel and insurer papers** (step 7, Paperwork checklists): Insurer approval, travel papers and reports, ticked off
  for each overseas patient.
- **Partner facilitators** (step 7, Partners and commissions): Agencies and insurers that send patients, and fees owed
  each way.
- **Medical records** (later): Clinical notes and results need a hospital records system.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): WhatsApp an overseas patient their arrival plan in one tap, and log their
  flight time.
- **Bank-style safety** (step 3): Patient enquiries get two-step sign-in, a log nobody can edit and an alert if someone
  opens too many.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes clear package replies to enquiries, for your team to check
  before sending.
- **Departments and org chart** (step 3): Patient relations, finance and referral staff each see their own department's
  patients; the owner can "View as" anyone.
- **QuickBooks Online** (step 5): Package deposits, insurer payments and balances kept in step with QuickBooks Online.

### Farming, making and trade

Farms, food and drink makers, tailors, printers, factories, wholesalers and exporters.

Industries: [Machinery and equipment dealers](#machinery-and-equipment-dealers) · [Farms and fresh
produce](#farms-and-fresh-produce) · [Agro-processors and food makers](#agro-processors-and-food-makers) · [Fashion,
tailoring and sewing](#fashion-tailoring-and-sewing) · [Crafts, handmade and home
goods](#crafts-handmade-and-home-goods) · [Printing, signs and business centres](#printing-signs-and-business-centres) ·
[Wholesale and distribution](#wholesale-and-distribution) · [Manufacturing and factories](#manufacturing-and-factories)
· [Importers and exporters](#importers-and-exporters) · [Customs brokers and freight
forwarders](#customs-brokers-and-freight-forwarders) · [Medicine and medical supply
sales](#medicine-and-medical-supply-sales) · [Rum, beer and drinks makers](#rum-beer-and-drinks-makers) · [Farm supply
and feed stores](#farm-supply-and-feed-stores) · [Quarries and aggregates](#quarries-and-aggregates)

#### Machinery and equipment dealers

For dealers that sell, rent and service generators, farm machines, tools and heavy equipment.

*Examples:* Generator dealer, Farm machinery dealer, Tool and equipment rental, Heavy equipment dealer, Water pump
supplier, Commercial kitchen equipment, Forklift dealer, Air-conditioning equipment supplier.

- **Words:** customers (for customers) and deals (for deals).
- **Sales stages:** Enquiry → Visit or demo → Quote sent → Order or loan approved; won: **Delivered**; lost: **Lost**.
- **Extra details on each customer:** Customer type · Machines owned · Serial number · Hour meter reading · Last service
  date · Warranty end date · Rents from us · Site location.
- **Suggested follow-ups:** Follow up on quotes after 3 days; Remind owners when their machine's service is due; Check
  in with generator owners before hurricane season.
- **Sample business:** Spur Tree Equipment & Power.

Features:

- **Customers and their machines** (step 2): Each customer with the machines they own, models and serial numbers.
- **Quote follow-up** (step 2): Track every quote through demo, approval and delivery, with reminders to call.
- **Parts and service sales** (step 2): Record parts and service sold to each customer, line by line.
- **Sales and service teams** (step 3): Sales, parts and service are departments, each seeing its own customers.
- **Sales by machine type** (step 6): Ask 'Which machines, parts and services brought in the most this year?' and get
  the answer.
- **Machine records by serial number** (step 7, Equipment and warranties): Every machine's sale date, service visits and
  parts history in one place.
- **Service due by hours or date** (step 7, Equipment and warranties): A list of machines due for service from their
  hours or last service date.
- **Warranty tracking** (step 7, Equipment and warranties): Warranty dates for each machine, checked before you charge
  for a repair.
- **Rental bookings and returns** (step 7, Rentals and vehicles): Which machine is out, with whom, until when, and its
  condition on return.

Conroy extras:

- **Follow-ups that repeat** (step 2): Monthly service check-ins repeat for each machine owner, and a daily email of who
  to call.
- **Photo to data** (step 6): Snap a buyer's business card at a trade show and Conroy adds them as a lead for you to
  confirm.
- **Departments and org chart** (step 3): Sales, parts and service are departments, each seeing its own customers; the
  owner can 'View as' anyone.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the quote follow-up and the trade-up offer for owners of
  older machines.
- **Ask in plain words** (step 6): Ask 'How many deals are at the quote stage?' or 'Which generators sold most this
  year?'.

#### Farms and fresh produce

For farmers and growers selling to hotels, restaurants, supermarkets, vendors and packing houses.

*Examples:* Vegetable farm, Fruit farm, Poultry and egg farm, Pig or goat farm, Fish farm, Greenhouse grower, Coffee or
cocoa farm, Fisher selling to hotels.

- **Words:** buyers (for customers) and orders (for deals).
- **Sales stages:** New buyer → Availability sent → Order placed → Picked and packed; won: **Delivered and paid**; lost:
  **Lost**.
- **Extra details on each buyer:** Buyer type · Crops they buy · Usual weekly amount · Delivery day · Grade wanted ·
  Pays by · Needs farm papers.
- **Suggested follow-ups:** Send buyers the availability list every Monday; Call buyers who skipped a week; Chase
  payment for deliveries older than 14 days.
- **Sample business:** Santa Cruz Fresh Farms.

Features:

- **Buyers and what they take** (step 2): Every hotel, restaurant and vendor with the crops and amounts they usually
  buy.
- **Weekly orders** (step 2): Record each buyer's order by crop and weight, with a follow-up that repeats each week.
- **Who's due to order** (step 4): See buyers who usually order by now but haven't called.
- **Sales by crop and buyer** (step 6): Ask 'Which crops earned the most this quarter?' or 'Which buyers spent the
  most?' and get the list.
- **Weekly availability list** (step 7, Group messages and special dates): Send this week's crops, sizes and prices to
  all your buyers at once.
- **Harvest pick list** (step 7, Stock, batches and special orders): Add up all confirmed orders into one picking list
  for the field team.
- **Prices by buyer type** (step 7, Quotes, prices and measurements): Separate prices for hotels, supermarkets and
  market vendors, filled in on their own.
- **Field and batch records** (step 7, Stock, batches and special orders): Which field and picking date each delivery
  came from, for buyers who check.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): Open a hotel chef's WhatsApp in one tap to send this week's crops, then log
  the order they give you.
- **Photo to data** (step 6): Snap a buyer's receiving slip or a handwritten order; Conroy fills it in and you confirm
  the weights.
- **Follow-ups that repeat** (step 2): A repeating Monday reminder to call each hotel and restaurant for the week's
  order.
- **Ask in plain words** (step 6): Ask 'Who bought the most scotch bonnet this year?' or 'Which hotels are due to
  reorder?'.
- **Digital first** (in Meet Conroy): Run your sales from your phone in the field: no office and no computer, just
  buyers and orders.

#### Agro-processors and food makers

For businesses that turn crops into packaged goods: sauces, seasonings, juices, snacks and coffee.

*Examples:* Sauce and seasoning maker, Juice maker, Snack and chips maker, Coffee roaster, Bakery supplying shops, Jams
and preserves, Spices and herbs packer, Dried fruit maker.

- **Words:** customers (for customers) and orders (for deals).
- **Sales stages:** New store or buyer → Samples given → Tasting or trial → First order; won: **Regular orders**; lost:
  **Not stocking**.
- **Extra details on each customer:** Buyer type · Products they stock · Usual order (cases) · Samples given on ·
  Promotion running · Payment terms · Buyer's country · Last batch number sent.
- **Suggested follow-ups:** Follow up a week after samples or a tasting; Call stores before their usual restock date;
  Remind you 60 days before a food safety certificate expires.
- **Sample business:** Bog Walk Sauce & Spice Co..
- **Good to know:** Food makers need health and food safety approvals, and export markets ask for extra certificates and
  labels.

Features:

- **Stores, distributors and exporters** (step 2): Every buyer of your products with their contacts, orders and what's
  on their shelf.
- **Samples and tastings** (step 2): Log samples and tasting days, with a reminder to get the buyer's answer.
- **Store visits and shelf checks** (step 2): Log each visit: stock on the shelf, the price and what needs restocking.
- **Stores due to restock** (step 4): See stores past their usual reorder time and those that quietly stopped.
- **Sales by product and store** (step 6): Ask 'Which flavours and sizes sold best this month?' or 'Which stores bought
  the most?' and get the list.
- **Batch tracking** (step 7, Stock, batches and special orders): Know which batch went to which customer, so a recall
  takes minutes.
- **Promotions calendar** (step 7, Events and tickets): In-store promotions and tastings with dates, prices and the
  store contact.
- **Certificate renewals** (step 7, Policies, contracts and renewals): A reminder before food safety, health and export
  certificates run out.

Conroy extras:

- **Conroy the salesperson** (in Meet Conroy): Conroy writes your pitch to a supermarket buyer and the follow-up after
  your tasting day.
- **Photo to data** (step 6): Snap a store's purchase order or a delivery slip; Conroy fills in the order and you
  confirm.
- **Keep customers coming back** (step 4): See which stores are due to restock your products and which have quietly
  stopped ordering.
- **Sell online through Whop** (in Meet Conroy): Sell gift packs and bundles online with checkout powered by Whop.
- **Made for your country** (step 1 and Meet Conroy): Guidance on registering your food business and on tax, with your
  currency and time zone set.

#### Fashion, tailoring and sewing

For tailors, dressmakers and designers who make clothes to measure or sell their own label.

*Examples:* Tailor, Dressmaker, Fashion designer, School uniform maker, Bridal and gown maker, Alterations shop,
Embroidery shop, Clothing label.

- **Words:** clients (for customers) and orders (for deals).
- **Sales stages:** Enquiry → Measured → Deposit paid → Cutting and sewing → Fitting; won: **Collected**; lost:
  **Cancelled**.
- **Extra details on each client:** Measurements · Date measured · Garment type · Fabric and colour · Event date ·
  Fitting date · Deposit paid · Balance owing · Style photo.
- **Suggested follow-ups:** Remind the client of her fitting the day before; Ask for the balance when the outfit is
  ready; Check in with past clients before back-to-school and the holidays.
- **Sample business:** Linstead Stitch & Style.

Features:

- **Client notes with sizes** (step 2): Each client's sizes and style notes with every call and message, ready for the
  next order.
- **Orders through every step** (step 2): From measured to deposit, sewing, fitting and collected, at a glance.
- **Shops that stock your label** (step 2): Boutiques that carry your clothes, with every order and a reorder follow-up.
- **Clients due for something new** (step 4): See good clients you haven't sewn for in a while.
- **Measurement forms and history** (step 7, Your trade's own records): Measurement forms for each garment and how a
  client's sizes changed over time.
- **Fittings calendar** (step 7, Appointments and bookings): Book fittings on a calendar with a reminder the day before.
- **Deposits and balances** (step 7, Deposits and payment plans): Deposit, payments and balance on every order, shown
  before you hand it over.
- **Group and uniform orders** (step 7, Projects and progress): One school or wedding party, many people and sizes, in a
  single order.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): Message a client that her dress is ready for fitting in one tap, then log the
  time she's coming.
- **Photo to data** (step 6): Snap a handwritten order with the style and price and Conroy fills in the sale for you to
  check.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the message for clients with events coming up, and your
  offer for the next season.
- **Sell online through Whop** (in Meet Conroy): Sell ready-made pieces and patterns online with checkout powered by
  Whop.
- **Follow-ups that repeat** (step 2): Repeat follow-ups for fittings and balances, with a daily email of what's due.

#### Crafts, handmade and home goods

For makers who sell handmade goods at markets, online, to gift shops and by custom order.

*Examples:* Craft market vendor, Candle maker, Soap and body products maker, Woodcarver, Basket and straw work, Pottery
and ceramics, Handmade jewellery, Artist selling prints.

- **Words:** customers (for customers) and orders (for deals).
- **Sales stages:** Enquiry → Design agreed → Deposit paid → Making it; won: **Delivered**; lost: **Did not go ahead**.
- **Extra details on each customer:** Where we met · Custom request · Colours and scents liked · Occasion date · Stocks
  our goods · Pieces left with them · Deposit paid · Ships overseas.
- **Suggested follow-ups:** Check on consignment shops at the end of each month; Follow up with market buyers a week
  later; Invite past buyers before Christmas and Mother's Day.
- **Sample business:** Treasure Beach Craft Studio.

Features:

- **Market and online buyers in one list** (step 2): Add buyers you meet at craft markets and online, with what they
  liked.
- **Custom orders step by step** (step 2): From design agreed to deposit, making and delivered, so nothing is forgotten.
- **Shops and hotels that stock you** (step 2): Gift shops and hotel shops that carry your work, with each order and
  visit.
- **Repeat buyers** (step 4): See who buys from you again and who hasn't been back.
- **Sales by month and market** (step 4): Know your busy season and which markets bring you buyers.
- **Consignment tracker** (step 7, Stock, batches and special orders): What's sitting in each shop, what sold and what
  payment to collect.
- **Wholesale price list** (step 7, Quotes, prices and measurements): Shop prices and smallest orders, sent to stockists
  in one tap.
- **Deposits and balances** (step 7, Deposits and payment plans): Deposit and balance on each custom piece, shown before
  you hand it over.
- **Market days and stall bookings** (step 7, Events and tickets): Craft fairs and markets you've booked, the stall fee
  and what sold at each.

Conroy extras:

- **Digital first** (in Meet Conroy): Run your craft business from your phone: take orders and customer details right at
  the market stall.
- **Sell online through Whop** (in Meet Conroy): Sell your pieces online with checkout powered by Whop, so visitors can
  reorder after they fly home.
- **One-tap call and WhatsApp** (step 2): Open the buyer's WhatsApp in one tap to send a photo of the finished piece,
  and log when they'll collect.
- **Your own brand** (built in step 1): Your own logo and colours on every screen and printed order, so your small
  business looks established.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the message to a gift shop owner and the follow-up after
  they see your samples.

#### Printing, signs and business centres

For print shops, sign makers, T-shirt and branded item printers, and business centres doing copies.

*Examples:* Print shop, Sign and banner maker, T-shirt and uniform printing, Vehicle wraps and decals, Large-format
printing, Branded gifts and embroidery, Funeral and event programmes, Business centre for copies and forms.

- **Words:** customers (for customers) and jobs (for deals).
- **Sales stages:** Request in → Quote sent → Proof sent → Proof approved → Printing; won: **Done and collected**; lost:
  **Lost**.
- **Extra details on each customer:** Customer type · Item · Size and quantity · Material · Artwork files · Needed by ·
  Proof approved on · Deposit paid · Installation needed · Usually reorders.
- **Suggested follow-ups:** Chase an unapproved proof after one day; Tell the customer the day their job is ready for
  collection; Remind schools and churches six weeks before their yearly events.
- **Sample business:** Liguanea Print & Sign.

Features:

- **Jobs from request to collected** (step 2): Quote, proof, approved, printing and collected, so every job is accounted
  for.
- **Deadlines on every job** (step 2): Each job shows the date the customer needs it, in red once it's late.
- **Quote and proof follow-ups** (step 2): A follow-up for every quote and unapproved proof, and a reminder email each
  morning.
- **Regulars due to reorder** (step 4): Regular buyers like schools, churches and shops, listed when their usual order
  is due.
- **Deposits and balances** (step 5): Deposits, invoices and balances kept in step with QuickBooks.
- **Price calculator for quotes** (step 7, Quotes, prices and measurements): Price jobs by size, material and quantity,
  with setup and design charges.
- **Proof approvals** (step 7, Projects and progress): Send the proof, get a clear yes in writing and keep it on the
  job.
- **Production board** (step 7, Projects and progress): See each job: designing, printing, finishing or ready, with due
  dates.
- **Reprint a past job** (step 7, Quotes, prices and measurements): Copy last year's job with the same artwork, sizes
  and prices.
- **Installation schedule** (step 7, Jobs and site visits): Book sign and wrap installs with the address, crew and
  photos when done.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): Open the customer's WhatsApp in one tap to send the proof, then log 'approved,
  print 200' for the print room.
- **Photo to data** (step 6): Snap a handwritten print order and Conroy fills in the items, quantities and prices for
  you to confirm.
- **Keep customers coming back** (step 4): See schools, churches and shops due to reorder for back-to-school or
  Christmas, and call them first.
- **Departments and org chart** (step 3): The front desk and print room each see the customers given to them; the owner
  can 'View as' anyone.
- **Sell online through Whop** (in Meet Conroy): Sell business cards, flyers and shirt orders online through Whop, with
  checkout shown as powered by Whop.

#### Wholesale and distribution

For businesses that supply shops, bars, restaurants and hotels by the case, with reps or vans.

*Examples:* Food and drinks distributor, Wholesale shop, Beverage distributor, Cleaning supplies distributor, Office
supplies wholesaler, Cosmetics distributor, Packaging supplier, Snacks van sales.

- **Words:** customers (for customers) and orders (for deals).
- **Sales stages:** New shop found → First visit → Price list sent → Trial order; won: **Regular customer**; lost: **Not
  buying**.
- **Extra details on each customer:** Business type · Route or area · Visit day · Credit terms · Credit limit · Price
  level · Tax number · Best time to visit.
- **Suggested follow-ups:** Call shops two days before their usual reorder day; Chase invoices that are 7 days past due;
  Visit new shops a week after their first order.
- **Sample business:** Clarendon Case Lot Distributors.
- **Good to know:** Selling alcohol or tobacco wholesale needs a licence, and food must be stored to health rules.

Features:

- **Customers by route and visit day** (step 2): Tag each shop with its route and day, so reps know exactly who to see
  today.
- **Visit log** (step 2): Reps log each visit: what was ordered, what's low on the shelf and what the owner said.
- **Orders with items and prices** (step 2): Record each order line by line, ready for the van and for invoicing.
- **Each rep sees their own route** (step 3): Reps see only their shops; managers see every route and set targets.
- **Due to reorder** (step 4): See shops past their usual reorder time, so reps call before they run out.
- **Sales by rep** (step 4): Each rep's sales against target, month by month, and who is growing.
- **Price levels by customer** (step 7, Quotes, prices and measurements): Wholesale, retail and special prices that fill
  in on their own for each shop.
- **Credit limits and overdue warnings** (step 7, Deposits and payment plans): A warning before an order takes a shop
  past its limit or while invoices are overdue.
- **Van routes and load lists** (step 7, Deliveries and routes): Plan each day's stops in order and print what to load
  on the van.

Conroy extras:

- **Departments and org chart** (step 3): Each rep or van driver sees only the shops given to them; you can 'View as'
  any rep to check their day.
- **Keep customers coming back** (step 4): Know which shops are due to reorder and which have gone quiet, route by
  route.
- **Photo to data** (step 6): Snap a shop's handwritten order or a signed delivery slip; Conroy fills in the order and
  you confirm.
- **QuickBooks Online** (step 5): Invoices, payments and what each shop owes stay in step with QuickBooks Online.
- **Bank-style safety** (step 3): An alert if someone opens or downloads too many customer records, so your list stays
  yours.

#### Manufacturing and factories

For small factories and workshops that make goods to order or in batches for other businesses.

*Examples:* Metal works and grills, Block and concrete maker, Cleaning products maker, Plastic goods maker, Packaging
maker, Garment factory, Water tank maker, Furniture factory.

- **Words:** customers (for customers) and orders (for deals).
- **Sales stages:** Price request → Quote sent → Sample approved → Order confirmed → In production; won: **Delivered**;
  lost: **Lost**.
- **Extra details on each customer:** Customer type · What they need made · Usual order size · Days to deliver promised
  · Drawings or specs · Payment terms · Deposit needed · Next reorder expected.
- **Suggested follow-ups:** Chase quotes with no answer after 5 days; Ask for feedback a week after delivery; Call
  regular buyers a month before their usual reorder.
- **Sample business:** Portmore Steel & Grill Works.
- **Good to know:** Goods must meet national standards (the Bureau of Standards Jamaica), and food makers need health
  approval.

Features:

- **Price requests to orders** (step 2): Follow every price request from first ask to quote, sample and confirmed order.
- **Orders on the shop-floor board** (step 2): Move each order to In production and Delivered so office and floor see
  where it is.
- **Each person sees their own customers** (step 3): Sales and floor staff each see the customers given to them; the
  owner sees all.
- **Repeat orders coming up** (step 4): See which customers usually reorder this month, so you can buy materials in
  time.
- **Sales by product and customer** (step 6): Ask 'Which products and customers brought in the most this month?' and get
  the answer.
- **Quotes from materials and labour** (step 7, Quotes, prices and measurements): Build a quote from materials, labour
  and the delivery time you can promise.
- **Sample tracking** (step 7, Stock, batches and special orders): Record which sample went to whom and get reminded to
  ask for their answer.
- **Drawings and specs on each order** (step 7, Projects and progress): Keep the customer's drawings, photos and
  sign-off with the order.
- **Batch and quality records** (step 7, Stock, batches and special orders): Which batch went to which customer, with
  quality checks, so a complaint is traced fast.

Conroy extras:

- **Photo to data** (step 6): Snap a customer's purchase order and Conroy fills in the order lines for you to check.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the note that goes with your quote and the follow-up that
  turns a sample into an order.
- **Departments and org chart** (step 3): Sales and floor staff each see the customers given to them; the owner can
  'View as' anyone.
- **Ask in plain words** (step 6): Ask 'How many orders are waiting at the quote stage?' or 'Who ordered the most this
  year?'.
- **QuickBooks Online** (step 5): Confirmed orders become QuickBooks Online invoices, and payments and balances come
  back in step.

#### Importers and exporters

For businesses that buy from or sell to other countries, by container, barrel, air or courier.

*Examples:* Food and sauce exporter, Coffee exporter, General goods importer, Building materials importer, Fruit and
produce exporter, Handicraft exporter.

- **Words:** buyers (for customers) and orders (for deals).
- **Sales stages:** Buyer enquiry → Samples sent → Price and terms agreed → Order confirmed → Shipped; won: **Paid in
  full**; lost: **Lost**.
- **Extra details on each buyer:** Country · Buyer type · Currency · Shipping terms · How they pay · Port or airport ·
  Certificates needed · Next shipment date.
- **Suggested follow-ups:** Check in 10 days after samples arrive; Remind the buyer before the next sailing date; Chase
  payment when the goods reach port.
- **Sample business:** St. Elizabeth Spice & Sauce Exports.
- **Good to know:** Imports and exports need licences, customs papers and health certificates; Conroy tracks them but
  does not issue them.

Features:

- **Buyers and suppliers by country** (step 2): Each buyer with their country, contacts and every email, call and
  WhatsApp.
- **Trade show contacts** (step 2): Add buyers met at trade shows and follow up before they forget you.
- **Stages from enquiry to paid** (step 2): Samples, terms, confirmed, shipped and paid, so nothing stalls unnoticed.
- **Buyers due to reorder** (step 4): See overseas buyers past their usual order time.
- **Sales by product and buyer** (step 6): Ask 'Which products and buyers brought in the most this year?' and compare
  with last year.
- **Shipment tracker** (step 7, Deliveries and routes): Container or air waybill number, sailing and arrival dates and
  status for each order.
- **Shipping papers checklist** (step 7, Paperwork checklists): Invoice, packing list, certificate of origin, health
  certificate: tick off what's ready.
- **Quotes in the buyer's currency** (step 7, Quotes, prices and measurements): Price lists and quotes in US dollars,
  Canadian dollars, pounds or euros.
- **Licence and certificate renewals** (step 7, Policies, contracts and renewals): A reminder before each export licence
  or certificate runs out.

Conroy extras:

- **Photo to data** (step 6): Snap a buyer's card from a trade show and Conroy adds them as a lead for you to confirm.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the first email to a new overseas buyer and the follow-up
  after your samples land.
- **Made for your country** (step 1 and Meet Conroy): Your home currency and time zone, with guidance on registering as
  an exporter and on tax at home.
- **Ask in plain words** (step 6): Ask 'Which buyers ordered the most this year?' or 'How many orders are waiting for
  payment?'.
- **Follow-ups that repeat** (step 2): Monthly reminders repeat for each regular buyer, and a daily email of who to
  chase.

#### Customs brokers and freight forwarders

For licensed customs brokers, freight forwarders and shipping agents clearing goods for importers.

*Examples:* Customs broker, Freight forwarder, Shipping agent, Car import clearing, Package forwarding from Miami.

- **Words:** clients (for customers) and shipments (for deals).
- **Sales stages:** Enquiry → Quote sent → Papers received → Declaration filed; won: **Cleared and delivered**; lost:
  **Lost or cancelled**.
- **Extra details on each client:** Bill of lading or airway bill · Arrival date · Value of goods · Goods description ·
  Permits needed · Duties estimate · Port or airport · Client's tax number · Authority to act on file.
- **Suggested follow-ups:** Ask for the invoice and bill of lading a week before the goods arrive; Warn the client two
  days before storage charges start; Renew the client's yearly authority form a month before it ends.
- **Sample business:** Kingston Wharf Customs Brokerage.
- **Good to know:** Customs brokers must be licensed by the customs authority (the Jamaica Customs Agency in Jamaica),
  and declarations are filed in the customs system itself.

Features:

- **Client records** (step 2): Every importer with their tax number, usual goods and every call and message.
- **Shipment stages** (step 2): Move each shipment from quote to papers to declaration to cleared and delivered.
- **Follow-ups for papers** (step 2): A follow-up for each missing invoice or permit, and a reminder email each morning.
- **Regular importers** (step 4): See regular importers who have gone quiet and who is due a shipment.
- **Fees and duties paid for clients** (step 5): Your fees and the duties you paid for the client, kept in step with
  QuickBooks.
- **Shipment tracker** (step 7, Deliveries and routes): Each shipment with bill of lading, arrival date and status,
  shared with the client.
- **Documents checklist** (step 7, Paperwork checklists): Invoice, bill of lading, permits and authority form still
  needed for each shipment.
- **Storage charge warnings** (step 7, Deliveries and routes): Flag goods near the day storage charges start, so they're
  cleared in time.
- **Authority form renewals** (step 7, Policies, contracts and renewals): Each client's yearly authority for you to act,
  with a reminder before it ends.

Conroy extras:

- **Photo to data** (step 6): Snap a new importer's business card and Conroy adds them as a client lead for you to
  confirm.
- **One-tap call and WhatsApp** (step 2): WhatsApp a client that their goods have cleared or a permit is missing, in one
  tap, and log it.
- **Follow-ups that repeat** (step 2): Repeating follow-ups chase missing invoices and permits until they arrive, with a
  morning list.
- **Keep customers coming back** (step 4): See importers who usually ship monthly but have gone quiet, and check in
  before they use another broker.
- **Ask in plain words** (step 6): Ask "Which importers are due to send their next shipment?" and get the list to call.

#### Medicine and medical supply sales

For medicine distributors, medical reps and sellers of medical equipment and supplies to clinics.

*Examples:* Medicine distributor, Medical sales rep, Medical equipment supplier to clinics, Hospital supply company,
Dental and lab supplies, Generic medicines importer, Surgical and wound care supplies.

- **Words:** accounts (for customers) and orders (for deals).
- **Sales stages:** New account → Rep visit done → Samples left → Trial order; won: **Regular account**; lost: **Not
  buying**.
- **Extra details on each account:** Account type · Speciality · Buyer's licence checked · Territory · Visit every ·
  Last rep visit · Credit terms · Buyer's phone.
- **Suggested follow-ups:** Visit or call each regular account once a month; Follow up a week after leaving samples;
  Check a buyer's licence a month before it ends.
- **Sample business:** Caribbean Care Medical Supplies.
- **Good to know:** Medicines may be sold only to licensed buyers (in Jamaica, under the Pharmacy Council and the
  Ministry of Health and Wellness), and no patient details belong here.

Features:

- **Doctor and pharmacy accounts** (step 2): Each doctor, pharmacy and hospital buyer with contacts, licence checked and
  every visit.
- **Rep visit log and follow-ups** (step 2): Reps log each visit and the next step, with a follow-up in their morning
  email.
- **Orders with product lines** (step 2): Record each order line by line, so you know what every account buys.
- **Each rep's own accounts** (step 3): Reps see only the accounts given to them; sales managers see their team's.
- **Accounts due to reorder** (step 4): Pharmacies and clinics past their usual reorder time, so the rep calls first.
- **Sales by rep** (step 4): Which reps bring in the most, month by month, against their targets.
- **Samples given** (step 7, Stock, batches and special orders): Which samples each doctor received, with batch and
  date, and a follow-up to ask.
- **Territory visit plan** (step 7, Deliveries and routes): Each rep's visits for the week grouped by area, so every
  account is seen on time.
- **Buyers' licences on file** (step 7, Policies, contracts and renewals): Each buyer's pharmacy or clinic licence with
  its end date, checked before you sell.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): WhatsApp a pharmacy buyer that their order is on the van in one tap, and log
  the delivery time.
- **Keep customers coming back** (step 4): See pharmacies and clinics that usually order monthly but have gone quiet,
  before a rival rep wins them.
- **Departments and org chart** (step 3): Each rep sees only their own accounts, sales managers see their team, and the
  owner can "View as" anyone.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the visit follow-up and the new-product note for doctors,
  for you to check before sending.
- **Bank-style safety** (step 3): Two-step sign-in and alerts on unusual opening protect your account list and buyers'
  licence details.

#### Rum, beer and drinks makers

For rum distilleries, craft breweries, wine, liqueur and drinks makers selling to bars and shops.

*Examples:* Rum distillery, Craft brewery, Wine and liqueur maker, Sorrel and ginger beer maker, Bottled punch maker,
Craft spirits brand, Tasting room and tours.

- **Words:** accounts (for customers) and orders (for deals).
- **Sales stages:** New account → Samples tasted → Price list sent → First order; won: **Regular account**; lost: **Not
  stocking**.
- **Extra details on each account:** Account type · Liquor licence seen · Products stocked · Usual order (cases) ·
  Buyer's country · Payment terms · Promotion running.
- **Suggested follow-ups:** Follow up a week after a tasting; Call accounts before their usual reorder date; Remind you
  60 days before a licence or certificate runs out.
- **Sample business:** Cockpit Country Craft Spirits.
- **Good to know:** Making and selling alcohol needs licences and excise registration with the tax and customs
  authorities, and alcohol may not be sold or marketed to minors.

Features:

- **Bar, hotel and shop accounts** (step 2): Each bar, hotel and shop with contacts, what they stock and every visit.
- **Orders with items** (step 2): Record each order by product and case, line by line.
- **Rep visits and tastings** (step 2): Log each visit and tasting, with a follow-up to get the buyer's answer.
- **Reorder due** (step 4): Accounts past their usual reorder time, so the rep calls first.
- **Sales by product and account** (step 6): Ask 'Which drinks sold most this month?' or 'Which accounts bought the
  most?' and get the list.
- **Tastings and tours** (step 7, Events and tickets): Tasting room bookings, tour groups and event tastings, with who
  came.
- **Licence and excise renewals** (step 7, Policies, contracts and renewals): Spirit licences, excise and export
  certificates with end dates and reminders.
- **Batch tracking** (step 7, Stock, batches and special orders): Which batch went to which account, so a recall takes
  minutes.

Conroy extras:

- **Keep customers coming back** (step 4): See bars and shops that usually reorder monthly but have gone quiet, before a
  rival brand takes the shelf.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the pitch to a hotel bar manager and the follow-up after a
  tasting.
- **Sell online through Whop** (in Meet Conroy): Sell gift packs, tasting tickets and tour places online through Whop,
  with checkout shown as powered by Whop.
- **One-tap call and WhatsApp** (step 2): WhatsApp a bar manager this month's offer in one tap, and log the order they
  give you.

#### Farm supply and feed stores

For agro-dealers and feed stores selling seed, feed, fertiliser and farm chemicals to farmers.

*Examples:* Farm store, Feed and livestock supplies, Seed and fertiliser dealer, Farm chemicals counter, Farm and garden
hardware, Poultry supplies, Irrigation supplies.

- **Words:** farmers (for customers) and orders (for deals).
- **Sales stages:** New enquiry → Price given → Order placed → Collected or delivered; won: **Paid**; lost: **Not
  buying**.
- **Extra details on each farmer:** Farm location · Crops or animals · Farm size · Planting season · Buys on credit ·
  Credit limit · Pays after harvest · Licence to buy chemicals.
- **Suggested follow-ups:** Call farmers a month before their planting season; Remind credit customers when their
  harvest is in; Tell feed buyers the day a delivery lands.
- **Sample business:** Christiana Farm and Feed Supplies.
- **Good to know:** Farm chemicals may be sold only under a Pesticides Control Authority licence in Jamaica (or your
  country's licence), and some only to licensed buyers.

Features:

- **Farmer accounts** (step 2): Each farmer with crops or animals, farm location and every order and call.
- **Orders with items** (step 2): Record each order of feed, seed and fertiliser, line by line.
- **Season follow-ups** (step 2): A follow-up dated before each farmer's planting season, in your morning email.
- **Reorder due** (step 4): Feed buyers past their usual reorder time, so you call before they run out.
- **Sales by product** (step 6): Ask 'Which seeds, feeds and fertilisers sold most this month?', so you stock up before
  the season.
- **Credit until harvest** (step 7, Deposits and payment plans): What each farmer owes, the credit limit and when they
  promised to pay.
- **Special orders** (step 7, Stock, batches and special orders): Seed and chemicals ordered in for a farmer, followed
  until collected.
- **Planting season messages** (step 7, Group messages and special dates): Tell farmers who grow a crop when its seed
  and fertiliser are in.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): WhatsApp a farmer 'your feed is in' in one tap, and log when they'll collect.
- **Keep customers coming back** (step 4): See poultry and pig farmers who usually buy feed every two weeks but haven't
  come in.
- **Ask in plain words** (step 6): Ask "Which feeds sold most this month?" or "Who's due to reorder?" and get the
  answer.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the planting-season offer and a polite note about money
  owed after harvest.
- **Digital first** (in Meet Conroy): Run farmer accounts and orders from your phone at the counter, with no extra
  computer to buy.

#### Quarries and aggregates

For quarries, sand and gravel suppliers and aggregate haulers selling to builders by the truckload.

*Examples:* Quarry, Sand and gravel supplier, Marl and fill supplier, Crushed stone plant, Aggregate trucking, River
sand dealer.

- **Words:** customers (for customers) and orders (for deals).
- **Sales stages:** Enquiry → Price given → Order placed → Delivered; won: **Paid**; lost: **Lost**.
- **Extra details on each customer:** Customer type · Site address · Material · Truckloads · Credit terms · Credit limit
  · Site contact.
- **Suggested follow-ups:** Confirm tomorrow's loads with the site the afternoon before; Chase invoices 30 days old;
  Call regular contractors who haven't ordered in two weeks.
- **Sample business:** Rio Cobre Sand and Gravel.
- **Good to know:** Quarrying needs a quarry licence (from the Mines and Geology Division in Jamaica) and environmental
  permits.

Features:

- **Contractor accounts** (step 2): Each contractor with sites, contacts and what they usually order.
- **Truck delivery tickets** (step 2): Record each delivery ticket as a sale, with material, loads and price.
- **Order follow-ups** (step 2): A follow-up for each quote and site order, in your morning email.
- **Contractors who've gone quiet** (step 4): Contractors past their usual time between orders.
- **Credit balances** (step 5): Invoices, payments and what each contractor owes, kept in step with QuickBooks Online.
- **Truck schedule** (step 7, Deliveries and routes): Each day's loads by truck and site, with tickets signed at the
  site.
- **Credit limit warnings** (step 7, Deposits and payment plans): A warning before an order takes a contractor past
  their limit.
- **Prices by material and distance** (step 7, Quotes, prices and measurements): Prices that fill in by material, load
  size and how far the site is.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): WhatsApp a site foreman the truck's arrival time in one tap, and log who
  signed for the load.
- **QuickBooks Online** (step 5): Delivery tickets, invoices and contractor balances kept in step with QuickBooks
  Online.
- **Keep customers coming back** (step 4): See contractors who usually order every week but have gone quiet, before
  another quarry wins them.
- **Photo to data** (step 6): Snap a signed delivery ticket and Conroy fills in the load as a sale for you to confirm.

### Property and building

Real estate, rentals, coworking, builders, roofers, architects, surveyors and cabinets.

Industries: [Real estate sales](#real-estate-sales) · [Rentals and property
management](#rentals-and-property-management) · [Construction and contractors](#construction-and-contractors) · [Roofing
and waterproofing](#roofing-and-waterproofing) · [Architects, engineers and
interiors](#architects-engineers-and-interiors) · [Land surveyors and valuers](#land-surveyors-and-valuers) · [Welding,
grills and gates](#welding-grills-and-gates) · [Cabinet and furniture makers](#cabinet-and-furniture-makers) ·
[Coworking and shared offices](#coworking-and-shared-offices)

#### Real estate sales

For real estate dealers, salespeople and developers selling homes, land and apartments.

*Examples:* Real estate agency, Independent salesperson, Housing scheme sales office, Land and lot sales, Apartment
developer, Commercial property broker, Agent for buyers living abroad.

- **Words:** clients (for customers) and sales (for deals).
- **Sales stages:** New enquiry → Viewing booked → Offer made → Sale agreement signed → Waiting on mortgage; won: **Sold
  and closed**; lost: **Lost or withdrawn**.
- **Extra details on each client:** Buying or selling · Budget or asking price · Areas wanted · Bedrooms wanted ·
  Mortgage pre-approved · Paying with · Lives abroad · Title volume and folio · Closing date · Commission agreed.
- **Suggested follow-ups:** Call the buyer the day after a viewing to ask what they thought; Check with the lawyer and
  the bank two weeks before the closing date; Send past clients a hello on the anniversary of their purchase.
- **Sample business:** Palmetto Grove Realty.
- **Good to know:** Dealers and salespeople must hold a Real Estate Board licence, and clients' deposits belong in a
  separate trust account.

Features:

- **Buyer and seller records** (step 2): Every buyer and seller with budget, areas wanted, notes and every call in one
  place.
- **Sales stages from enquiry to closing** (step 2): Move each sale from viewing to offer to closing, with the price and
  expected closing date.
- **Follow-ups after every viewing** (step 2): A follow-up for each viewing and offer, and a reminder email every
  morning.
- **Where your sales come from** (step 4): See which source brings sales: signs, social media, referrals or walk-ins.
- **Each salesperson's sales** (step 4): Each salesperson's sales against target, and how long sales take to close.
- **Property listings** (step 7, Listings and units): Each property with photos, price, bedrooms, area and status: for
  sale, under offer or sold.
- **Match buyers to new listings** (step 7, Listings and units): When a new listing comes in, see which buyers want that
  area, price and size.
- **Viewings calendar** (step 7, Appointments and bookings): Book viewings, send the address and time, and note what the
  buyer said after.
- **Closing checklist** (step 7, Paperwork checklists): Track the sale agreement, deposit, surveyor's report, valuation,
  mortgage letter and title.
- **Commission splits** (step 7, Partners and commissions): Each sale's commission split between your salespeople and
  any co-broker.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): Open a buyer's WhatsApp in one tap to send a new listing, then log whether
  they want a viewing.
- **Follow-ups that repeat** (step 2): A monthly check-in with every past client repeats on its own, so the next sale or
  referral comes to you.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the listing words, the message after a viewing and the
  nudge to make an offer.
- **Departments and org chart** (step 3): Each salesperson sees only their own clients; the owner can "View as" anyone.
- **Photo to data** (step 6): Snap a buyer's business card at an open house and Conroy adds them as a lead for you to
  confirm.

#### Rentals and property management

For landlords and property managers renting homes, apartments, rooms, shops and offices.

*Examples:* Property management company, Landlord with several units, Strata corporation manager, Apartment complex,
Commercial plaza, Student rooms, Holiday home manager, Room rentals.

- **Words:** tenants (for customers) and leases (for deals).
- **Sales stages:** New enquiry → Viewing booked → Application in → References checked; won: **Lease signed**; lost:
  **Lost or withdrew**.
- **Extra details on each tenant:** Property and unit · Monthly rent · Security deposit held · Rent due day · Lease
  start · Lease end · Emergency contact · Property owner · ID copy on file.
- **Suggested follow-ups:** Remind the tenant three days before rent is due; Follow up when rent is five days late;
  Start the renewal talk 60 days before the lease ends.
- **Sample business:** Coral Court Property Managers.
- **Good to know:** Tenant ID copies, references and bank details are personal data under Jamaica's Data Protection Act;
  keep only what you need.

Features:

- **Tenant records** (step 2): Each tenant with their unit, rent, deposit, ID checked and every call and message.
- **Enquiry to signed lease** (step 2): Track each enquiry from viewing to application to lease, and why some fell
  through.
- **Rent day follow-ups** (step 2): A follow-up that repeats each month before rent day, and a reminder email every
  morning.
- **Who is behind on rent** (step 5): Rent invoices, payments and balances kept in step with QuickBooks.
- **Units and vacancies** (step 7, Listings and units): Every building and unit, who lives there, and which units are
  empty and for how long.
- **Lease renewals** (step 7, Policies, contracts and renewals): Each lease end date flagged 60 days ahead so you can
  renew, change the rent or re-let.
- **Repair requests** (step 7, Requests and repairs): Log each repair a tenant reports, who is fixing it, the cost and
  when it was done.
- **Move-in and move-out checks** (step 7, Jobs and site visits): Room-by-room notes and photos at move-in and move-out,
  to settle deposits fairly.
- **Owner statements** (step 7, Partners and commissions): For managers: each owner's rent or bookings, money in, costs
  and what they are owed.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): Remind a tenant about rent by WhatsApp in one tap, and log the date they
  promised to pay.
- **QuickBooks Online** (step 5): Rent invoices, payments and arrears kept in step with QuickBooks Online, so balances
  always match.
- **Photo to data** (step 6): Snap a would-be tenant's enquiry card and Conroy adds them as a lead for you to confirm.
- **Ask in plain words** (step 6): Ask "What rent came in this month?" or "Which follow-ups are overdue?" and get the
  list.

#### Construction and contractors

For builders, general contractors and renovation teams, from home extensions to commercial jobs.

*Examples:* General contractor, Home builder, Renovations and extensions, Masonry and block work, Tiling and flooring,
Painting contractor, Shop and office fit-out, Civil works and roads.

- **Words:** clients (for customers) and jobs (for deals).
- **Sales stages:** New enquiry → Site visit done → Estimate sent → Negotiating; won: **Contract signed**; lost:
  **Lost**.
- **Extra details on each client:** Site address · Type of job · Estimated value · Building approval · Start date wanted
  · Deposit received · Payment stage · Architect or engineer · Site photos.
- **Suggested follow-ups:** Call the client a week after sending the estimate; Check in again three weeks later if there
  is still no answer; Ask for the next progress payment when a stage of the work is finished.
- **Sample business:** Redhills Construction & Renovations.
- **Good to know:** Building work needs approval from the local planning authority (the municipal corporation in
  Jamaica) before it starts.

Features:

- **Client and job records** (step 2): Every client with their sites, estimates, calls and notes in one place.
- **Estimate follow-ups** (step 2): A follow-up for every estimate so no job goes quiet, and a reminder email each
  morning.
- **Each foreman sees their own sites** (step 3): Foremen see only their sites and clients; the owner sees everything.
- **How many estimates you win** (step 4): See how many estimates you win, by month and by where the client came from.
- **Progress payments** (step 5): Deposit, progress and final invoices with balances, kept in step with QuickBooks.
- **Estimates from materials and labour** (step 7, Quotes, prices and measurements): Build an estimate from blocks,
  steel, cement and labour lines, and print it with your logo.
- **Changes the client asks for** (step 7, Projects and progress): Write down every change, the extra cost and the
  client's yes, before doing the work.
- **Site diary with photos** (step 7, Projects and progress): Daily notes and photos from site, so you and the client
  agree on progress.
- **Subcontractors list** (step 7, Staff, volunteers and shifts): Your masons, steelworkers, plumbers and electricians,
  with rates and who is busy.

Conroy extras:

- **Photo to data** (step 6): Snap a client's business card at a site meeting and Conroy adds them as a lead for you to
  confirm.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the follow-up after an estimate and the words that turn a
  "maybe" into a deposit.
- **QuickBooks Online** (step 5): Deposits, progress payments and balances for each job stay in step with QuickBooks.
- **Departments and org chart** (step 3): Each foreman sees only the clients given to them; the owner can "View as" any
  of them.

#### Roofing and waterproofing

For roofers and waterproofing crews: zinc, shingle and concrete roofs, gutters and storm repairs.

*Examples:* Roofing contractor, Zinc and steel roofing, Shingle roofing, Concrete roof waterproofing, Gutters and
fascia, Storm damage repairs, Roof painting and coating, Leak repairs.

- **Words:** customers (for customers) and jobs (for deals).
- **Sales stages:** New call → Roof inspected → Estimate sent → Waiting on insurer; won: **Job won**; lost: **Lost**.
- **Extra details on each customer:** Roof type · Roof size · Leak or damage notes · Storm damage · Insurer and claim
  number · Roof photos · Job value · Warranty ends.
- **Suggested follow-ups:** Follow up three days after sending an estimate; Offer a roof check to past customers before
  hurricane season; Call a month after the job to ask about leaks and get a review.
- **Sample business:** Topside Roofing & Waterproofing.

Features:

- **Customer and roof records** (step 2): Every customer with their roof type, past jobs, calls and notes in one place.
- **Estimate follow-ups** (step 2): A follow-up for each estimate, and a reminder email each morning.
- **Storm call list** (step 2): Tag customers by area so you can call them first after a hurricane.
- **How many estimates you win** (step 4): See how many estimates you win, by salesperson and by where the customer came
  from.
- **Estimates from roof size** (step 7, Quotes, prices and measurements): Price by roof size, pitch and material, with
  options to repair or replace.
- **Inspection photo reports** (step 7, Jobs and site visits): Photos of every problem with notes, put into a report for
  the owner or the insurer.
- **Insurance claim tracker** (step 7, Cases and files): Track the adjuster's visit, the approval and the payment for
  storm jobs.
- **Warranties and yearly checks** (step 7, Equipment and warranties): Warranty end dates, and a roof check offered
  before the rainy season.

Conroy extras:

- **Conroy the salesperson** (in Meet Conroy): Conroy writes the roof check offer before hurricane season and the
  follow-up after an estimate.
- **Photo to data** (step 6): Snap a homeowner's contact card from a storm drive and Conroy adds them as a lead for you
  to confirm.
- **One-tap call and WhatsApp** (step 2): Open the owner's WhatsApp in one tap to send roof photos abroad, and log their
  go-ahead.
- **Ask in plain words** (step 6): Ask "Which roof types sold most last year?" or "Where do our best leads come from?".

#### Architects, engineers and interiors

For architects, engineers, draughtsmen and interior designers, for homes, offices and hotels.

*Examples:* Architect, Building plans and drawings, Interior designer, Home decorator, Kitchen and bathroom designer,
Office fit-out designer, Hotel and villa interiors, Landscape architect, Structural or civil engineer.

- **Words:** clients (for customers) and projects (for deals).
- **Sales stages:** New enquiry → First meeting → Proposal sent → Fee agreed; won: **Deposit paid**; lost: **Lost**.
- **Extra details on each client:** Project type · Site or property address · Building budget · Design fee · Fee type ·
  Plans submitted on · Style notes · Drawings and mood boards · Referred by.
- **Suggested follow-ups:** Follow up a week after sending a proposal; Check on the plan approval every two weeks; Ask a
  happy client for a referral a month after handover.
- **Sample business:** Blue Lignum Design Studio.
- **Good to know:** Only registered architects may use the title or sign plans (the Architects Registration Board in
  Jamaica), and engineers must be registered too (the Professional Engineers Registration Board).

Features:

- **Client and project records** (step 2): Every client with their projects, meetings, calls and notes in one place.
- **Proposal follow-ups** (step 2): A follow-up for each proposal so a good project doesn't slip away.
- **Where your projects come from** (step 4): See which builders, past clients and referrers send you work.
- **Fee stages and invoices** (step 5): Invoice each stage of the fee and see what is still owed, kept in step with
  QuickBooks.
- **Project stages** (step 7, Projects and progress): Track each project through concept, drawings, approvals, building
  and handover.
- **Approvals tracker** (step 7, Paperwork checklists): Note when plans went to the municipal corporation and chase
  until approved.
- **Selections and design boards** (step 7, Projects and progress): The client's chosen tiles, paint, fixtures and
  furniture with prices and approvals.
- **Orders to suppliers** (step 7, Projects and progress): Order the client's furniture and finishes, and track deposits
  and delivery dates.

Conroy extras:

- **Your own brand** (built in step 1): Your logo and colours on printed quotes and statements and on your sign-in page,
  so clients see a real studio.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes a warm proposal letter and the nudge that turns a first
  meeting into a signed fee.
- **Photo to data** (step 6): Snap a developer's business card and Conroy adds them as a lead for you to confirm.
- **Follow-ups that repeat** (step 2): A monthly check-in with past clients and builders repeats on its own, so
  referrals keep coming.

#### Land surveyors and valuers

For land surveyors and valuers doing ID reports, subdivisions and valuations for buyers and banks.

*Examples:* Commissioned land surveyor, Valuation surveyor, Surveyor's ID reports, Subdivision surveys, Boundary checks
and disputes, Building inspection, Quantity surveyor, Mapping and drone surveys.

- **Words:** clients (for customers) and jobs (for deals).
- **Sales stages:** New request → Quote sent → Deposit paid → Site visit done; won: **Report delivered**; lost:
  **Lost**.
- **Extra details on each client:** Property address · Title volume and folio · Type of job · Ordered by · Bank or
  lender · Lawyer · Needed by · Fee · Report.
- **Suggested follow-ups:** Follow up on a quote two days after sending it; Remind the surveyor two days before a report
  is due; Offer an updated report when a client's report is nearly a year old.
- **Sample business:** Mandeville Land Surveys & Valuations.
- **Good to know:** Lenders and NHT accept ID reports only from commissioned land surveyors, and valuations only from
  their approved valuers.

Features:

- **Client and job records** (step 2): Every client, lawyer and bank with their jobs, calls and notes in one place.
- **Quote follow-ups** (step 2): A follow-up for each quote, and a reminder email each morning.
- **Who sends you work** (step 4): See which banks, lawyers and agents send you the most jobs.
- **Fees and balances** (step 5): Deposits, fees and balances kept in step with QuickBooks.
- **Jobs by due date** (step 7, Projects and progress): Every job with its due date, so nothing for a closing or a loan
  runs late.
- **Site visits by parish** (step 7, Jobs and site visits): Plan site visits by parish so the crew covers more jobs on
  each trip.
- **Report delivery log** (step 7, Projects and progress): Record when each report went to the client, bank or lawyer,
  and who received it.
- **Old report reminders** (step 7, Policies, contracts and renewals): Lenders, such as Jamaica's NHT, may refuse ID
  reports over a year old; offer an update in time.

Conroy extras:

- **Photo to data** (step 6): Snap a lawyer's or banker's business card and Conroy adds them as a contact for you to
  confirm.
- **Ask in plain words** (step 6): Ask "Which bank valuations are due this week?" and see them with their lawyers and
  dates.
- **Follow-ups that repeat** (step 2): A follow-up on every report due date, with a reminder email to each surveyor each
  morning.
- **Departments and org chart** (step 3): Field staff see only the clients given to them; the owner can "View as" anyone
  to check.

#### Welding, grills and gates

For welders and fabricators making grills, gates, rails, burglar bars, fences and steel structures.

*Examples:* Grill and burglar bar maker, Gates and gate motors, Rails and staircases, Steel fencing, Aluminium windows
and doors, Steel structures and roof frames, Mobile welding repairs, Barbecue pits and tanks.

- **Words:** customers (for customers) and jobs (for deals).
- **Sales stages:** New enquiry → Measured on site → Quote sent → Deposit paid; won: **Installed and paid**; lost:
  **Lost**.
- **Extra details on each customer:** Site address · What to make · Measurements · Design chosen · Material · Paint
  colour · Deposit paid · Install date.
- **Suggested follow-ups:** Follow up two days after sending a quote; Remind the customer of the balance before
  installation day; Offer a repaint or gate motor check a year after installation.
- **Sample business:** Old Harbour Grill & Gate Works.

Features:

- **Customer and job records** (step 2): Every customer with their jobs, designs, calls and notes in one place.
- **Quote follow-ups** (step 2): A follow-up for each quote, and a reminder email each morning.
- **Where customers come from** (step 4): See which jobs come from referrals, social media or passers-by.
- **Deposits and balances** (step 5): Deposits and balances for each job kept in step with QuickBooks.
- **Measurements and designs** (step 7, Quotes, prices and measurements): Each opening's size with the design photo, so
  the shop builds it right the first time.
- **Material list for each job** (step 7, Quotes, prices and measurements): Steel, rods, hinges and paint for each job,
  so you buy once.
- **Workshop board** (step 7, Projects and progress): See which jobs are being cut, welded, painted or ready to install.
- **Install photos** (step 7, Jobs and site visits): Photos of each finished job to show new customers your work.

Conroy extras:

- **Photo to data** (step 6): Snap a handwritten order for a grill or gate and Conroy fills in the job and price as a
  sale to confirm.
- **One-tap call and WhatsApp** (step 2): Open a customer's WhatsApp in one tap to send grill designs, then log the one
  they picked.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the quote message and the nudge that gets the deposit paid.
- **Digital first** (in Meet Conroy): Run the shop from your phone: customers, follow-ups and sales, no office computer
  needed.

#### Cabinet and furniture makers

For cabinet makers, joiners, upholsterers and kitchen and closet fitters who make to order.

*Examples:* Kitchen cabinets, Closets and wardrobes, Custom furniture, Upholstery, Wooden doors and windows,
Countertops, Office furniture, Mahogany and cedar woodwork.

- **Words:** customers (for customers) and orders (for deals).
- **Sales stages:** New enquiry → Measured → Design and quote sent → Deposit paid; won: **Delivered and fitted**; lost:
  **Lost**.
- **Extra details on each customer:** Item to make · Measurements · Wood or material · Finish and colour · Drawing or
  photo · Order value · Deposit paid · Promised delivery date.
- **Suggested follow-ups:** Follow up three days after sending the design and quote; Tell the customer a week before
  delivery and remind them of the balance; Ask for a review and photos a week after fitting.
- **Sample business:** Cedar Valley Woodworks.

Features:

- **Customers, orders and quote follow-ups** (step 2): Every customer with their orders and calls, and a follow-up for
  each quote in your morning email.
- **Where customers come from** (step 4): See which orders come from referrals, showrooms or social media.
- **Deposits and balances** (step 5): Deposits and balances for each order kept in step with QuickBooks.
- **Measurements and drawings** (step 7, Quotes, prices and measurements): Each order's sizes and approved drawing, so
  the workshop builds it right.
- **Workshop progress** (step 7, Projects and progress): See each order's stage: cutting, assembly, finishing and ready
  to fit.
- **Delivery and fitting schedule** (step 7, Jobs and site visits): Book deliveries and fitting days, and tell the
  customer in good time.
- **Warranty and after-care visits** (step 7, Equipment and warranties): Each kitchen or wardrobe's warranty date, with
  an after-care visit booked before it ends.
- **Hardware and finish choices** (step 7, Your trade's own records): The handles, hinges, wood and finish each customer
  chose, ready for repairs and repeat orders.

Conroy extras:

- **Photo to data** (step 6): Snap your handwritten order slip and Conroy fills in the customer and items as a sale for
  you to check.
- **One-tap call and WhatsApp** (step 2): Open the customer's WhatsApp in one tap to send photos of the finished piece,
  and log the delivery day.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the quote message and the follow-up that gets the deposit
  paid.
- **Sell online through Whop** (in Meet Conroy): Sell ready-made pieces and cushions online through Whop, with checkout
  shown as powered by Whop.

#### Coworking and shared offices

For coworking spaces, shared offices, virtual offices and meeting-room and studio hire.

*Examples:* Coworking space, Shared office building, Virtual office and mail address, Meeting and training room hire,
Podcast and photo studio hire, Hot desks for remote workers, Business centre with private offices.

- **Words:** members (for customers) and memberships (for deals).
- **Sales stages:** Enquiry → Tour booked → Trial day; won: **Member**; lost: **Did not join**.
- **Extra details on each member:** Plan · Company · Desk or office · Start date · Monthly fee · Plan renews on · Mail
  handling · Access card number.
- **Suggested follow-ups:** Follow up the day after a tour; Remind members a week before their plan renews; Tell members
  the day mail or a parcel arrives.
- **Sample business:** Harbour Street Workspace, Kingston.

Features:

- **Members and their companies** (step 2): Each member and their company with their plan, contacts and every call and
  message.
- **Tour to member stages** (step 2): Each enquiry from tour to trial day to member, with its monthly value.
- **Tour and trial follow-ups** (step 2): A follow-up after every tour and trial day, in your morning email.
- **Members who may leave** (step 4): Members whose monthly payment hasn't come in their usual time.
- **Monthly invoices** (step 5): Monthly membership invoices, payments and balances kept in step with QuickBooks Online.
- **Plans and day passes** (step 7, Memberships and packages): Hot desk, fixed desk and office plans, and day-pass packs
  with days used and left.
- **Meeting-room bookings** (step 7, Rooms, tables and seats): Book meeting rooms by the hour, so a room is never
  promised twice.
- **Tour bookings** (step 7, Appointments and bookings): Book tours on a calendar with a reminder the day before.
- **Mail and parcel notices** (step 7, Group messages and special dates): Tell a virtual-office member when mail or a
  parcel arrives.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): WhatsApp a new enquiry the tour time and directions in one tap, and log
  whether they came.
- **Keep customers coming back** (step 4): See members whose monthly payments have slowed, so you call before their desk
  goes empty.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the tour follow-up and the offer that turns a trial day
  into a membership.
- **Sell online through Whop** (in Meet Conroy): Sell day passes and meeting-room hours online through Whop, with
  checkout shown as powered by Whop.
- **QuickBooks Online** (step 5): Membership invoices, room hire and balances kept in step with QuickBooks Online.

### Travel, transport and logistics

Tours, taxis, car rental, couriers, warehouses, marinas, air charters and fuel stations.

Industries: [Tour operators and attractions](#tour-operators-and-attractions) · [Taxis, route taxis and
transport](#taxis-route-taxis-and-transport) · [Car rental](#car-rental) · [Travel agencies](#travel-agencies) ·
[Airport transfers and charter buses](#airport-transfers-and-charter-buses) · [Couriers, delivery and
freight](#couriers-delivery-and-freight) · [Boat charters and water sports](#boat-charters-and-water-sports) ·
[Warehousing and logistics](#warehousing-and-logistics) · [Marinas and yacht services](#marinas-and-yacht-services) ·
[Air charter and island flights](#air-charter-and-island-flights) · [Gas stations and fuel
accounts](#gas-stations-and-fuel-accounts)

#### Tour operators and attractions

For tour companies, excursions, attractions, adventure parks and local guides.

*Examples:* Day tour company, River rafting, Waterfall and nature attraction, Heritage and plantation tour, Zipline and
adventure park, Cruise ship excursions, Food and culture tour, Independent tour guide.

- **Words:** guests (for customers) and bookings (for deals).
- **Sales stages:** New enquiry → Tour offered → Deposit paid → Confirmed; won: **Toured and paid**; lost: **Cancelled
  or no-show**.
- **Extra details on each guest:** Tour date · Tour or package · Number in group · Pick-up hotel or port · Cruise ship
  and sail time · Booked through · Commission owed · Waiver signed · Home country · Phone while on the island.
- **Suggested follow-ups:** Confirm the pick-up time and place the evening before the tour; Ask for a review and photos
  the day after the tour; Check in each month with hotel desks and agents who send you guests.
- **Sample business:** Pimento Walk Adventure Tours.
- **Good to know:** Tour operators and attractions in Jamaica need a tourism licence and insurance, and signed waivers
  must be kept safe.

Features:

- **Guest records** (step 2): Every guest with tours taken, group size, where they stay and every message.
- **Booking stages** (step 2): Move each booking from enquiry to deposit to confirmed to toured, with its value.
- **Partners who send the most guests** (step 4): See which hotels, agents and cruise lines send the most guests each
  month.
- **Tour calendar and seats left** (step 7, Rooms, tables and seats): Each tour's date, seats sold and seats left, so
  the bus is never overbooked.
- **Daily pick-up list for drivers** (step 7, Deliveries and routes): Each day's pick-ups by hotel and time, for the
  driver and guide.
- **Hotel desk and agent commissions** (step 7, Partners and commissions): Bookings sent by each hotel desk, agent or
  cruise line, and the commission owed.
- **Waivers and guest details** (step 7, Forms, consent and waivers): Signed waiver, ages and swimming ability saved
  with each booking.
- **Rain reschedule list** (step 7, Group messages and special dates): Move everyone on a rained-out tour to a new date
  and tell them from one list.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): WhatsApp guests their pick-up time and lobby meeting spot in one tap, and log
  who confirmed.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the reply that turns a hotel guest's question into a booked
  tour, and the review request after.
- **Departments and org chart** (step 3): Guides and drivers see only the guests given to them, while the owner can
  "View as" anyone.
- **Sell online through Whop** (in Meet Conroy): Sell tour tickets and deposits online through Whop, with checkout shown
  as powered by Whop.
- **Made for your country** (step 1 and Meet Conroy): Tour prices in your currency and time zone, with guidance on
  registering and on tax, such as GCT in Jamaica.

#### Taxis, route taxis and transport

For taxi operators, route taxi and bus owners, school transport and staff transport.

*Examples:* Taxi operator, Route taxi owner, Minibus and coach operator, School bus service, Staff transport for
companies, On-call taxi, Rides booked by phone, Contract carriage.

- **Words:** passengers (for customers) and bookings (for deals).
- **Sales stages:** New request → Price given → Booked → Driver assigned; won: **Done and paid**; lost: **Cancelled or
  lost**.
- **Extra details on each passenger:** Pick-up place · Drop-off place · Pick-up date and time · Passengers · Fare agreed
  · How often · Company or school · Driver assigned · Paying by.
- **Suggested follow-ups:** Confirm tomorrow's pick-up with the passenger the evening before; Remind schools and
  companies that the monthly payment is due; Warn you a month before a road licence, fitness or insurance runs out.
- **Sample business:** Spanish Town Express Transport.
- **Good to know:** Taxis, route taxis and buses in Jamaica need road licences from the Transport Authority, and
  passengers' numbers and trips must be kept private.

Features:

- **Passenger and client records** (step 2): Regular passengers, schools and companies with their usual trips and notes.
- **Booking stages** (step 2): Move each booking from request to price to booked to done, with the fare.
- **Busiest months** (step 4): See which months bring the most money, and where your bookings come from.
- **Trip bookings and dispatch** (step 7, Deliveries and routes): Give each booking to a driver and vehicle, with
  pick-up time and place.
- **Vehicles and their papers** (step 7, Rentals and vehicles): Each vehicle's road licence, fitness, insurance and
  registration with expiry warnings.
- **Driver records** (step 7, Staff, volunteers and shifts): Each driver's licence and passenger-carrying badge, with
  expiry dates.
- **Daily takings by driver** (step 7, Deposits and payment plans): What each driver or route paid in each day, for
  owner and driver to see.
- **School and staff transport contracts** (step 7, Policies, contracts and renewals): Each contract's stops, days, rate
  and renewal date.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): WhatsApp the passenger the driver's name and car in one tap, and log that the
  pick-up was done.
- **Follow-ups that repeat** (step 2): Monthly follow-ups for each school or company payment repeat on their own, in
  your morning email.
- **Departments and org chart** (step 3): Each driver sees only the customers given to them, while the owner can "View
  as" any driver.
- **Ask in plain words** (step 6): Ask "Who were my top 10 customers this month?" or "Which follow-ups are due this
  week?".
- **Digital first** (in Meet Conroy): Take requests by WhatsApp and log each call from your phone, instead of paying for
  a dispatch system.

#### Car rental

For car rental companies, from a few cars to a fleet, renting to locals and visitors.

*Examples:* Car rental company, Airport car rental, Small fleet owner, SUV and van rental, Long-term rental for
companies, Rental for visitors from abroad, Wedding car hire.

- **Words:** renters (for customers) and rentals (for deals).
- **Sales stages:** New enquiry → Quote sent → Reserved → Car handed over; won: **Returned and paid**; lost: **Cancelled
  or lost**.
- **Extra details on each renter:** Driver's licence number · Licence expiry · Pick-up date · Return date · Car type
  wanted · Daily rate · Security deposit · Flight number · Photos at handover · Extra driver.
- **Suggested follow-ups:** Remind the renter of the return time the day before; Return the deposit and ask for a review
  two days after the car comes back; Warn you a month before a car's insurance or fitness runs out.
- **Sample business:** Montego Wheels Car Rental.
- **Good to know:** Car rentals serving visitors in Jamaica need a tourism licence, and renters' licence and card
  details must be kept private.

Features:

- **Renter records** (step 2): Every renter with licence details, past rentals, notes and every call.
- **Rental stages** (step 2): Move each rental from enquiry to reserved to handed over to returned, with its value.
- **Repeat renters and companies** (step 4): See renters and companies who rent often, and who hasn't rented in a while.
- **Fleet list** (step 7, Rentals and vehicles): Each car with plate, mileage and whether it's out, in the yard or at
  the garage.
- **Calendar for each car** (step 7, Rentals and vehicles): See which car is out on which days, so no car is promised
  twice.
- **Handover and return check** (step 7, Rentals and vehicles): Photos, fuel level and mileage when the car goes out and
  when it comes back.
- **Service, insurance and fitness dates** (step 7, Rentals and vehicles): Reminders before each car's service,
  insurance, registration or fitness runs out.
- **Deposits held** (step 7, Rentals and vehicles): Each renter's security deposit, when it's due back, and any damage
  charge.
- **Card holds for deposits** (later): Holding a card for the deposit needs a payment provider and card safety rules.

Conroy extras:

- **Photo to data** (step 6): Snap a company's business card and Conroy adds them as a lead; licence photos are not read
  in this build.
- **One-tap call and WhatsApp** (step 2): WhatsApp the renter the pick-up spot and a return reminder in one tap, and log
  their reply.
- **Follow-ups that repeat** (step 2): A return reminder for every rental, and monthly follow-ups for company accounts,
  in your morning email.
- **Keep customers coming back** (step 4): See companies and visitors who rent every trip, and who has gone quiet, so
  you call them first.
- **Bank-style safety** (step 3): Two-step sign-in and a log nobody can edit protect licence numbers and renters'
  addresses.

#### Travel agencies

For travel agents, holiday packagers, and church, school and group trip organisers.

*Examples:* Travel agency, Home-based travel agent, Church and group trips, Cruise booking agent, Honeymoon and wedding
travel, Business travel desk, Sports team travel, Pilgrimage trips.

- **Words:** travellers (for customers) and trips (for deals).
- **Sales stages:** New enquiry → Options sent → Deposit paid → Booked and ticketed; won: **Travelled**; lost: **Lost or
  cancelled**.
- **Extra details on each traveller:** Departure date · Return date · Destination · Number of travellers · Budget ·
  Passport expiry · Visa needed · Seat and meal wishes · Payment plan · Celebration.
- **Suggested follow-ups:** Remind the traveller of the next payment a week before it's due; Send the final itinerary
  and check-in times three days before departure; Welcome them home and ask about the next trip a week after they
  return.
- **Sample business:** Island Wings Travel Service.
- **Good to know:** Passport numbers and trip payments need extra care, and some countries require travel agents to be
  licensed or bonded.

Features:

- **Traveller records** (step 2): Every traveller with past trips, passport expiry, wishes and every call.
- **Trip stages** (step 2): Move each trip from enquiry to options sent to deposit to ticketed, with its value.
- **Who travels every year** (step 4): See travellers who go every summer or Christmas and haven't booked yet.
- **Trip plans and quotes** (step 7, Quotes, prices and measurements): Flights, hotel, transfers and tours in one quote,
  with what each part costs.
- **Payment plans for trips** (step 7, Deposits and payment plans): Monthly payments toward a holiday or group trip,
  with what's paid and what's left.
- **Travel papers checklist** (step 7, Paperwork checklists): Passport, visa, tickets, insurance and vouchers ticked off
  for each traveller.
- **Passport and visa expiry warnings** (step 7, Policies, contracts and renewals): Warn travellers months before a
  passport or visa runs out.
- **Group trips** (step 7, Events and tickets): One church or school trip with each traveller, their room and their
  payments.
- **Commissions owed to you** (step 7, Partners and commissions): What each airline, cruise line or hotel owes you in
  commission.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): WhatsApp the traveller their itinerary and flight time in one tap, and log
  when they've confirmed.
- **Photo to data** (step 6): Snap a group leader's business card and Conroy adds them as a lead; passport photos are
  not read.
- **Keep customers coming back** (step 4): See travellers who go away every summer but haven't booked yet, and call them
  before they book elsewhere.
- **Bank-style safety** (step 3): Two-step sign-in and a log nobody can edit protect passport numbers and travel plans.
- **Follow-ups that repeat** (step 2): Monthly follow-ups for each payment-plan instalment until the trip is paid in
  full.

#### Airport transfers and charter buses

For airport transfers, private drivers, charter buses and hotel shuttles for visitors and groups.

*Examples:* Airport transfer service, Private driver, Charter coach, Hotel shuttle contract, Wedding guest transport,
Cruise port transfers, Company car service.

- **Words:** passengers (for customers) and transfers (for deals).
- **Sales stages:** New request → Quote sent → Booked → Driver assigned; won: **Completed and paid**; lost: **Cancelled
  or lost**.
- **Extra details on each passenger:** Flight number · Arrival date and time · Pick-up and drop-off · Passengers and
  bags · Vehicle type · One way or return · Return date and time · Price agreed · Name on the sign · Booked through.
- **Suggested follow-ups:** Confirm the pick-up and driver details the day before arrival; Remind the passenger of the
  return pick-up time the day before they fly; Ask for a review the day after the return trip.
- **Sample business:** Coastline Airport Transfers.
- **Good to know:** Carrying visitors for hire in Jamaica needs a Transport Authority road licence and a tourism
  licence, and flight and contact details must be kept private.

Features:

- **Passenger records** (step 2): Every passenger with flights, trips, where they stay and every message.
- **Transfer stages** (step 2): Move each transfer from request to quote to booked to completed, with the price.
- **Best partners and busy seasons** (step 4): See which partners send the most trips and which months are busiest.
- **Pick-ups by flight** (step 7, Deliveries and routes): Each pick-up by flight and arrival time, with the return trip
  booked together.
- **Driver and vehicle for each trip** (step 7, Rentals and vehicles): Give each transfer to a driver and vehicle, and
  see who is on the road.
- **Group and wedding transport** (step 7, Events and tickets): Many guests on many flights for one wedding or group, on
  one booking.
- **Vehicle licences and fitness** (step 7, Rentals and vehicles): Each vehicle's road licence, insurance and fitness,
  with reminders before they run out.
- **Partner accounts** (step 7, Partners and commissions): Hotels, agents and planners who send transfers, and what each
  owes you.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): WhatsApp the passenger the driver's name and car in one tap, and log that they
  were met.
- **Follow-ups that repeat** (step 2): A follow-up the day before each return trip, so no guest misses the flight home.
- **Departments and org chart** (step 3): Drivers see only the passengers given to them, while the owner can "View as"
  any driver.
- **Keep customers coming back** (step 4): See hotels, agents and wedding planners who sent transfers every month but
  have gone quiet.
- **Photo to data** (step 6): Snap a hotel desk manager's business card and Conroy adds them as a lead for you to
  confirm.

#### Couriers, delivery and freight

For couriers, delivery services, overseas mailbox shipping, barrel shippers, freight and haulage.

*Examples:* Courier and package delivery, Overseas mailbox shipping, Barrel shipping, Truck and haulage, Errand and
delivery service, Motorbike delivery, Same-day document delivery.

- **Words:** customers (for customers) and shipments (for deals).
- **Sales stages:** New enquiry → Rate quoted → Booked → On the way; won: **Delivered and paid**; lost: **Did not go
  ahead**.
- **Extra details on each customer:** Mailbox or account number · Pick-up address · Delivery address and parish · Weight
  in pounds · Declared value · Tracking number · Delivery date · Cash to collect on delivery · Business account · Proof
  of delivery.
- **Suggested follow-ups:** Tell the customer the package has arrived and is ready; Remind customers of packages waiting
  more than five days; Send business accounts their monthly statement and payment reminder.
- **Sample business:** Yaad Link Courier and Freight.
- **Good to know:** Couriers bringing in packages must follow customs rules, and customers' addresses and parcel
  contents must be kept private.

Features:

- **Customer records** (step 2): Senders and businesses with account number, addresses, packages and every call.
- **Shipment stages** (step 2): Move each job from rate quote to booked to delivered, with price and date.
- **Busy and slow months** (step 4): See which months are busy and which are quiet, and where new senders come from.
- **Business accounts and monthly bills** (step 5): Regular senders' invoices and balances kept in step with QuickBooks.
- **Package status** (step 7, Deliveries and routes): Each package marked received, shipped, arrived, out for delivery
  or delivered.
- **Package arrival messages** (step 7, Group messages and special dates): Tell customers when their package lands and
  what's due to collect it.
- **Delivery runs by area** (step 7, Deliveries and routes): Group the day's drops by area for each driver, in the order
  to drive them.
- **Proof of delivery** (step 7, Deliveries and routes): Photo, name and time at each drop-off, saved on the shipment.
- **Cash collected for sellers** (step 7, Deposits and payment plans): What each driver collected on delivery, and
  what's owed back to each seller.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): WhatsApp a customer that their package has arrived and what's due, in one tap,
  and log when they'll collect.
- **Photo to data** (step 6): Snap a signed delivery slip and Conroy fills in the sale on the sender's account for you
  to confirm.
- **Keep customers coming back** (step 4): See online shoppers and businesses who shipped every month but have gone
  quiet, and win them back.
- **Ask in plain words** (step 6): Ask "Who are my top 10 senders this month?" or "Which business senders are due to
  ship again?".
- **QuickBooks Online** (step 5): Monthly bills for regular senders, payments and balances kept in step with QuickBooks
  Online.

#### Boat charters and water sports

For boat tours, fishing charters, catamaran cruises, dive shops and water sports.

*Examples:* Catamaran cruise, Fishing charter, Glass-bottom boat, Dive shop, Snorkel trips, Jet ski and parasailing,
Sunset and party cruise, Private yacht charter.

- **Words:** guests (for customers) and charters (for deals).
- **Sales stages:** New enquiry → Trip offered → Deposit paid → Confirmed; won: **Sailed and paid**; lost: **Cancelled
  or lost**.
- **Extra details on each guest:** Trip date and time · Trip type · Number on board · Swimmers in the group · Dive level
  · Waiver signed · Pick-up hotel or dock · Booked through · Rain or rough-sea date.
- **Suggested follow-ups:** Confirm the trip and the weather the evening before; Ask for a review and tagged photos the
  day after; Check in each month with hotel desks and agents who send you guests.
- **Sample business:** Coral Spring Sea Tours.
- **Good to know:** Boats carrying passengers need marine licences and safety checks, water sports for visitors in
  Jamaica need a tourism licence, and waivers must be kept safe.

Features:

- **Guest records** (step 2): Every guest with trips taken, group size, where they stay and every message.
- **Charter stages** (step 2): Move each charter from enquiry to deposit to confirmed to sailed, with its value.
- **Busy seasons and best partners** (step 4): See which months and which hotels or agents bring the most guests.
- **Trip calendar and seats left** (step 7, Rooms, tables and seats): Each sailing's time, boat, seats sold and seats
  left.
- **Waivers and diver details** (step 7, Forms, consent and waivers): Signed waivers, ages, swimming and dive level for
  each guest.
- **Bad-weather reschedule list** (step 7, Group messages and special dates): Move everyone on a called-off trip to a
  new date and tell them from one list.
- **Boat and gear checks** (step 7, Equipment and warranties): Each boat's licence, safety gear and engine service, with
  due dates.
- **Hotel desk and agent commissions** (step 7, Partners and commissions): Guests sent by each hotel desk or agent, and
  the commission owed.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): WhatsApp guests the dock location and what to bring in one tap, and log who
  confirmed.
- **Follow-ups that repeat** (step 2): A weather-check follow-up before each trip, and monthly check-ins with hotel
  desks that repeat.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the reply that books a private charter and the review
  request after a great day out.
- **Sell online through Whop** (in Meet Conroy): Sell snorkel trips, sunset cruise seats and gift trips online through
  Whop, with checkout shown as powered by Whop.
- **Made for your country** (step 1 and Meet Conroy): Trip prices in your currency and time zone, with registration and
  tax guidance, such as GCT in Jamaica.

#### Warehousing and logistics

For warehouses, cold stores and logistics firms that store, pick and ship goods for other companies.

*Examples:* Third-party warehouse, Cold storage, Bonded warehouse, Pick, pack and ship service, Distribution centre for
brands, Container yard, Online store fulfilment.

- **Words:** clients (for customers) and contracts (for deals).
- **Sales stages:** Enquiry → Site visit → Rate proposal → Trial; won: **Contract signed**; lost: **Lost**.
- **Extra details on each client:** Goods stored · Pallets or space · Temperature needed · Rate per pallet · Service
  levels agreed · Contract end date · Bonded goods · Billing contact.
- **Suggested follow-ups:** Follow up three days after a site visit; Start renewal talks 90 days before a contract ends;
  Send each client their monthly statement on the 1st.
- **Sample business:** Causeway Storage and Logistics.
- **Good to know:** Bonded warehouses need customs approval, and food or medicine storage must follow health rules.

Features:

- **Client records** (step 2): Each client company with contacts, goods stored and every call and email.
- **Proposal to contract stages** (step 2): Each deal from site visit to rate proposal, trial and signed.
- **Proposal follow-ups** (step 2): A follow-up for every proposal and trial, in your morning email.
- **Monthly invoices** (step 5): Storage and handling invoices, payments and balances kept in step with QuickBooks
  Online.
- **Rate sheets** (step 7, Quotes, prices and measurements): Storage, handling and delivery rates for each client, built
  into the proposal.
- **Contract renewals** (step 7, Policies, contracts and renewals): Each contract's end date and service levels, with
  renewal talks flagged 90 days ahead.
- **Client stock notes** (step 7, Stock, batches and special orders): What each client has in store, and what was picked
  and shipped.
- **Outbound deliveries** (step 7, Deliveries and routes): Each day's outbound loads by truck and area, with proof of
  delivery.

Conroy extras:

- **Conroy the salesperson** (in Meet Conroy): Conroy writes the rate proposal letter and the follow-up after a site
  visit that wins the contract.
- **QuickBooks Online** (step 5): Monthly storage and handling bills and balances kept in step with QuickBooks Online.
- **Bank-style safety** (step 3): Two-step sign-in and alerts on unusual opening, so each client's stock details stay
  private.
- **Keep customers coming back** (step 4): See clients whose monthly bills have dropped, so you call before they move
  their goods.

#### Marinas and yacht services

For marinas, boat yards, yacht agents and provisioning services for visiting and local boats.

*Examples:* Marina, Boat yard and haul-out, Yacht agent and clearance help, Provisioning service, Boat cleaning and
upkeep, Dry storage for boats.

- **Words:** boat owners (for customers) and bookings (for deals).
- **Sales stages:** Enquiry → Berth offered → Deposit paid → Arrived; won: **Departed and paid**; lost: **Cancelled**.
- **Extra details on each boat owner:** Boat name · Boat length · Arrival date · Departure date · Flag country ·
  Captain's phone · Services wanted · Clearance done.
- **Suggested follow-ups:** Confirm arrival details two days before; Invite past visitors two months before the season;
  Remind owners a month before their dry storage renews.
- **Sample business:** Admiral's Cove Marina.
- **Good to know:** Visiting boats must clear customs and immigration on arrival, and marinas may need port authority
  approval.

Features:

- **Boat owner and captain records** (step 2): Each owner and captain with their boat, visits and every message.
- **Berth booking stages** (step 2): Each booking from enquiry to deposit, arrived and departed.
- **Services as products** (step 2): Fuel, water, haul-out, cleaning and provisioning as products on each sale.
- **Boats that come back** (step 4): Boats that visit every season and haven't booked yet.
- **Berths and dry storage** (step 7, Rooms, tables and seats): Which berths and storage spaces are taken each night, by
  boat length.
- **Boat records** (step 7, Your trade's own records): Each boat's length, draft, insurance and past work.
- **Clearance papers** (step 7, Paperwork checklists): Customs, immigration and port papers for each arrival, ticked
  off.
- **Yard jobs** (step 7, Jobs and site visits): Haul-outs, repairs and cleaning by date, with the owner's sign-off.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): WhatsApp a captain the berth number and arrival steps in one tap, and log
  their arrival time.
- **Made for your country** (step 1 and Meet Conroy): Berth fees in your own currency and time zone, with guidance on
  registering and on tax where you work.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the reply that books a berth and the season invitation to
  past visitors.
- **Sell online through Whop** (in Meet Conroy): Take berth deposits and provisioning orders online through Whop, with
  checkout shown as powered by Whop.

#### Air charter and island flights

For air charter operators, island-hopping flights and helicopter tours carrying people and cargo.

*Examples:* Air charter company, Island-hopping flights, Helicopter tours, Cargo charter, Air ambulance service, Flight
school with charters.

- **Words:** clients (for customers) and charters (for deals).
- **Sales stages:** Enquiry → Quote sent → Deposit paid → Confirmed; won: **Flown and paid**; lost: **Cancelled**.
- **Extra details on each client:** Route · Flight date · Passengers · Bags weight · Aircraft · Price agreed · Travel
  papers checked · Booked through.
- **Suggested follow-ups:** Confirm check-in time and bag limits the day before; Follow up two days after sending a
  quote; Ask for a review the day after the flight.
- **Sample business:** Island Hopper Air Charters.
- **Good to know:** Carrying passengers by air needs an air operator certificate from the civil aviation authority (the
  JCAA in Jamaica), and passport details must be kept private.

Features:

- **Client and passenger records** (step 2): Each client with past charters, passengers and every message.
- **Charter stages** (step 2): Each charter from quote to deposit, confirmed and flown.
- **Quote follow-ups** (step 2): A follow-up for every quote, in your morning email.
- **Where your charters come from** (step 4): Which hotels, agents and referrals bring charters that fly.
- **Aircraft and seats calendar** (step 7, Rooms, tables and seats): Which aircraft and seats are booked each day, so
  none is promised twice.
- **Passenger manifests and papers** (step 7, Paperwork checklists): Names, weights and travel papers for each flight,
  ticked off before take-off.
- **Agent and hotel commissions** (step 7, Partners and commissions): Charters sent by agents and hotels, and the
  commission owed.
- **Aircraft papers** (step 7, Rentals and vehicles): Each aircraft's certificates, insurance and maintenance dates,
  with reminders.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): WhatsApp passengers their check-in time and bag limit in one tap, and log who
  confirmed.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the charter quote reply and the follow-up that gets the
  deposit paid.
- **Sell online through Whop** (in Meet Conroy): Sell scheduled seats and helicopter tours online through Whop, with
  checkout shown as powered by Whop.
- **Bank-style safety** (step 3): Two-step sign-in and a log nobody can edit protect passengers' travel details.

#### Gas stations and fuel accounts

For service stations and fuel sellers with company fuel accounts, car washes and marts.

*Examples:* Service station, Fuel station with a mart, Car wash at the station, Company fuel accounts, Marine fuel dock,
Diesel supplier to farms.

- **Words:** customers (for customers) and fuel accounts (for deals).
- **Sales stages:** Enquiry → Rates sent → Account approved → First fill-up; won: **Regular account**; lost: **Lost**.
- **Extra details on each customer:** Company · Vehicles on account · Credit limit · Payment terms · Fuel card numbers ·
  Monthly spend · Car wash plan.
- **Suggested follow-ups:** Send fleet accounts their statement on the 1st; Call accounts 10 days past due; Follow up a
  week after sending fleet rates.
- **Sample business:** Crossroads Service Station.
- **Good to know:** Fuel retail needs licences and safety approvals for storing fuel, and bank card details must never
  be kept in notes.

Features:

- **Company fuel accounts** (step 2): Each company with vehicles, drivers and every call and message.
- **Account sales stages** (step 2): Each new fuel account from rates sent to approved and regular.
- **Account follow-ups** (step 2): Follow-ups for new accounts and late payers, in your morning email.
- **Accounts gone quiet** (step 4): Fuel accounts past their usual time between purchases, before they go elsewhere.
- **Credit balances** (step 5): Account invoices, payments and balances kept in step with QuickBooks Online.
- **Loyalty points** (step 7, Loyalty and gift cards): Points on fuel, mart and car wash buys for regulars.
- **Credit limits** (step 7, Deposits and payment plans): A warning before an account goes over its limit.
- **Car wash plans** (step 7, Memberships and packages): Monthly wash plans with washes used and left.

Conroy extras:

- **QuickBooks Online** (step 5): Fleet account invoices, payments and balances kept in step with QuickBooks Online.
- **Keep customers coming back** (step 4): See fleet accounts whose monthly spend has dropped, and call before they fuel
  elsewhere.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the fleet account offer for a company with many vehicles.
- **One-tap call and WhatsApp** (step 2): WhatsApp a fleet manager their monthly statement date in one tap, and log
  their reply.

### Events, fun and leisure

Planners, venues, DJs, promoters, carnival bands, fun parks, theatres, gaming and golf.

Industries: [Event planners and wedding services](#event-planners-and-wedding-services) · [DJs, bands and
entertainers](#djs-bands-and-entertainers) · [Party and equipment rentals](#party-and-equipment-rentals) · [Event
venues](#event-venues) · [Party promoters and ticketed events](#party-promoters-and-ticketed-events) · [Carnival bands
and mas camps](#carnival-bands-and-mas-camps) · [Fun parks and kids' party places](#fun-parks-and-kids-party-places) ·
[Gaming lounges, casinos and betting](#gaming-lounges-casinos-and-betting) · [Theatres and performing
arts](#theatres-and-performing-arts) · [Golf and country clubs](#golf-and-country-clubs)

#### Event planners and wedding services

For event and wedding planners, decorators, marriage officers and party organisers.

*Examples:* Wedding planner, Destination wedding planner, Event decorator, Company event organiser, Party and birthday
planner, Marriage officer, Conference organiser.

- **Words:** clients (for customers) and events (for deals).
- **Sales stages:** New enquiry → Consultation booked → Proposal sent → Contract and deposit; won: **Event done and
  paid**; lost: **Lost or cancelled**.
- **Extra details on each client:** Event date · Event type · Guest count · Budget · Venue · Theme and colours · Couple
  or host names · Coming from abroad · Payment schedule · Suppliers booked.
- **Suggested follow-ups:** Remind the client of each payment a week before it's due; Confirm every supplier one week
  before the event; Send a thank-you and ask for a review and photos a week after.
- **Sample business:** Hibiscus and Lace Events.
- **Good to know:** Marriage officers are appointed by law, and couples need a marriage licence.

Features:

- **Client records** (step 2): Every client with event date, budget, theme, suppliers and every conversation.
- **Event stages** (step 2): Move each event from enquiry to consultation to proposal to contract, with its value.
- **Where your clients come from** (step 4): See which referrals, venues, social media and fairs bring booked events.
- **Event checklist and timeline** (step 7, Events and tickets): Every task from booking the venue to the final
  walk-through, with due dates.
- **Suppliers for each event** (step 7, Events and tickets): Caterer, DJ, photographer, decor and cake for each event,
  with contacts and payments.
- **Payment schedule** (step 7, Deposits and payment plans): Deposit, middle payment and final balance for each event,
  with reminders.
- **Guest list and replies** (step 7, Events and tickets): Guests invited, who said yes, meal choices and table numbers.
- **Running order for the day** (step 7, Events and tickets): The day's timeline and who arrives when, shared with the
  team and suppliers.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): WhatsApp the couple a dress fitting or tasting reminder in one tap, and log
  what they decided.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the proposal message, the package offer and the follow-up
  that gets the deposit paid.
- **Follow-ups that repeat** (step 2): Follow-ups each month until the final payment, plus a check-in with each supplier
  before the day.
- **Departments and org chart** (step 3): Assistants and decorators see only the clients given to them, while the owner
  can "View as" anyone.
- **Sell online through Whop** (in Meet Conroy): Sell planning packages and consultations online through Whop, with
  checkout shown as powered by Whop.

#### DJs, bands and entertainers

For DJs, sound systems, bands, MCs, dancers and other acts hired to play at events.

*Examples:* DJ, Sound system, Live band, Singer for weddings and events, MC and host, Dance group, Comedian, Kids' party
entertainer.

- **Words:** clients (for customers) and gigs (for deals).
- **Sales stages:** New enquiry → Rate sent → Date held → Deposit paid; won: **Played and paid**; lost: **Lost or
  cancelled**.
- **Extra details on each client:** Event date · Event type · Venue and parish · Hours to play · Fee agreed · Deposit
  paid · Sound and lights needed · Music wanted · Organiser's phone on the day · Promoter or agent.
- **Suggested follow-ups:** Ask for the deposit two days after sending the rate; Confirm the set time, place and
  organiser's phone the day before; Ask for a review and the next date a week after the event.
- **Sample business:** Riddim Kings Entertainment.
- **Good to know:** Playing recorded music in public needs a music licence (from JACAP in Jamaica), and noise rules
  limit late-night sound.

Features:

- **Client and promoter records** (step 2): Every client, promoter and venue with past gigs, fees and every call.
- **Gig stages** (step 2): Move each gig from enquiry to rate sent to deposit to played, with the fee.
- **Where your gigs come from** (step 4): See which promoters, venues and referrals bring gigs that get played.
- **Gig calendar** (step 7, Appointments and bookings): Every gig by date with times and place, so you never book a
  Saturday twice.
- **Rate card and packages** (step 7, Quotes, prices and measurements): Your prices by hours, sound size, lights and
  travel, to quote in a minute.
- **Must-play and do-not-play songs** (step 7, Events and tickets): The first dance, must-play songs and songs to avoid
  for each event.
- **Gear list for each gig** (step 7, Events and tickets): Speakers, lights, mics and generator to pack for each gig.
- **Band members' pay** (step 7, Staff, volunteers and shifts): Who played each gig and what each member is owed.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): WhatsApp the organiser your rate and open dates in one tap, and log whether
  they booked.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the reply to a booking request and the follow-up that gets
  the deposit sent.
- **Keep customers coming back** (step 4): See promoters and venues who booked you every month but haven't called
  lately.
- **Sell online through Whop** (in Meet Conroy): Sell mixtapes, beats, lessons and booking deposits online through Whop,
  with checkout shown as powered by Whop.
- **Your own brand** (built in step 1): Your logo and name on every printed quote, so promoters see a serious act.

#### Party and equipment rentals

For tent, chair, table, sound, bouncy castle and decor rentals for parties and events.

*Examples:* Tent and chair rental, Tables, linens and chafing dishes, Bouncy castles and kids' rides, Sound and lights
rental, Generator rental, Decor and backdrop rental, Portable toilets, Stage and dance floor hire.

- **Words:** customers (for customers) and rentals (for deals).
- **Sales stages:** New enquiry → Quote sent → Deposit paid → Delivered and set up; won: **Returned and paid**; lost:
  **Lost or cancelled**.
- **Extra details on each customer:** Event date · Delivery address and parish · Items wanted · Drop-off and pick-up
  times · Rental total · Damage deposit · We set it up · Missing or damaged items · Contact at the site.
- **Suggested follow-ups:** Confirm the drop-off time and address the day before; Remind the customer of the pick-up
  time on the event day; Return the deposit or explain any damage within three days.
- **Sample business:** Bigga Tent and Party Rentals.

Features:

- **Customer records** (step 2): Every customer with past rentals, addresses, events and every call.
- **Rental stages** (step 2): Move each rental from enquiry to quote to deposit to returned, with its value.
- **Rentals from your price list** (step 2): Build each rental from your price list of items, with the total.
- **Repeat customers** (step 4): See which customers rent every season and who hasn't booked this year.
- **Stock and what's out** (step 7, Rentals and vehicles): How many tents, chairs and tables you own and how many are
  out each day.
- **Rental calendar** (step 7, Rentals and vehicles): What's booked for each date, so the same 100 chairs are never
  rented twice.
- **Drop-off and pick-up runs** (step 7, Deliveries and routes): Each day's drops and collections by area, for the truck
  and crew.
- **Damage and missing items** (step 7, Rentals and vehicles): Count items back in, note what's damaged or missing, and
  charge the deposit.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): Open the customer's WhatsApp in one tap to send the quote and drop-off time,
  and log when they'll pay the deposit.
- **Photo to data** (step 6): Snap a handwritten order or a signed delivery slip and Conroy fills in the items as a sale
  to confirm.
- **Departments and org chart** (step 3): Drivers and setup crew see only the customers given to them, while the owner
  can "View as" anyone.
- **Keep customers coming back** (step 4): See churches, schools and families who rent every year, and remind them
  before their usual event.
- **Digital first** (in Meet Conroy): Run customers, orders and follow-ups from your phone instead of buying an office
  computer.

#### Event venues

For event halls, garden venues, meeting rooms, beaches and lawns hired for events.

*Examples:* Banquet hall, Garden wedding venue, Conference and meeting rooms, Beach venue, Church hall hire, Rooftop and
lounge hire, Lawn and sports field hire, Hotel function rooms.

- **Words:** clients (for customers) and bookings (for deals).
- **Sales stages:** New enquiry → Viewing booked → Quote sent → Date held → Deposit paid; won: **Event done and paid**;
  lost: **Lost or cancelled**.
- **Extra details on each client:** Event date · Start and end time · Event type · Guest count · Space wanted · Hire fee
  · Damage deposit · Room setup · Bringing own caterer · Date held until.
- **Suggested follow-ups:** Chase the deposit two days before a held date ends; Confirm times, numbers and setup one
  week before the event; Return the damage deposit and ask for a review after the event.
- **Sample business:** Royal Palm Gardens Event Place.
- **Good to know:** Public events need entertainment and fire safety permits from the local authority and the fire
  service.

Features:

- **Client records** (step 2): Every client with past events, spaces used, numbers and every call.
- **Booking stages** (step 2): Move each booking from viewing to quote to date held to deposit, with its value.
- **Busy and quiet months** (step 4): See which months fill up and which stay quiet, so you can offer deals.
- **Venue calendar and date holds** (step 7, Rooms, tables and seats): Every space by day, with held dates that end if
  no deposit comes.
- **Packages and add-ons** (step 7, Quotes, prices and measurements): Hall hire, chairs, tents, sound, bar and cleaning
  priced as packages.
- **Event sheet for staff** (step 7, Events and tickets): Setup, times, numbers and suppliers on one sheet for the team
  on the day.
- **Damage deposit and inspection** (step 7, Deposits and payment plans): Check the space after each event with photos,
  then return or keep the deposit.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): Open the client's WhatsApp in one tap to send hall photos and the quote, then
  log when they'll view.
- **Follow-ups that repeat** (step 2): A follow-up before a held date ends, so you chase the deposit or offer the date
  to someone else.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the reply to a venue enquiry and the offer that fills a
  quiet weekday or rainy-season date.
- **Ask in plain words** (step 6): Ask "What did hall hire bring in this quarter?" or "How many weddings are at the
  deposit stage?".
- **Made for your country** (step 1 and Meet Conroy): Hire prices in your currency and time zone, with guidance on
  registering and on tax, such as GCT in Jamaica.

#### Party promoters and ticketed events

For party promoters, concert and festival organisers, and anyone selling event tickets.

*Examples:* Party promoter, Concert organiser, Festival organiser, Boat party, All-inclusive party, Comedy show
promoter, Sports and fun day, Paid conference.

- **Words:** patrons (for customers) and sponsor deals (for deals).
- **Sales stages:** Sponsor to approach → Proposal sent → Meeting held → Agreed; won: **Paid and delivered**; lost:
  **Declined or lost**.
- **Extra details on each patron:** Ticket type · Events attended · Last event attended · Birthday · Area or parish ·
  Table or section booked · Sold by · Social media name · Sponsor package.
- **Suggested follow-ups:** Remind past patrons a week before early-bird tickets end; Ask ticket sellers each Friday to
  pay in what they collected; Send each sponsor photos and thanks within a week after the event.
- **Sample business:** Uptown Vybz Promotions.
- **Good to know:** Public events in Jamaica need an entertainment permit and police approval, and patrons should only
  get promotions if they agreed.

Features:

- **Patron list** (step 2): Every patron with events attended, ticket types, birthday and notes.
- **Sponsor stages** (step 2): Each sponsor from first approach to proposal to agreed and paid.
- **Who comes to every event** (step 4): See loyal patrons and those who stopped coming, to invite them back.
- **Ticket sales by type and seller** (step 7, Events and tickets): Early bird, general and VIP sold, and what each
  ticket seller has sold and owes.
- **VIP tables and guest list** (step 7, Events and tickets): Table bookings, bottle packages and the guest list for the
  door.
- **Check-in at the gate** (step 7, Events and tickets): Tick off tickets and guest list names as people arrive.
- **What each sponsor was promised** (step 7, Events and tickets): Banners, mentions and booths for each sponsor, and
  when each is done.
- **Vendor booths** (step 7, Events and tickets): Food and drink vendors with their booth, fee and setup time.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): Open a VIP patron's WhatsApp in one tap to send the early-bird link and table
  offer, and log who's coming.
- **Sell online through Whop** (in Meet Conroy): Sell tickets, VIP tables and early-bird passes online through Whop,
  with checkout shown as powered by Whop.
- **Keep customers coming back** (step 4): See patrons who bought tickets for your last events but not this one, and
  send them the next date.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the sponsor proposal message and the promo words that sell
  out early-bird tickets.
- **Ask in plain words** (step 6): Ask "How many VIP tickets sold this week?" or "How many sponsor deals are at each
  stage?".

#### Carnival bands and mas camps

For carnival bands, mas camps and J'ouvert groups registering masqueraders and making costumes.

*Examples:* Carnival band, Mas camp, J'ouvert group, Costume designer for bands, Kiddies carnival band, Carnival band
abroad, Road section leader.

- **Words:** masqueraders (for customers) and costumes (for deals).
- **Sales stages:** Registered → Deposit paid → Paying in parts → Paid in full; won: **Costume collected**; lost:
  **Withdrew**.
- **Extra details on each masquerader:** Section · Costume size · Add-ons · Deposit paid · Balance owed · Collection day
  · Coming from abroad · Emergency contact.
- **Suggested follow-ups:** Remind masqueraders two weeks before each part payment; Tell everyone their collection day
  and what to bring; Invite last year's masqueraders the week of the band launch.
- **Sample business:** Island Spice Carnival Band.
- **Good to know:** Road parades need police and local authority permits, and masqueraders' details must be kept
  private.

Features:

- **Masquerader records** (step 2): Each masquerader with their section, size, add-ons and every message.
- **Registration to collection stages** (step 2): Each costume from registered to paid in full to collected.
- **Part-payment follow-ups** (step 2): Monthly follow-ups that repeat for each part payment, in your morning email.
- **Masqueraders who come back** (step 4): Masqueraders who played last year but haven't registered this year.
- **Costume payment plans** (step 7, Deposits and payment plans): Deposit and part payments for each costume, with
  what's left and when it's due.
- **Sections and sizes** (step 7, Stock, batches and special orders): Costumes by section and size, so the camp makes
  the right number.
- **Collection-day check-off** (step 7, Events and tickets): Tick off each costume as it is collected, with the add-ons
  that go with it.
- **Messages to each section** (step 7, Group messages and special dates): Send road times, fittings and changes to a
  whole section at once.

Conroy extras:

- **Sell online through Whop** (in Meet Conroy): Sell costumes, deposits and add-ons online through Whop, with checkout
  shown as powered by Whop.
- **One-tap call and WhatsApp** (step 2): WhatsApp a masquerader their balance and collection day in one tap, and log
  their reply.
- **Follow-ups that repeat** (step 2): Monthly part-payment follow-ups repeat on their own until each costume is paid.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the band launch message and the reminder that gets balances
  paid before collection day.
- **Keep customers coming back** (step 4): See last year's masqueraders who haven't registered yet, and invite them to
  the new band launch.

#### Fun parks and kids' party places

For play centres, trampoline parks, go-karts, bowling, paintball and arcades that host parties.

*Examples:* Indoor play centre, Trampoline park, Go-kart track, Bowling alley, Paintball field, Arcade and games centre,
Water park, Kids' party venue.

- **Words:** customers (for customers) and parties (for deals).
- **Sales stages:** New enquiry → Package sent → Deposit paid → Confirmed; won: **Party done and paid**; lost:
  **Cancelled**.
- **Extra details on each customer:** Party date · Child's name and age · Package · Number of kids · Add-ons · Deposit
  paid · Waivers signed · School or church group.
- **Suggested follow-ups:** Confirm numbers and the cake time two days before; Ask for a review the day after the party;
  Remind the parent a month before the child's next birthday.
- **Sample business:** Bounce Yard Play Centre, Portmore.
- **Good to know:** Rides and play equipment need safety checks, signed waivers must be kept safe, and children's
  details need a parent's consent.

Features:

- **Family and group records** (step 2): Each family, school and church group with past parties and every message.
- **Party booking stages** (step 2): Each party from package sent to deposit, confirmed and done.
- **School and church group bookings** (step 2): Group outings as deals with numbers and dates, followed up until
  booked.
- **Best packages by month** (step 6): Ask 'Which party packages sold most this month?', so you know what to offer next.
- **Party rooms and time slots** (step 7, Rooms, tables and seats): Which party rooms and slots are taken each day, so
  none is booked twice.
- **Deposits and balances** (step 7, Deposits and payment plans): The deposit that holds the date and the balance due on
  the day.
- **Waivers** (step 7, Forms, consent and waivers): Parents sign waivers on their phone before the party.
- **Next year's birthday reminder** (step 7, Group messages and special dates): A reminder before the child's next
  birthday, with your party offer.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): WhatsApp a parent the party package and open dates in one tap, and log when
  they'll pay the deposit.
- **Sell online through Whop** (in Meet Conroy): Sell party deposits, day passes and gift vouchers online through Whop,
  with checkout shown as powered by Whop.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the party offer and the reminder a month before next year's
  birthday.
- **Follow-ups that repeat** (step 2): A follow-up before each held party date runs out, so you chase the deposit or
  offer the slot to someone else.

#### Gaming lounges, casinos and betting

For licensed gaming lounges, casinos, betting shops and lottery outlets with regular players.

*Examples:* Gaming lounge, Casino, Betting shop, Sports bar with betting, Lottery outlet, Bingo hall, Horse racing
betting.

- **Words:** players (for customers) and bookings (for deals).
- **Sales stages:** New player → ID and age checked → First visit → Regular player; won: **VIP**; lost: **Excluded or
  stopped**.
- **Extra details on each player:** Age checked with ID · Player card number · VIP level · Favourite games · Birthday ·
  OK to send offers · Asked to be excluded · VIP host.
- **Suggested follow-ups:** Call VIP players the week of their birthday, if they agreed; Remind players who signed up
  the day before a tournament; Check the exclusion list before every offer goes out.
- **Sample business:** Lucky Seven Gaming Lounge, Montego Bay.
- **Good to know:** Licensed by the gaming regulator (the BGLC in Jamaica); check age and ID, and never market to people
  who asked to be excluded.

Features:

- **Player cards and VIP list** (step 2): Each player with card number, ID check, favourite games and every call.
- **VIP host follow-ups** (step 2): Each host's calls to VIP players, in their morning email.
- **Each host's own players** (step 3): Hosts see only the players given to them; the owner sees all.
- **Lapsed players** (step 4): Players whose usual spend has stopped, for hosts to check on.
- **Points and rewards** (step 7, Loyalty and gift cards): Points from play and spend, and rewards at each level, seen
  at the cage.
- **Tournaments and events** (step 7, Events and tickets): Sign-ups, seats and winners for tournaments and VIP nights.
- **Birthday offers** (step 7, Group messages and special dates): Birthday and VIP offers, sent only to players who
  agreed.
- **Exclusion list** (step 7, Policies, contracts and renewals): Players who asked to be excluded, with the end date,
  checked before any offer.

Conroy extras:

- **Bank-style safety** (step 3): Two-step sign-in, a log nobody can edit and alerts on unusual opening, ready for the
  regulator's audits.
- **Departments and org chart** (step 3): Each VIP host sees only their own players; the owner can "View as" anyone.
- **One-tap call and WhatsApp** (step 2): WhatsApp a VIP who agreed to messages the tournament date in one tap, and log
  whether they're coming.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the tournament invitation and the VIP birthday note, for
  you to check before sending.

#### Theatres and performing arts

For theatres, drama and dance companies, cinemas and concert halls with patrons and sponsors.

*Examples:* Theatre company, Pantomime company, Dance company, Community cinema, Concert hall, Drama festival organiser,
Comedy theatre.

- **Words:** patrons (for customers) and bookings (for deals).
- **Sales stages:** New enquiry → Seats offered → Booked → Paid; won: **Attended**; lost: **Cancelled**.
- **Extra details on each patron:** Season pass · Shows attended · Seat preference · Group or school · Birthday · OK to
  send news · Sponsor level.
- **Suggested follow-ups:** Tell season patrons two weeks before booking opens; Confirm school group numbers a week
  before the show; Thank sponsors with photos after the run.
- **Sample business:** Harbour Lights Theatre Company.
- **Good to know:** Public shows need an entertainment permit, and performing others' plays or music needs the rights
  holders' permission.

Features:

- **Patron records** (step 2): Each patron with shows seen, seat preference and every message.
- **School and group bookings** (step 2): School and church groups from enquiry to booked and paid, with numbers.
- **Sponsor stages** (step 2): Each sponsor from approach to proposal, agreed and paid.
- **Patrons who come back** (step 4): Patrons who buy for every season, and those who stopped buying.
- **Season passes** (step 7, Memberships and packages): Season passes and patron memberships, with shows used and left.
- **Seating and box office** (step 7, Events and tickets): Seats sold for each show, with a seating plan and check-in at
  the door.
- **New show news** (step 7, Group messages and special dates): Tell patrons who agreed about a new show or season at
  once.
- **Cast, crew and ushers** (step 7, Staff, volunteers and shifts): Who is in each production and who ushers each night.

Conroy extras:

- **Sell online through Whop** (in Meet Conroy): Sell tickets, season passes and recordings online through Whop, with
  checkout shown as powered by Whop.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the season launch message and the school group offer.
- **One-tap call and WhatsApp** (step 2): WhatsApp a teacher the school-show dates and price in one tap, and log the
  class size they want.
- **Keep customers coming back** (step 4): See patrons who bought every season but not this one, and invite them to the
  new show.

#### Golf and country clubs

For golf courses, country clubs and resort clubs with members, tee times and tournaments.

*Examples:* Golf course, Country club, Resort golf club, Driving range, Tennis and racquet club, Beach and social club.

- **Words:** members (for customers) and memberships (for deals).
- **Sales stages:** Enquiry → Tour or trial round → Application in → Approved; won: **Member**; lost: **Did not join**.
- **Extra details on each member:** Membership type · Handicap · Dues paid until · Locker number · Family members ·
  Guest of · Birthday.
- **Suggested follow-ups:** Remind members a month before dues renew; Confirm tee times the evening before; Invite
  members two weeks before each tournament.
- **Sample business:** Blue Ridge Golf and Country Club.

Features:

- **Member records** (step 2): Each member and family with their membership, handicap and every message.
- **Membership stages** (step 2): Each enquiry from tour or trial round to approved member.
- **Dues follow-ups** (step 2): A monthly follow-up that repeats for dues, in the club office's morning email.
- **Members who may leave** (step 4): Members whose dues haven't come in their usual time.
- **Memberships and dues** (step 7, Memberships and packages): Membership types, dues paid and what's owed for each
  member.
- **Tee times** (step 7, Rooms, tables and seats): Book tee times and courts so no slot is booked twice.
- **Tournaments and socials** (step 7, Events and tickets): Sign-ups, pairings and results for tournaments and club
  nights.
- **Hotel and tour partners** (step 7, Partners and commissions): Hotels that send visiting golfers, and green fees owed
  each way.

Conroy extras:

- **Sell online through Whop** (in Meet Conroy): Sell green fees, lessons and tournament places online through Whop,
  with checkout shown as powered by Whop.
- **One-tap call and WhatsApp** (step 2): WhatsApp a member their tee time in one tap, and log whether they're bringing
  guests.
- **Keep customers coming back** (step 4): See members whose dues have slowed, and invite them to the next tournament
  before they leave.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the membership offer and the tournament invitation.

### Creative and media

Photographers, designers, film makers, media, musicians, artists and talent agencies.

Industries: [Photographers and videographers](#photographers-and-videographers) · [Graphic designers and creative
studios](#graphic-designers-and-creative-studios) · [Media, publishing and content
creators](#media-publishing-and-content-creators) · [Recording studios and music
artists](#recording-studios-and-music-artists) · [Artists and art galleries](#artists-and-art-galleries) · [Talent,
modelling and booking agencies](#talent-modelling-and-booking-agencies) · [Film and TV
production](#film-and-tv-production)

#### Photographers and videographers

For wedding, portrait, event and product photographers, videographers, drone pilots and studios.

*Examples:* Wedding photographer, Portrait and family studio, Event photographer, Videographer, Drone filming, Product
and food photos, School and graduation photos, Photo booth hire.

- **Words:** clients (for customers) and shoots (for deals).
- **Sales stages:** New enquiry → Package sent → Booked with deposit → Shot, now editing; won: **Delivered and paid**;
  lost: **Lost or cancelled**.
- **Extra details on each client:** Shoot date · Shoot type · Location · Package · Package price · Deposit paid ·
  Gallery promised by · Gallery link · May use photos in adverts · Must-have shots.
- **Suggested follow-ups:** Ask for the balance three days before the shoot; Tell the client when the gallery is ready;
  Invite last year's clients to book a family or anniversary shoot.
- **Sample business:** Golden Hour Lens Studio.
- **Good to know:** Drone filming needs a civil aviation permit in Jamaica, and photos of people, especially children,
  need their or a parent's agreement before you show them.

Features:

- **Client records** (step 2): Every client with past shoots, packages, family dates and every message.
- **Shoot stages** (step 2): Move each shoot from enquiry to package sent to booked to delivered, with its value.
- **Packages and add-ons as products** (step 2): Your packages, albums, prints and drone time as products to put on a
  quote.
- **Print and album orders** (step 2): Prints, albums and frames ordered after the shoot, as orders with items.
- **Family shoot follow-ups** (step 2): A follow-up dated for next year's family photos or a baby's milestone, set after
  each shoot.
- **Where your best shoots come from** (step 4): See which referrals, social media and fairs bring booked shoots and the
  most money.
- **Shoot calendar** (step 7, Appointments and bookings): Every shoot by date and place, with travel time, so you never
  book two at once.
- **Shoot plans and shot lists** (step 7, Projects and progress): Timeline, shot list and key people for each wedding or
  event.
- **Editing and delivery tracker** (step 7, Projects and progress): Each shoot's editing progress and the date you
  promised the gallery.
- **Contracts, deposits and photo permission** (step 7, Forms, consent and waivers): Signed terms, the deposit that
  holds the date, and whether you may use their photos.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): Open the client's WhatsApp in one tap to send a sneak peek and the gallery
  date, and log their reply.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the package email, the date-hold offer and the nudge that
  gets the deposit.
- **Follow-ups that repeat** (step 2): Follow-ups for the balance before the shoot and the gallery date, in your morning
  email.
- **Sell online through Whop** (in Meet Conroy): Sell mini-sessions, prints and photo downloads online through Whop,
  with checkout shown as powered by Whop.
- **Your own brand** (built in step 1): Your logo and colours on printed quotes and your sign-in page, matching your
  photo style.

#### Graphic designers and creative studios

For graphic designers, branding studios, illustrators, animators and web designers.

*Examples:* Graphic designer, Branding studio, Web designer, Illustrator, Animation studio, Motion graphics studio,
Social media designer, Packaging designer.

- **Words:** clients (for customers) and projects (for deals).
- **Sales stages:** New enquiry → Brief received → Quote sent → Deposit paid → In progress; won: **Delivered and paid**;
  lost: **Lost**.
- **Extra details on each client:** Project type · Company · Budget · Deadline · Deposit received · Rounds of changes
  left · Brand files · How they found us.
- **Suggested follow-ups:** Follow up a quote three days after sending it; Remind the client to approve the proof if
  they haven't replied in two days; Check in with past clients every six months about their next design job.
- **Sample business:** Island Ink Creative Studio.

Features:

- **Client and project records** (step 2): Each client with their brief, quotes and every call and message.
- **Projects in stages** (step 2): Every job from enquiry to quote, deposit, delivery and paid.
- **Design packages and prices** (step 2): Your packages and prices as products you can put on a quote.
- **Clients due for new work** (step 4): Clients who haven't ordered in a while, so you can offer the next job.
- **Creative brief form** (step 7, Forms, consent and waivers): A form clients fill in with what they want, which
  becomes a new project.
- **Proofs and approvals** (step 7, Projects and progress): Send a proof, record each round of changes and the client's
  sign-off.
- **Brand kits per client** (step 7, Your trade's own records): Keep each client's logo, fonts and colours together for
  the next job.
- **Time spent per project** (step 7, Projects and progress): Log hours to see which jobs pay and which run over.
- **Agreements and deposits** (step 7, Forms, consent and waivers): Send your terms and track the deposit before work
  starts.

Conroy extras:

- **Conroy the salesperson** (in Meet Conroy): Conroy writes the quote email, the package offer and the nudge that gets
  the deposit paid.
- **Sell online through Whop** (in Meet Conroy): Sell templates, logo packages and design bookings through Whop, with
  checkout powered by Whop.
- **Your own brand** (built in step 1): Your studio's logo and colours on printed quotes and on your team's screens, so
  clients see your brand at work.
- **QuickBooks Online** (step 5): Deposits, invoices and the balance on each project kept in step with QuickBooks
  Online.
- **Digital first** (in Meet Conroy): Conroy shows how to design and present from a phone or laptop, so you start with
  less money.

#### Media, publishing and content creators

For radio, magazines, news sites, publishers, podcasters and creators selling ads and sponsorships.

*Examples:* Radio station, Magazine, News website, Community newspaper, Book publisher, Podcast, Video creator, Social
media influencer.

- **Words:** clients (for customers) and deals (for deals).
- **Sales stages:** New enquiry → Rates sent → Proposal sent → Booked → Ran and invoiced; won: **Paid**; lost: **Lost**.
- **Extra details on each client:** Brand or company · Ad agency · Type of deal · Start date · Budget · Audience wanted
  · Agreement signed · Proof it ran sent.
- **Suggested follow-ups:** Follow up two days after sending your rates; Ask a sponsor about renewing two weeks before
  their run ends; Chase an unpaid ad invoice 30 days after it was sent.
- **Sample business:** Yaad Vibes Media.
- **Good to know:** Radio and TV stations need a broadcasting licence (the Broadcasting Commission in Jamaica), and paid
  posts should be marked as adverts.

Features:

- **Advertiser and sponsor records** (step 2): Each brand and agency with every call, rate sheet and deal.
- **Ad deals in sales stages** (step 2): Each ad or sponsorship from enquiry to booked, ran and paid.
- **Rates and packages** (step 2): Your prices for spots, posts and pages as products you can quote.
- **Renewal follow-ups** (step 2): Follow up before a sponsor's run ends to book the next one.
- **Sponsors who did not come back** (step 4): Sponsors who booked once and never returned, so you can call them.
- **Ad slot calendar** (step 7, Rooms, tables and seats): Which ad slots, episodes or posts are booked and which are
  open.
- **Proof of run and results** (step 7, Projects and progress): Keep screenshots, play logs and view counts to send the
  brand.
- **Brand deal checklist** (step 7, Projects and progress): What you promised each brand, due dates, drafts and
  approvals.
- **Subscribers and renewals** (step 7, Memberships and packages): Subscriber list with renewal dates and what each
  person reads.
- **Authors and manuscripts** (step 7, Projects and progress): For publishers: each author, manuscript stage, rights and
  royalty dates.

Conroy extras:

- **Conroy the salesperson** (in Meet Conroy): Conroy writes the sponsor pitch, the rates email and the message that
  closes the deal.
- **Sell online through Whop** (in Meet Conroy): Sell e-books, courses, memberships and shout-outs through Whop, with
  checkout powered by Whop.
- **Ask in plain words** (step 6): Ask "Which sponsors haven't booked since Easter?" and get the list in plain words.
- **QuickBooks Online** (step 5): Ad invoices, sponsor payments and agency balances kept in step with QuickBooks Online.
- **Digital first** (in Meet Conroy): Conroy shows how to film, edit and post from your phone, so you start without a
  studio.

#### Recording studios and music artists

For studios, producers, artists and managers building a music career.

*Examples:* Recording studio, Music producer, Beat maker, Reggae or dancehall artist, Artist manager, Gospel group,
Session musician, Songwriter.

- **Words:** clients (for customers) and bookings (for deals).
- **Sales stages:** New enquiry → Rate and date sent → Deposit paid → Booked; won: **Done and paid**; lost: **Did not
  book**.
- **Extra details on each client:** Booking type · Date · Venue or city · Fee agreed · Deposit received · Promoter or
  contact · Needs list sent · Songs or riddim · Show abroad.
- **Suggested follow-ups:** Follow up with a promoter three days after sending your rate and dates; Remind the client
  the day before a studio session; Chase the show balance a week before the date.
- **Sample business:** Riddim Yard Studios, Kingston.

Features:

- **Client and promoter records** (step 2): Each artist, promoter and client with every call, booking and message.
- **Bookings in stages** (step 2): Every show, session or feature from enquiry to deposit, done and paid.
- **Session and beat prices** (step 2): Studio hours, mixing, beats and features as products to quote.
- **Clients who haven't booked lately** (step 4): Artists and promoters who booked before but not lately.
- **Studio and show calendar** (step 7, Rooms, tables and seats): Which studio rooms and show dates are taken, with
  reminders.
- **Session notes and files** (step 7, Projects and progress): Each song's versions, mix notes and files for the client.
- **Tours and travel** (step 7, Events and tickets): Flights, visas, needs lists and contacts for shows abroad.
- **Songs and royalty splits** (step 7, Projects and progress): Each song's writers, splits and registration with the
  royalty society.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): Confirm a session time or show details by WhatsApp in one tap, and log what
  was agreed.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the booking pitch to promoters and the message that gets
  the deposit sent.
- **Sell online through Whop** (in Meet Conroy): Sell beats, studio time and fan memberships through Whop, with checkout
  shown as powered by Whop.
- **Digital first** (in Meet Conroy): Conroy shows how to record, mix and release from a laptop and phone before buying
  gear.
- **QuickBooks Online** (step 5): Session fees, show deposits and balances kept in step with QuickBooks Online.

#### Artists and art galleries

For painters, sculptors and art galleries selling to collectors, hotels and companies.

*Examples:* Painter, Sculptor, Portrait artist, Art gallery, Art dealer, Muralist, Printmaker, Art fair organiser.

- **Words:** collectors (for customers) and sales (for deals).
- **Sales stages:** New enquiry → Viewed the work → Price shared → On hold; won: **Sold**; lost: **Did not buy**.
- **Extra details on each collector:** Styles they like · Budget range · Collector type · Pieces bought · Last purchase
  date · Commission brief · Shipping address · Met at.
- **Suggested follow-ups:** Follow up with a collector two days after they view a piece; Invite past buyers to the next
  exhibition opening two weeks ahead; Check in with a commission client when the sketch is ready to approve.
- **Sample business:** Blue Mahoe Art Gallery, Port Antonio.

Features:

- **Collector records** (step 2): Each collector with what they bought, what they like and every message.
- **Sales in stages** (step 2): Each artwork enquiry from viewing to hold, sale and delivery.
- **Artworks as products** (step 2): Each piece with size, medium and price, ready to put on an order.
- **Collectors due a new piece** (step 4): Collectors who haven't bought in a year, to invite to the next show.
- **Where each artwork is** (step 7, Listings and units): Studio, gallery, on hold, sold or on loan, for every piece.
- **Commissions** (step 7, Projects and progress): Custom pieces with brief, sketch approval, deposit and due date.
- **Exhibitions and openings** (step 7, Events and tickets): Guest lists, replies and who bought at each show.
- **Certificates of authenticity** (step 7, Listings and units): Record each work's certificate and its history of
  owners.

Conroy extras:

- **Photo to data** (step 6): Snap a collector's business card at an opening and Conroy adds them as a lead for you to
  confirm.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the note to a collector about a new piece that matches
  their taste.
- **Sell online through Whop** (in Meet Conroy): Sell prints, commissions and digital art downloads through Whop, with
  checkout powered by Whop.
- **Ask in plain words** (step 6): Ask "Who bought the most from me in the last two years?" and get the list in plain
  words.
- **Digital first** (in Meet Conroy): Conroy shows how to photograph, price and sell your work from a phone before
  renting a space.

#### Talent, modelling and booking agencies

For talent and modelling agencies, booking agents and promo staff agencies that place talent.

*Examples:* Modelling agency, Talent agency, Booking agent for acts, Promo staff agency, Voice-over agency, Event hosts
and MCs agency.

- **Words:** clients (for customers) and bookings (for deals).
- **Sales stages:** Client enquiry → Talent proposed → Option held → Confirmed; won: **Done and paid**; lost: **Lost**.
- **Extra details on each client:** Talent booked · Job date · Job type · Fee agreed · Our commission (%) · Usage and
  rights · Client contact on the day.
- **Suggested follow-ups:** Follow up before an option expires; Send call times to the talent the day before; Chase the
  client's payment 30 days after the job.
- **Sample business:** Island Faces Model and Talent Agency.
- **Good to know:** Many talent are young, so get a parent's consent for minors, and some countries license employment
  and booking agencies.

Features:

- **Client records** (step 2): Brands, agencies and promoters with every booking, call and message.
- **Booking stages** (step 2): Each booking from talent proposed to option held, confirmed and paid.
- **Option follow-ups** (step 2): A follow-up before each option expires, in your morning email.
- **Where bookings come from** (step 4): Which agents, referrals and adverts bring the most bookings, month by month.
- **Talent roster** (step 7, Staff, volunteers and shifts): Each model or act with sizes, skills, rates and when they're
  available.
- **Commissions** (step 7, Partners and commissions): Commission on each booking, what the talent is owed and what's
  been paid.
- **Contracts and image rights** (step 7, Forms, consent and waivers): Signed terms and how long a client may use the
  photos or video.
- **Castings** (step 7, Appointments and bookings): Castings booked by date, with who is going and what to bring.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): Open a client's WhatsApp in one tap to send three talent options, and log
  which one they held.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the talent proposal and the follow-up that turns an option
  into a confirmed booking.
- **QuickBooks Online** (step 5): Booking invoices, client payments and balances kept in step with QuickBooks Online.
- **Bank-style safety** (step 3): Two-step sign-in and a log nobody can edit protect talent's addresses and personal
  details.

#### Film and TV production

For film, TV, advert and music video producers, and production service companies.

*Examples:* Advert producer, Music video producer, Documentary maker, TV production company, Production services for
visiting shoots, Company video producer, Location manager.

- **Words:** clients (for customers) and productions (for deals).
- **Sales stages:** Enquiry → Treatment sent → Budget agreed → Contract signed; won: **Shot and delivered**; lost:
  **Lost**.
- **Extra details on each client:** Production type · Shoot dates · Locations · Budget · Deposit paid · Permits needed ·
  Delivery date · Agency.
- **Suggested follow-ups:** Follow up three days after sending a treatment; Confirm crew and locations two days before a
  shoot; Chase the final payment a week after delivery.
- **Sample business:** Blue Hole Pictures.
- **Good to know:** Filming in public places needs permits (in Jamaica, through the film commission at JAMPRO), and
  people you film should sign releases.

Features:

- **Client and agency records** (step 2): Each brand, agency and broadcaster with every production, call and email.
- **Production stages** (step 2): Each job from treatment to budget, contract and delivered.
- **Pitch follow-ups** (step 2): A follow-up for every treatment and budget sent, in your morning email.
- **Where your work comes from** (step 4): Which agencies, referrals and adverts bring signed productions.
- **Production schedule** (step 7, Projects and progress): Pre-production, shoot, edit and delivery dates for each job.
- **Crew list** (step 7, Staff, volunteers and shifts): Crew with roles, day rates and who is booked for each shoot.
- **Location permits** (step 7, Paperwork checklists): Filming permits, location agreements and insurance, ticked off
  for each shoot.
- **Talent and location releases** (step 7, Forms, consent and waivers): Signed releases for the people and places you
  film.

Conroy extras:

- **Conroy the salesperson** (in Meet Conroy): Conroy writes the treatment cover note and the follow-up that gets the
  budget signed.
- **One-tap call and WhatsApp** (step 2): Open an agency producer's WhatsApp in one tap to send the edit link, and log
  their notes.
- **QuickBooks Online** (step 5): Production deposits, invoices and balances kept in step with QuickBooks Online.
- **Digital first** (in Meet Conroy): Conroy shows how to shoot and edit with phones and a laptop first, so you start
  before buying cameras.

### Money and professional

Accountants, lawyers, insurers, lenders, credit unions, cambios, savings groups, advisers.

Industries: [Accountants, bookkeepers and tax help](#accountants-bookkeepers-and-tax-help) · [Law firms and
attorneys](#law-firms-and-attorneys) · [Insurance agents and brokers](#insurance-agents-and-brokers) · [Banks, credit
unions and co-ops](#banks-credit-unions-and-co-ops) · [Microfinance and money lenders](#microfinance-and-money-lenders)
· [Money transfer and cambios](#money-transfer-and-cambios) · [Financial advisers and
planners](#financial-advisers-and-planners) · [Mortgage and loan brokers](#mortgage-and-loan-brokers) · [Notaries,
signing agents and JPs](#notaries-signing-agents-and-jps) · [Immigration, visa and study-abroad
help](#immigration-visa-and-study-abroad-help) · [Partner and savings groups](#partner-and-savings-groups) · [Corporate
and trust service providers](#corporate-and-trust-service-providers) · [Citizenship by investment
agents](#citizenship-by-investment-agents) · [Assessors and loss adjusters](#assessors-and-loss-adjusters)

#### Accountants, bookkeepers and tax help

For accounting firms, bookkeepers, tax return preparers and payroll services with many small clients.

*Examples:* Accounting firm, Bookkeeper, Tax return preparer, Payroll service, Auditor, Business registration help,
Bookkeeping done online.

- **Words:** clients (for customers) and jobs (for deals).
- **Sales stages:** New enquiry → Meeting held → Fee quote sent → Engagement letter sent; won: **Signed on as client**;
  lost: **Lost or went elsewhere**.
- **Extra details on each client:** Services needed · Tax number · Year end · Registered for sales tax · Employees on
  payroll · Monthly fee · Records arrive by · Bookkeeping system used · Documents still missing.
- **Suggested follow-ups:** Ask each client for last month's receipts and bank statements on the 5th; Remind clients a
  month and a week before the income tax deadline; Send the engagement letter for renewal a month before the new year.
- **Sample business:** Mandeville Ledger and Tax Services.
- **Good to know:** Clients' tax numbers, bank details and income are private, so give staff only the access they need
  and follow your country's privacy law.

Features:

- **Client records** (step 2): Every client with their tax number, year end, services and every call and message.
- **Sales stages for new clients** (step 2): Move each enquiry from first meeting to fee quote to signed engagement
  letter.
- **Repeating follow-ups** (step 2): Monthly follow-ups for every client that repeat, plus a dated one before each
  yearly deadline.
- **Clients who may leave** (step 4): Clients past their usual time between payments, so you call before year end.
- **Fees and unpaid bills** (step 5): Your invoices, payments and balances for each client kept in step with QuickBooks.
- **Ask about your clients** (step 6): Ask "Which follow-ups are due this week?" or "What did each client pay this
  year?".
- **Filing deadline calendar** (step 7, Cases and files): Each client's income tax, sales tax and payroll deadlines in
  one calendar, with reminders.
- **Missing documents chaser** (step 7, Paperwork checklists): A list of statements and receipts still needed, with
  reminders sent to the client.
- **Engagement letters and renewals** (step 7, Policies, contracts and renewals): See whose letter is signed, and renew
  each one before the new year starts.
- **Work status for each client** (step 7, Cases and files): Each return or month's books: waiting on client, in
  progress, in review or filed.

Conroy extras:

- **Photo to data** (step 6): Snap a new client's business card and Conroy adds them as a lead with their tax number for
  you to confirm.
- **QuickBooks Online** (step 5): Your firm's own clients, invoices and payments stay in step with QuickBooks Online, so
  billing is never typed twice.
- **Follow-ups that repeat** (step 2): Monthly follow-ups for sales tax and payroll repeat on their own, and each staff
  member gets a morning list.
- **One-tap call and WhatsApp** (step 2): WhatsApp a client in one tap for missing statements, then log what they
  promised and when.
- **Made for your country** (step 1 and Meet Conroy): Your currency and time zone, with guidance on registering and on
  tax in your country, such as GCT in Jamaica.

#### Law firms and attorneys

For attorneys-at-law, law chambers and legal clinics doing property, family, court and company work.

*Examples:* Sole attorney-at-law, Law chambers, Conveyancing practice, Family and divorce lawyer, Criminal defence,
Accident and injury claims, Company and commercial law, Wills and estates.

- **Words:** clients (for customers) and cases (for deals).
- **Sales stages:** New enquiry → Conflict checked → Consultation booked → Fee quote sent; won: **Retained and signed**;
  lost: **Lost or declined**.
- **Extra details on each client:** Type of case · Other side's name · Court or registry · Next court date · Referred by
  · Fee agreed · Deposit received · Title volume and folio · Tax number.
- **Suggested follow-ups:** Remind the client two days before their consultation, with what to bring; Follow up three
  days after a fee quote that hasn't been signed; Remind the client a week and a day before each court date.
- **Sample business:** Hope River Attorneys-at-Law.
- **Good to know:** Attorneys must keep client matters confidential and handle client money under their legal council's
  accounts rules, so access and records need extra care.

Features:

- **Client and enquiry records** (step 2): Every client and enquiry with the type of case, notes, calls and messages in
  one place.
- **Case stages from enquiry to signed** (step 2): Move each enquiry from consultation to fee quote to signed, with a
  follow-up after each meeting.
- **Who sends you work** (step 4): See which referrals, past clients and adverts bring the cases you take on.
- **Fees and payments** (step 5): Fee quotes, invoices and payments for each case kept in step with QuickBooks.
- **Conflict check** (step 7, Cases and files): Search every client and every other side by name before you take on a
  new case.
- **Case files** (step 7, Cases and files): Each case with its parties, documents, deadlines and every note on one page.
- **Court dates and deadlines** (step 7, Cases and files): A calendar of hearings and filing deadlines, with reminders a
  week and a day before.
- **Documents still needed** (step 7, Paperwork checklists): Track the ID, title, will or contract you are still waiting
  on from the client.
- **Time and fees on each case** (step 7, Cases and files): Time spent and fixed fees on each case, ready to bill.
- **Money held for clients** (later): Client money kept apart under the attorneys' accounts rules needs a proper trust
  ledger.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): One tap to WhatsApp a client their court date or what to bring, then log that
  they confirmed.
- **Photo to data** (step 6): Snap a new client's business card and Conroy adds them as a contact; ID photos are not
  read in this build.
- **Follow-ups that repeat** (step 2): Repeating follow-ups chase the papers still missing, and each lawyer gets a
  morning email of what's due.
- **Bank-style safety** (step 3): Two-step sign-in and a log nobody can edit show who opened each client's file, so
  private matters stay private.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the fee quote message and a polite nudge to people who
  haven't signed yet.

#### Insurance agents and brokers

For insurance agents, brokers and agencies selling motor, home, life, health and business cover.

*Examples:* Insurance broker, Life insurance agent, Motor and home insurance, Health insurance agent, Business
insurance, Group and staff cover, Corporate agency.

- **Words:** clients (for customers) and policies (for deals).
- **Sales stages:** New enquiry → Details collected → Quotes compared → Quote sent; won: **Policy issued**; lost: **Lost
  or not taken**.
- **Extra details on each client:** Type of cover · Insurer · Policy number · Renewal date · Premium · Commission ·
  Vehicle or property insured · Date of birth · Household members · Claim open.
- **Suggested follow-ups:** Remind the client 60 days and 30 days before their policy renews; Follow up two days after
  sending a quote; Send each client a birthday greeting and a yearly cover check-in.
- **Sample business:** Seaview Insurance Brokers.
- **Good to know:** Insurance agents and brokers need a licence from the financial regulator (the FSC in Jamaica), and
  clients' health and claims details must be kept private.

Features:

- **Client and household records** (step 2): Every client and their family with all their policies, notes, calls and
  messages.
- **Quote stages** (step 2): Move each enquiry from details collected to quote sent to policy issued.
- **Quote follow-ups** (step 2): A follow-up for every quote not yet taken, and a reminder email each morning.
- **Ask about your clients** (step 6): Ask "How many quotes are waiting at each stage?" or "Who is due a call today?".
- **Policies and renewal dates** (step 7, Policies, contracts and renewals): Each policy with insurer, premium and
  renewal date, with reminders at 90, 60 and 30 days.
- **Claims tracker** (step 7, Cases and files): Each claim from reported to paid, so you can update the client before
  they ask.
- **Gaps in cover** (step 7, Group messages and special dates): See clients with motor cover but no home or life policy,
  to offer what's missing.
- **Commission tracker** (step 7, Partners and commissions): Commission due by insurer and policy, and what has been
  paid.
- **Who renewed and who left** (step 7, Policies, contracts and renewals): A renewals list each month, with who renewed
  and who went elsewhere.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): WhatsApp a renewal reminder in one tap, then log whether the client wants to
  renew or get new quotes.
- **Photo to data** (step 6): Snap a prospect's business card and Conroy adds them as a lead; licence and ID photos are
  not read.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the renewal message and the home or life cover offer, for
  you to check before sending.
- **Follow-ups that repeat** (step 2): A follow-up dated before each renewal, with a morning email to each agent of who
  to call today.
- **Bank-style safety** (step 3): Two-step sign-in and alerts when someone opens too many client files protect your book
  of clients.

#### Banks, credit unions and co-ops

For credit unions, community banks, building societies and co-operatives serving members.

*Examples:* Credit union, Community bank, Building society, Co-operative society, Workplace credit union, Farmers'
co-operative, Friendly society.

- **Words:** members (for customers) and applications (for deals).
- **Sales stages:** New enquiry → Documents collected → Under review → Approved; won: **Paid out**; lost: **Declined or
  withdrawn**.
- **Extra details on each member:** Member number · Products held · Loan type wanted · Amount wanted · Shares and
  savings · Paid by salary deduction · ID and address checked · ID expiry date · Referred by · Branch.
- **Suggested follow-ups:** Remind the member of missing documents three days after they apply; Offer a new loan or
  savings plan two months before a loan is paid off; Ask for a new ID a month before the member's current ID expires.
- **Sample business:** Rio Grande Co-operative Credit Union.
- **Good to know:** Banks, building societies and credit unions are supervised by financial regulators, so member data
  needs strict access control and balances stay in the banking system.

Features:

- **Member records** (step 2): Every member with their products, branch, calls, visits and messages in one place.
- **Loan application stages** (step 2): Move each application from enquiry to documents to approved to paid out.
- **Follow-ups on applications** (step 2): A follow-up for every missing document, and a reminder email to each loan
  officer.
- **Loan officer results** (step 4): Applications, approvals and amounts paid out by officer and by branch.
- **Referrals between staff** (step 7, Requests and repairs): A teller passes a member wanting a car loan to a loan
  officer and sees what happened.
- **Documents checklist** (step 7, Paperwork checklists): Payslips, ID, job letter and statements still needed for each
  application.
- **Offers for members** (step 7, Group messages and special dates): Lists such as members with savings but no loan, or
  a loan ending soon, to offer what's next.
- **Member drives and events** (step 7, Events and tickets): Track sign-ups from workplace visits, school drives and
  community events.
- **Member complaints** (step 7, Requests and repairs): Log each member complaint with a number, who has it and how it
  was resolved.
- **Accounts and balances** (later): Balances and repayments stay in your banking system, which Conroy does not replace.

Conroy extras:

- **Bank-style safety** (step 3): Member and loan files get two-step sign-in, a log nobody can edit for examiners, and
  alerts on unusual opening.
- **Departments and org chart** (step 3): Branches and departments each see their own members, while the account owner
  can "View as" any officer.
- **One-tap call and WhatsApp** (step 2): WhatsApp a member which documents are still missing in one tap, and log when
  they'll bring them.
- **Photo to data** (step 6): Snap a new member's filled-in contact form and Conroy adds their details for staff to
  confirm; IDs are not read.
- **Keep customers coming back** (step 4): See members who haven't taken a product or service in their usual time, and
  invite them back.

#### Microfinance and money lenders

For licensed microcredit lenders, small loan companies and pawnshops serving people and small firms.

*Examples:* Microcredit company, Small business loans, Salary advance lender, Pawnshop, Group loans for vendors, Farm
loans, Hire purchase.

- **Words:** borrowers (for customers) and loans (for deals).
- **Sales stages:** New enquiry → Documents collected → Visit or check done → Approved; won: **Loan paid out**; lost:
  **Declined or withdrew**.
- **Extra details on each borrower:** Loan amount · Purpose of loan · Repayment schedule · Next payment due · Days
  behind · Guarantor · Business type · Security or item held · ID and address checked.
- **Suggested follow-ups:** Remind the borrower two days before each payment is due; Call the borrower the day after a
  missed payment; Offer a new loan to good payers when their loan is nearly paid off.
- **Sample business:** Market Day Microcredit Limited.
- **Good to know:** Lending to the public needs a licence in most countries (in Jamaica, a Bank of Jamaica microcredit
  licence), pawnshops may need a pawnbroker or moneylender licence and must record each customer's ID, and collecting
  must follow consumer protection rules.

Features:

- **Borrower records** (step 2): Every borrower with their business, guarantor, loans and every call, visit and message.
- **Loan application stages** (step 2): Move each application from enquiry to documents to approved to paid out.
- **Visit and call follow-ups** (step 2): A follow-up for each visit and missing document, and a morning list for each
  officer.
- **Officer results** (step 4): Loans paid out by each officer against target, and how fast applications close.
- **Repayment schedule** (step 7, Deposits and payment plans): Each loan's payment dates and amounts, and what has been
  paid so far.
- **Late payments and promises** (step 7, Deposits and payment plans): Borrowers behind, by days late and amount, with
  what each promised to pay and when.
- **Group loans** (step 7, Deposits and payment plans): Groups of vendors or farmers with each member's share and
  repayments.
- **Good payers ready for another loan** (step 7, Deposits and payment plans): Borrowers who paid on time and are nearly
  done, ready for a new loan.
- **Pawn pledges** (step 7, Deposits and payment plans): Each item pledged, the loan, the redemption date and
  extensions; unredeemed items go to stock.
- **Interest and loan balances** (later): Interest and balances stay in your loan system; Conroy holds the follow-ups.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): Send a payment reminder by WhatsApp in one tap and log the borrower's reply or
  promise.
- **Photo to data** (step 6): Snap a market vendor's business card and Conroy adds them as a lead; ID photos are not
  read in this build.
- **Ask in plain words** (step 6): Ask "Whose follow-ups are overdue today?" or "How many loans did each officer make
  this month?".
- **Digital first** (in Meet Conroy): Officers run their visits from their phones, with calls, WhatsApp and notes in one
  place and no extra devices.
- **Departments and org chart** (step 3): Each officer sees only the borrowers given to them; the owner can "View as"
  anyone.

#### Money transfer and cambios

For cambios, remittance agents, bill payment counters and money transfer counters in shops.

*Examples:* Cambio, Money transfer agent, Remittance company, Bill payment counter, Shop with a transfer counter,
Currency exchange bureau.

- **Words:** customers (for customers) and orders (for deals).
- **Sales stages:** Rate enquiry → Rate quoted → ID checked → Order booked; won: **Completed**; lost: **Lost**.
- **Extra details on each customer:** ID type and number · ID expiry date · Tax number · Usual sending country · Regular
  senders or receivers · Source of money · Usual currency · Business customer · Wants rate updates.
- **Suggested follow-ups:** Remind customers whose ID expires next month to bring a new one; Send rate updates each
  morning to customers who asked for them; Check in with business customers who haven't ordered in 30 days.
- **Sample business:** Linstead Cambio and Money Transfer.
- **Good to know:** Cambios and remittance agents need a licence (from the Bank of Jamaica in Jamaica) and must check ID
  and keep records, so customer data needs strict care.

Features:

- **Customer records** (step 2): Every customer with ID, usual currency, senders and every visit and message.
- **Orders from business customers** (step 2): Track rate quotes and booked currency orders from shops and importers.
- **Follow-ups and reminders** (step 2): Follow-ups for quotes and missing papers, with a reminder email each morning.
- **Regulars who stopped coming** (step 4): See regular customers who haven't been in for a while, and your busiest
  months.
- **ID expiry reminders** (step 7, Policies, contracts and renewals): See whose ID has run out or soon will, and ask for
  a new one at their next visit.
- **Regular senders and receivers** (step 7, Your trade's own records): Each customer's usual senders and receivers, so
  repeat visits go faster.
- **Rate updates** (step 7, Group messages and special dates): Send today's rates to customers who asked, by WhatsApp or
  email.
- **Transfer records and reports** (later): Transfers, cash and reports to the authorities stay in your licensed system.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): WhatsApp a customer that their money has arrived, or today's rate, in one tap,
  and log it.
- **Keep customers coming back** (step 4): See regular senders who have stopped coming, and send a friendly note before
  they use another counter.
- **Photo to data** (step 6): Snap a business customer's card and Conroy adds them as a lead; ID photos are not read in
  this build.
- **Bank-style safety** (step 3): Customer IDs and transfer details get two-step sign-in, a log nobody can edit, and
  alerts on unusual opening.
- **Ask in plain words** (step 6): Ask "Which business customers bought US dollars last week?" or "Who is due to buy
  again?".

#### Financial advisers and planners

For financial planners and investment and pension advisers looking after families and businesses.

*Examples:* Financial planner, Investment adviser, Pension adviser, Retirement planning, Unit trust and fund sales,
Wealth adviser, Education savings planning.

- **Words:** clients (for customers) and plans (for deals).
- **Sales stages:** New enquiry → First meeting → Needs and goals noted → Plan presented; won: **Plan accepted**; lost:
  **Lost**.
- **Extra details on each client:** Household members · Date of birth · Comfort with risk · Goals · Amount invested with
  you · Next review date · ID and address checked · ID expiry date · Source of money noted.
- **Suggested follow-ups:** Invite each client to their yearly review a month before it's due; Check in with clients as
  they near retirement age; Ask for a new ID two months before the current one expires.
- **Sample business:** Doctor Bird Financial Planning.
- **Good to know:** Giving investment or pension advice needs a licence from the financial regulator (the FSC in
  Jamaica), and client ID and money records must be kept safe.

Features:

- **Family records** (step 2): Each client with spouse, children, goals and every meeting, call and message.
- **Sales stages** (step 2): Move each enquiry from first meeting to plan presented to accepted.
- **Follow-ups after meetings** (step 2): A follow-up after every meeting and plan, and a reminder email each morning.
- **Clients overdue for a review** (step 4): Clients past their usual time between paid reviews, so you can book the
  next one.
- **Fees and commissions** (step 5): Fees billed and paid for each client kept in step with QuickBooks.
- **Yearly reviews** (step 7, Appointments and bookings): Every client's review date, with a reminder to book it and
  notes from the last one.
- **Life event check-ins** (step 7, Group messages and special dates): Prompts after a birth, marriage, new job or
  retirement to look at the plan again.
- **ID and paperwork checks** (step 7, Paperwork checklists): ID, proof of address and source of money for each client,
  with expiry reminders.
- **Advice records** (step 7, Cases and files): What you recommended, why it suits them and their signed agreement, kept
  on file.

Conroy extras:

- **Follow-ups that repeat** (step 2): A follow-up dated for each client's review, and each adviser gets a morning list
  of who to call.
- **Bank-style safety** (step 3): Two-step sign-in, a log nobody can edit and alerts on unusual record opening, for the
  privacy clients expect.
- **One-tap call and WhatsApp** (step 2): One tap to WhatsApp a client to book their yearly review, then log the date
  they chose.
- **Ask in plain words** (step 6): Ask "Which reviews are due this month?" or "Where did this year's new clients come
  from?".
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the review invitation and a clear summary of the plan, for
  you to check before sending.

#### Mortgage and loan brokers

For mortgage brokers, loan advisers and housing finance agents helping buyers get approved.

*Examples:* Mortgage broker, Loan adviser, Housing finance agent, Car loan broker, Business loan broker, Help for buyers
living abroad.

- **Words:** clients (for customers) and loans (for deals).
- **Sales stages:** New enquiry → Pre-qualified → Documents collected → Sent to lender → Approved; won: **Loan closed**;
  lost: **Lost or declined**.
- **Extra details on each client:** Loan wanted · Price of home · Income per month · Lender chosen · Pays into housing
  trust · Documents still missing · Fixed rate ends · Referral partner · Lives abroad.
- **Suggested follow-ups:** Chase missing documents three days after the first request; Remind the client and the
  realtor a week before the closing date; Contact past clients three months before their fixed rate ends.
- **Sample business:** Keys to Home Mortgage Advisers.
- **Good to know:** Arranging loans may need a licence or registration where you work, and buyers' income and ID papers
  must be kept private.

Features:

- **Client records** (step 2): Every buyer with income, home price, documents and every call and message.
- **Loan stages** (step 2): Move each loan from enquiry to pre-qualified to approved to closed.
- **Follow-ups for documents** (step 2): A follow-up for each missing payslip or letter, and a reminder email each
  morning.
- **Where your closed loans come from** (step 4): See which partners and adverts bring loans that close.
- **Document checklist by lender** (step 7, Paperwork checklists): Payslips, job letter, ID, statements and valuation
  that each lender needs.
- **Deadlines on each loan** (step 7, Cases and files): Approval expiry, rate expiry and closing date, with reminders
  before each.
- **Referral partners** (step 7, Partners and commissions): Realtors, lawyers and developers who send buyers, and how
  many of their loans close.
- **Rate and refinance reminders** (step 7, Group messages and special dates): Past clients whose fixed rate ends soon,
  ready for a refinance talk.
- **Commissions** (step 7, Partners and commissions): Commission due from each lender and what has been paid.

Conroy extras:

- **Photo to data** (step 6): Snap a buyer's business card from a home show and Conroy adds them as a lead; payslips and
  IDs are not read.
- **One-tap call and WhatsApp** (step 2): WhatsApp a buyer the list of what's still missing in one tap, and log when
  they'll send it.
- **Follow-ups that repeat** (step 2): Repeating follow-ups chase each missing document until it arrives, with a morning
  list for each adviser.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the update for the realtor and the refinance offer, for you
  to check before sending.

#### Notaries, signing agents and JPs

For notaries public, mobile signing agents and justices of the peace who witness and certify papers.

*Examples:* Notary public, Mobile signing agent, Loan signing agent, Justice of the peace, Apostille and document
service, Commissioner for oaths.

- **Words:** clients (for customers) and appointments (for deals).
- **Sales stages:** Request received → Papers checked → Appointment set; won: **Signed and done**; lost: **Cancelled or
  no-show**.
- **Extra details on each client:** Document type · Number of signers · ID checked · ID type and number · Where to meet
  · Fee charged · Sent by · Papers due back by.
- **Suggested follow-ups:** Remind the person the day before, with the ID and papers to bring; Follow up the next day if
  signed papers haven't gone back to the sender; Check in each month with the lawyers and banks who send you signings.
- **Sample business:** Savanna-la-Mar Notary and Signing Services.
- **Good to know:** Notaries are appointed under law, justices of the peace in Jamaica serve without charge, and
  signers' ID details must be kept private.

Features:

- **Client and request records** (step 2): Everyone who came, what they signed and every call and message in one place.
- **Request stages** (step 2): Move each request from received to appointment set to signed and done.
- **Follow-ups** (step 2): Follow-ups for papers to return and appointments to confirm, with a morning email.
- **Where your work comes from** (step 4): See which lawyers, banks and companies send the most signings.
- **Appointment calendar** (step 7, Appointments and bookings): Book signings at the office or on the road, with the
  address and papers needed.
- **Signing register** (step 7, Cases and files): A dated record of each document, signer and ID shown, kept in order.
- **Firms that send you work** (step 7, Partners and commissions): Lawyers, banks and title firms who send signings,
  with fees and how often.
- **Travel and fees** (step 7, Quotes, prices and measurements): Fee and travel cost for each signing, for notaries and
  signing agents.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): WhatsApp the time, the place and the ID to bring in one tap, and log that they
  confirmed.
- **Photo to data** (step 6): Snap a client's business card and Conroy adds them with phone and email; ID photos are not
  read.
- **Follow-ups that repeat** (step 2): A repeating check-in with the lawyers and banks who send you signings keeps the
  work coming.
- **Bank-style safety** (step 3): Two-step sign-in and a log nobody can edit protect the ID details in your register.

#### Immigration, visa and study-abroad help

For licensed immigration advisers, study-abroad agents, and visa and passport form help desks.

*Examples:* Immigration adviser, Study-abroad agent, Visa form help desk, Passport and document help, Overseas work
programme agent, Birth, marriage and records help.

- **Words:** clients (for customers) and applications (for deals).
- **Sales stages:** New enquiry → Consultation held → Fee agreed → Documents collected; won: **Application sent**; lost:
  **Lost or withdrew**.
- **Extra details on each client:** Country wanted · Type of application · Passport expiry date · Documents still
  missing · School or programme · Application deadline · Biometrics or interview date · Fee agreed · Decision.
- **Suggested follow-ups:** Chase missing documents three days after the consultation; Remind the client a week and a
  day before biometrics or an interview; Warn the client six months before their passport expires.
- **Sample business:** Pathways Study and Visa Advisory.
- **Good to know:** Only licensed or authorised advisers may give immigration advice for many countries, nobody can
  promise a visa, and clients' papers must be kept private.

Features:

- **Client records** (step 2): Every client with country, type of application, documents and every call and message.
- **Application stages** (step 2): Move each client from consultation to documents to application sent.
- **Follow-ups for documents** (step 2): A follow-up for each missing document, and a reminder email each morning.
- **Where your clients come from** (step 4): See which referrals, churches, schools and adverts bring signed clients.
- **Document checklist by country** (step 7, Paperwork checklists): What each type of application needs, ticked off as
  the client brings it.
- **Key dates** (step 7, Cases and files): Passport expiry, school deadlines, biometrics and interviews, with reminders.
- **Application status** (step 7, Cases and files): Waiting, more papers asked for, approved or refused, with the date
  of each change.
- **Schools and programmes** (step 7, Partners and commissions): Schools you work with, their intake dates and what each
  one needs.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): WhatsApp a client their biometrics date or a missing document in one tap, and
  log their reply.
- **Photo to data** (step 6): Snap an enquiry card from a school fair and Conroy adds them as a lead; passport photos
  are not read.
- **Bank-style safety** (step 3): Two-step sign-in and a log nobody can edit protect passports, birth records and bank
  letters.
- **Follow-ups that repeat** (step 2): Repeating follow-ups chase each missing document until it's in, with each staff
  member's morning list.

#### Partner and savings groups

For partner bankers, sou-sou and box hand groups, and church and workplace savings circles.

*Examples:* Partner banker, Sou-sou group, Box hand or meeting turn, Church savings circle, Workplace partner, Market
vendors' partner, Savings circle for family abroad.

- **Words:** members (for customers) and hands (for deals).
- **Sales stages:** Asked to join → Hand agreed → Paying in → Drew their hand; won: **Finished**; lost: **Dropped out**.
- **Extra details on each member:** Hands taken · Payment per hand · Pay day · Draw turn · Draw date · Times behind ·
  Brought in by · Pays from abroad.
- **Suggested follow-ups:** Remind each member the day before pay day; Call any member who misses a payment the next
  morning; Tell the member a week before their draw date.
- **Sample business:** Faith Circle Partner Group, Spanish Town.
- **Good to know:** An informal partner holds no deposits for profit: keep honest records, charge no interest, and only
  collect what members agreed.

Features:

- **Members and their hands** (step 2): Each member with how many hands, what they pay and every call and message.
- **Join to finished stages** (step 2): Each member from asked to join to paying in, drew their hand and finished.
- **Pay day follow-ups** (step 2): Weekly or monthly follow-ups that repeat on pay day, in the banker's morning email.
- **Draw order and payment record** (step 7, Deposits and payment plans): Who draws in which turn and on which date, and
  each payment made toward the round.
- **Who is behind** (step 7, Deposits and payment plans): Members behind on payments, by how many turns and how much,
  before the next draw.
- **Messages to the whole group** (step 7, Group messages and special dates): Pay day and draw day messages to every
  member of a round at once.
- **Group rules everyone agrees** (step 7, Forms, consent and waivers): Each member agrees the hand, pay day and draw
  order on their phone before the round starts.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): WhatsApp a member on pay day in one tap, then log 'paid' or the day they
  promised.
- **Follow-ups that repeat** (step 2): A weekly pay-day follow-up repeats for every member, and the banker gets a
  morning list of who to collect from.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the friendly pay-day reminder and the message that fills
  the next round.
- **Bank-style safety** (step 3): Two-step sign-in and a log nobody can edit, so members can trust who saw their money
  records.
- **Digital first** (in Meet Conroy): Run the whole partner from your phone instead of a copybook, with every pay day
  and draw in one place.

#### Corporate and trust service providers

For company formation agents, registered offices and trust and corporate service firms.

*Examples:* Company formation agent, Registered office provider, Trust company, Corporate secretary service, Fund
administrator, Economic substance filing service, International company manager.

- **Words:** clients (for customers) and engagements (for deals).
- **Sales stages:** Enquiry → ID checks started → Checks passed → Engagement signed; won: **Company formed**; lost:
  **Declined or withdrew**.
- **Extra details on each client:** Company name · Place of registration · Directors · Owners checked · Risk rating ·
  Annual fee due · Annual return due · Introduced by.
- **Suggested follow-ups:** Remind the client two months before each annual fee; Chase missing ID papers a week after
  asking; Warn the officer a month before an annual return is due.
- **Sample business:** Seven Mile Corporate Services.
- **Good to know:** Licensed by the financial regulator (CIMA in Cayman, the FSC in the BVI); client ID and ownership
  records need strict access.

Features:

- **Client companies with directors** (step 2): Each client and their companies, with directors, owners and every call
  and email.
- **New client stages** (step 2): Each new client from enquiry to checks passed to engagement signed.
- **Follow-ups for missing papers** (step 2): A follow-up for each missing ID or ownership paper, in your morning email.
- **Fees and balances** (step 5): Annual fees, invoices and payments kept in step with QuickBooks Online.
- **ID and ownership checklist** (step 7, Paperwork checklists): ID, address and ownership papers for every director and
  owner, ticked off.
- **Yearly renewals and filing dates** (step 7, Policies, contracts and renewals): Registered office fees, annual
  returns and substance filings by date, with reminders.
- **Introducers** (step 7, Partners and commissions): Lawyers and banks that introduce clients, and any fees owed.
- **Registers and filings** (later): Statutory registers and filings stay in your licensed registry system.

Conroy extras:

- **Bank-style safety** (step 3): Two-step sign-in, a log nobody can edit and alerts on unusual opening, for owner and
  ID records.
- **Follow-ups that repeat** (step 2): Weekly follow-ups chase missing papers until they arrive, in each officer's
  morning email.
- **Departments and org chart** (step 3): Each officer sees only the clients given to them; the owner can "View as"
  anyone.
- **QuickBooks Online** (step 5): Annual fees, disbursements and balances for each client kept in step with QuickBooks
  Online.
- **Made for your country** (step 1 and Meet Conroy): Your currency and time zone, with guidance on registering and on
  tax where your firm is licensed.

#### Citizenship by investment agents

For licensed agents helping families apply for Caribbean citizenship through investment programmes.

*Examples:* Licensed CBI agent, Marketing agent for a programme, Developer's investment sales desk, Due diligence
paperwork service, Family office adviser, Passport help for new citizens.

- **Words:** applicants (for customers) and applications (for deals).
- **Sales stages:** Enquiry → Eligibility checked → Documents collected → Submitted; won: **Approved**; lost:
  **Withdrew**.
- **Extra details on each applicant:** Programme country · Investment route · Family members · Nationality · Documents
  still missing · Submitted on · Referred by · Fee agreed.
- **Suggested follow-ups:** Chase missing papers a week after asking; Update the applicant each month while the file is
  with the unit; Remind new citizens six months before a passport needs renewing.
- **Sample business:** Sugar Mill Citizenship Advisers, Basseterre.
- **Good to know:** Only government-licensed agents may file; nobody can promise approval; passports and source-of-funds
  papers need strict care.

Features:

- **Applicant and family records** (step 2): Each applicant with family members, programme chosen and every call and
  email.
- **Application stages** (step 2): Each application from eligibility to documents, submitted and approved.
- **Follow-ups for documents** (step 2): A follow-up for each missing paper, in your morning email.
- **Where applicants come from** (step 4): Which partners, events and adverts bring applicants who submit.
- **Document checklist by programme** (step 7, Paperwork checklists): Each programme's required papers, ticked off for
  every family member.
- **Application status and dates** (step 7, Cases and files): Submitted, questions asked, approved or refused, with the
  date of each change.
- **Partners and sub-agents** (step 7, Partners and commissions): Agents and advisers who refer families, and the fees
  owed each way.
- **Source-of-funds files** (later): Bank and source-of-funds papers belong in a secure document system.

Conroy extras:

- **Bank-style safety** (step 3): Two-step sign-in and a log nobody can edit protect passports and source-of-funds
  details.
- **One-tap call and WhatsApp** (step 2): WhatsApp an applicant which papers are still missing in one tap, and log when
  they'll send them.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes clear programme summaries and follow-ups for you to check
  before sending, never promising approval.
- **Follow-ups that repeat** (step 2): Weekly follow-ups chase each missing paper until it arrives, in the case
  officer's morning email.

#### Assessors and loss adjusters

For motor assessors, property loss adjusters and marine surveyors who inspect claims for insurers.

*Examples:* Motor vehicle assessor, Loss adjuster, Marine surveyor, Property damage assessor, Independent claims
inspector, Valuations for insurance.

- **Words:** clients (for customers) and claims (for deals).
- **Sales stages:** Claim received → Inspection booked → Inspected → Report sent; won: **Paid**; lost: **Withdrawn**.
- **Extra details on each client:** Insurer · Claim number · Policyholder · Vehicle or property · Inspection date ·
  Report due · Fee · Repairer.
- **Suggested follow-ups:** Confirm the inspection with the policyholder the day before; Remind the assessor two days
  before a report is due; Chase unpaid fees 30 days after the report.
- **Sample business:** Clarendon Motor Assessors.
- **Good to know:** Assessors and adjusters may need registration with the insurance regulator (the FSC in Jamaica), and
  claim details must be kept private.

Features:

- **Insurer and claim records** (step 2): Each insurer and broker with every claim, call and email.
- **Claim stages** (step 2): Each claim from received to inspected, report sent and paid.
- **Report follow-ups** (step 2): A follow-up for each report due, in each assessor's morning email.
- **Fees and balances** (step 5): Inspection fees, invoices and payments kept in step with QuickBooks Online.
- **Work by insurer** (step 6): Ask 'Which insurers paid us the most this month?' and see who sends the most work.
- **Claims by insurer** (step 7, Cases and files): Each claim with insurer, policyholder, repairer and key dates on one
  page.
- **Inspection visits** (step 7, Jobs and site visits): Book inspections by area and assessor, with notes and photos
  from site.
- **Report due dates** (step 7, Projects and progress): Every report with the date the insurer needs it, flagged before
  it's late.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): WhatsApp a policyholder the inspection time in one tap, and log where the car
  or property will be.
- **Departments and org chart** (step 3): Each assessor sees only the claims given to them; the owner can "View as"
  anyone.
- **Bank-style safety** (step 3): Two-step sign-in and a log nobody can edit protect claim and policyholder details.
- **Keep customers coming back** (step 4): See insurers and brokers whose claims have slowed, and call them before they
  use another firm.

### Business and tech services

Self-employed, IT, consultants, marketing, staffing, call centres, telecoms and utilities.

Industries: [Debt collection agencies](#debt-collection-agencies) · [Self-employed and side
hustles](#self-employed-and-side-hustles) · [IT services and software companies](#it-services-and-software-companies) ·
[Consultants and business coaches](#consultants-and-business-coaches) · [Marketing, advertising and PR
agencies](#marketing-advertising-and-pr-agencies) · [Recruitment and staffing
agencies](#recruitment-and-staffing-agencies) · [Call centres and outsourcing (BPO)](#call-centres-and-outsourcing-bpo)
· [Telecom, cable and internet providers](#telecom-cable-and-internet-providers) · [Power, water and fuel
providers](#power-water-and-fuel-providers) · [Franchise brands](#franchise-brands)

#### Debt collection agencies

For collection agencies and offices collecting overdue accounts for lenders, stores and utilities.

*Examples:* Collection agency, Overdue accounts service, Recovery for lenders and stores, Utility arrears collection,
Bailiff and repossession service, School fees collection.

- **Words:** clients (for customers) and accounts (for deals).
- **Sales stages:** Account received → Debtor contacted → Promise to pay → Paying in parts; won: **Paid in full**; lost:
  **Not collected**.
- **Extra details on each client:** Amount owed · Owed to (client) · Date of last payment · Promise to pay date ·
  Payment plan · Debtor's phone numbers · Our commission rate · Debt disputed · Default notice sent on.
- **Suggested follow-ups:** Remind the debtor the day before a promised payment; Call the debtor the day after a promise
  is missed; Send each client their monthly collections report on the 1st.
- **Sample business:** Fairway Credit Recovery.
- **Good to know:** Collectors must treat debtors fairly under consumer protection law and, in Jamaica, register as data
  controllers, so keep honest records.

Features:

- **Client records** (step 2): Every client company with their accounts, rates and every call and message.
- **Account stages** (step 2): Move each account from received to contacted to promise to paid in full.
- **Call follow-ups** (step 2): A follow-up for every promise and missed call, and a morning list for each collector.
- **Collector results** (step 4): Accounts paid in full by each collector, the money brought in and their target.
- **Commission invoices** (step 5): Your commission invoices to each client, with payments and balances, kept in step
  with QuickBooks.
- **Debtor contact log** (step 7, Cases and files): Every call, letter and visit to a debtor, dated, as a record if
  there's a complaint.
- **Promises to pay** (step 7, Deposits and payment plans): Each promise with its date and amount, flagged the day it's
  missed.
- **Payment plans** (step 7, Deposits and payment plans): Agreed amounts and dates for each account, and what's been
  paid.
- **Reports for clients** (step 7, Cases and files): A monthly report for each client: collected, promised and closed
  accounts.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): WhatsApp a polite payment reminder in one tap and log the debtor's reply or
  new promise.
- **Bank-style safety** (step 3): Two-step sign-in, a log nobody can edit and alerts on unusual record opening, for
  sensitive debt records.
- **Ask in plain words** (step 6): Ask "Which follow-up calls are overdue?" or "How much did each collector bring in
  during March?".
- **Departments and org chart** (step 3): Each collector sees only their own accounts; the owner can "View as" anyone to
  check calls and notes.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes firm but polite reminders and a payment plan offer, for you
  to check before sending.

#### Self-employed and side hustles

For one-person businesses and side hustles selling a service or skill, often from a phone.

*Examples:* Virtual assistant, Writer or editor, Translator, Social media manager, Web developer, Voice-over artist,
Errand runner, Remote worker for overseas clients.

- **Words:** clients (for customers) and jobs (for deals).
- **Sales stages:** New enquiry → Chatted → Quote sent → Agreed; won: **Paid**; lost: **Did not go ahead**.
- **Extra details on each client:** Service wanted · Price agreed · Due date · Where they found you · Country ·
  Preferred contact · Hours spent · Paid in full.
- **Suggested follow-ups:** Follow up a quote two days after you send it; Chase an unpaid job a week after it was due;
  Check in with a past client every three months.
- **Sample business:** Done Right VA Services, Ocho Rios.

Features:

- **Clients and jobs in one place** (step 2): Every client, job and chat together, instead of in your phone and
  notebooks.
- **Jobs in stages** (step 2): Each job from first chat to quote, agreed and paid.
- **Daily follow-up email** (step 2): A morning email of who to chase, quote or check on today.
- **Your services and prices** (step 2): List your services as products and add them to a quote in seconds.
- **Clients due for more work** (step 4): Clients who haven't hired you lately, so you can offer the next job.
- **Money owed to you** (step 5): Who owes you and how much, kept in step with QuickBooks Online.
- **Time tracking** (step 7, Projects and progress): Log the hours on each job to see your real hourly pay.
- **Booking link** (step 7, Appointments and bookings): A link clients use to book a call or a job slot with you.
- **Overseas clients and currencies** (step 7, Quotes, prices and measurements): Quote and track jobs in US dollars or
  pounds as well as your own currency.
- **Contracts and scope** (step 7, Forms, consent and waivers): Send your terms and what's included, and get the
  client's agreement before you start.

Conroy extras:

- **Digital first** (in Meet Conroy): Conroy shows how to run the whole hustle from your phone, so you start with little
  money.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes your offer, your reply to "how much?" and the follow-up
  that lands the job.
- **One-tap call and WhatsApp** (step 2): Reply to a WhatsApp enquiry in one tap, then log what they asked for and your
  price.
- **Sell online through Whop** (in Meet Conroy): Sell a virtual assistant starter package, a translation job or an
  e-book through Whop, with checkout powered by Whop.
- **Money in one place** (in Meet Conroy): Each job's invoice, your phone and data costs as expenses, and sales tax, in
  one place for tax time.

#### IT services and software companies

For IT support firms, computer repair, network installers, web developers and software makers.

*Examples:* IT support for offices, Computer and phone repair, Network and Wi-Fi installers, Web and app developers,
Software sold by subscription, Point-of-sale system dealers, Email and cloud setup, Cyber safety services.

- **Words:** clients (for customers) and deals (for deals).
- **Sales stages:** New enquiry → Needs checked → Demo or site visit → Quote sent; won: **Won**; lost: **Lost**.
- **Extra details on each client:** Number of computers · Service plan · Contract renews on · Software licences ·
  Licence expiry date · Main systems used · Response time promised · Remote access set up.
- **Suggested follow-ups:** Remind the client 60 days before their support plan or licence renews; Call two days before
  a software trial ends; Check in a week after a new setup to make sure all is working.
- **Sample business:** Portmore Tech Solutions.
- **Good to know:** You handle clients' data on their behalf, so follow their instructions and your country's data
  protection law.

Features:

- **Client records** (step 2): Every client with their computers, systems, contacts and every call and message.
- **Sales stages** (step 2): Move each deal from first call to demo or site visit to quote to won.
- **Quote follow-ups** (step 2): A follow-up for every quote, and each technician's reminder email every morning.
- **Clients who may leave** (step 4): Clients past their usual time between payments, so you call before they leave.
- **Monthly billing** (step 5): Monthly plans, invoices and payments kept in step with QuickBooks.
- **Support contracts and renewals** (step 7, Policies, contracts and renewals): Each client's plan, what it covers and
  its renewal date, with a reminder 60 days before.
- **Licences and expiry dates** (step 7, Policies, contracts and renewals): Software, domain and security licences by
  client, flagged a month before they run out.
- **Support requests** (step 7, Requests and repairs): Log each problem, who is on it and when it was fixed, against the
  client's plan.
- **Equipment list for each client** (step 7, Equipment and warranties): Computers, printers and routers at each office,
  with serial numbers and warranty dates.
- **Trials and demos** (step 7, Projects and progress): See who is trying your software, when the trial ends and who to
  call.

Conroy extras:

- **Follow-ups that repeat** (step 2): Monthly check-ins repeat on their own, and dated follow-ups catch licence and
  domain renewals.
- **Bank-style safety** (step 3): Two-step sign-in and a log nobody can edit, which clients expect from the people who
  look after their systems.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the renewal reminder and the upgrade offer when a client's
  computers are getting old.
- **Sell online through Whop** (in Meet Conroy): Sell software plans, setup packages and downloads online through Whop,
  with checkout shown as powered by Whop.
- **Photo to data** (step 6): Snap a client's handwritten order for laptops and Conroy fills in the sale lines for you
  to confirm.

#### Consultants and business coaches

For consultants, business and life coaches, trainers and advisers who sell their time and know-how.

*Examples:* Business consultant, Business or life coach, HR consultant, Management trainer, Grant and proposal writer,
Quality and safety consultant, Farming adviser, Independent expert.

- **Words:** clients (for customers) and projects (for deals).
- **Sales stages:** New enquiry → First call held → Proposal sent → Talking it over; won: **Signed and started**; lost:
  **Lost**.
- **Extra details on each client:** What they need help with · Type of work · Sessions in package · Sessions used ·
  Budget · Decision maker · Proposal sent on · Goals agreed.
- **Suggested follow-ups:** Follow up three days after sending a proposal; Remind the client the day before each
  session; Offer a renewal when two sessions are left in a package.
- **Sample business:** Blue Mountain Business Coaching.

Features:

- **Client and enquiry records** (step 2): Every client and enquiry with their goals, notes, calls and messages in one
  place.
- **Sales stages** (step 2): Move each enquiry from first call to proposal to signed, with its value.
- **Proposal follow-ups** (step 2): A follow-up for every proposal until the client decides, and a morning reminder
  email.
- **Repeat clients and referrals** (step 4): See who comes back, who has gone quiet and who sends you new clients.
- **Fees and payments** (step 5): Invoices and payments for each client kept in step with QuickBooks.
- **Session packages** (step 7, Memberships and packages): Sessions bought, used and left for each client, with a nudge
  when two are left.
- **Booking page for calls and sessions** (step 7, Appointments and bookings): Clients pick a time for a first call or a
  session from your open times.
- **Session notes and goals** (step 7, Your trade's own records): Notes on each session and progress against the
  client's goals, on their record.
- **Monthly support plans** (step 7, Memberships and packages): Clients on monthly support, what's included and when
  each plan renews.

Conroy extras:

- **Conroy the salesperson** (in Meet Conroy): Conroy drafts your proposal message and the follow-up that turns a first
  call into a signed client.
- **One-tap call and WhatsApp** (step 2): One-tap WhatsApp to confirm tomorrow's session, then log how it went straight
  after.
- **Keep customers coming back** (step 4): See which past clients are At risk or Lapsed and offer them a new package
  before they drift away.
- **Sell online through Whop** (in Meet Conroy): Sell coaching packages, workshop seats and guides online through Whop,
  with checkout shown as powered by Whop.
- **Your own brand** (built in step 1): Your logo and colour on printed proposals and your sign-in page, so even a
  one-person practice looks established.

#### Marketing, advertising and PR agencies

For agencies and independent marketers doing social media, advertising, campaigns and PR.

*Examples:* Social media management, Advertising agency, Public relations firm, Influencer management, Market research,
Outdoor billboard advertising.

- **Words:** clients (for customers) and projects (for deals).
- **Sales stages:** New enquiry → Brief received → Pitch sent → Talking terms; won: **Signed and started**; lost:
  **Lost**.
- **Extra details on each client:** Services wanted · Monthly budget · Monthly plan renews on · Brand files received ·
  Social media pages · Who approves posts · Campaign end date · Last results report.
- **Suggested follow-ups:** Follow up three days after a pitch or proposal; Start the renewal talk 30 days before a
  monthly plan ends; Send each client their monthly results report on the 3rd.
- **Sample business:** Ackee Creative Agency.
- **Good to know:** Only message people who agreed to marketing, and mark paid or sponsored posts as adverts.

Features:

- **Client and enquiry records** (step 2): Every client with their services, brand notes, calls and messages in one
  place.
- **Pitches and proposals** (step 2): Move each pitch from brief to proposal to signed, with its monthly value.
- **Follow-ups for every pitch** (step 2): A follow-up for each proposal, and a reminder email every morning.
- **Where new clients come from** (step 4): See which referrals, awards or social posts bring signed clients.
- **Invoices and payments** (step 5): Monthly invoices and payments kept in step with QuickBooks.
- **Monthly plans and renewals** (step 7, Memberships and packages): Each client's monthly plan, what's included and the
  date it renews.
- **Content calendar and approvals** (step 7, Projects and progress): Posts and ads planned by date, with who approved
  each one and when.
- **Media contacts list** (step 7, Partners and commissions): Journalists and influencers by outlet and topic, with
  every pitch and story they ran.
- **Handover sheet for new work** (step 7, Projects and progress): Scope, audience, brand files, deadlines and budget in
  one place once a deal is signed.

Conroy extras:

- **Conroy the salesperson** (in Meet Conroy): Conroy drafts the pitch email, the proposal summary and the follow-up
  when a brand goes quiet.
- **Keep customers coming back** (step 4): See clients whose monthly payment hasn't come in their usual time, so you
  call before you lose them.
- **One-tap call and WhatsApp** (step 2): WhatsApp a client the week's posts for approval in one tap, and log who
  approved and when.
- **Departments and org chart** (step 3): Designers see only their own clients' work, while the owner can "View as"
  anyone to check what's due.
- **Your own brand** (built in step 1): Your agency's logo and colour on every screen and printed quote, which matters
  when you sell good design.

#### Recruitment and staffing agencies

For recruiters, temp and staffing agencies, and agencies placing workers locally and overseas.

*Examples:* Recruitment agency, Temporary staffing, Overseas job placement, Domestic helper placement, Executive search,
Nurse placement overseas, Security guard staffing, Hotel and farm work crews.

- **Words:** employers (for customers) and vacancies (for deals).
- **Sales stages:** Vacancy received → Fee agreed → Candidates sent → Interviews → Offer made; won: **Placed**; lost:
  **Lost or cancelled**.
- **Extra details on each employer:** Job title · Workers needed · Pay offered · Our fee · Placement type · Start date ·
  Contract end date · Replacement period ends · Overseas papers checked.
- **Suggested follow-ups:** Follow up with the employer two days after sending candidates; Remind the candidate the day
  before their interview; Call the employer two weeks before a temp contract ends.
- **Sample business:** Island Talent Recruitment.
- **Good to know:** Recruiting workers needs a licence in many countries (in Jamaica, from the Ministry of Labour), and
  job seekers' personal details must be kept private.

Features:

- **Employer records** (step 2): Every employer with their vacancies, contacts, fees and every call and message.
- **Vacancy stages** (step 2): Move each vacancy from received to candidates sent to interviews to placed.
- **Follow-ups with employers** (step 2): A follow-up after every shortlist and interview, and a reminder email each
  morning.
- **Results by recruiter** (step 4): How many vacancies each recruiter fills and the fees earned, month by month.
- **Fees and invoices** (step 5): Placement fees and temp invoices kept in step with QuickBooks.
- **Candidate list** (step 7, Staff, volunteers and shifts): Each job seeker's skills, CV, references, ID and the jobs
  they've been sent for.
- **Match candidates to vacancies** (step 7, Staff, volunteers and shifts): See who fits a new vacancy by skills, area,
  pay and when they can start.
- **Interview schedule** (step 7, Appointments and bookings): Book interviews, tell the candidate by WhatsApp and note
  what the employer said.
- **Temp contracts and end dates** (step 7, Policies, contracts and renewals): Each worker on assignment with pay,
  charge rate and end date, flagged 2 weeks ahead.
- **Timesheets** (step 7, Staff, volunteers and shifts): Hours worked each week by each temp worker, approved by the
  employer, ready to bill.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): WhatsApp a candidate the interview time in one tap and log whether they
  confirmed.
- **Photo to data** (step 6): Snap an employer's business card and Conroy adds them as a lead; CVs and IDs are not read
  in this build.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the message presenting your shortlist and the follow-up
  that gets interviews booked.
- **Keep customers coming back** (step 4): See which employers have stopped sending vacancies, and call them before they
  use another agency.
- **Departments and org chart** (step 3): Each recruiter sees only their own employers and candidates; the owner can
  "View as" anyone.

#### Call centres and outsourcing (BPO)

For call centres, outsourcing firms, virtual assistant teams and answering services for companies.

*Examples:* Customer service call centre, Outbound sales calling, Virtual assistant services, Answering service,
Back-office data work, Chat and email support, Collections calling.

- **Words:** clients (for customers) and contracts (for deals).
- **Sales stages:** New enquiry → Needs discussed → Proposal sent → Trial run; won: **Contract signed**; lost: **Lost**.
- **Extra details on each client:** Service needed · Agents needed · Hours of cover · Client's country and time zone ·
  Price per hour or per seat · Service levels agreed · Trial start date · Contract end date · Found through.
- **Suggested follow-ups:** Follow up three days after sending a proposal; Book a results meeting a week before each
  trial run ends; Start renewal talks 90 days before a contract ends.
- **Sample business:** Coral Coast Contact Centre.
- **Good to know:** Your clients' customer data and any card details need strict care, and sales calls must follow
  do-not-call rules in the client's country.

Features:

- **Client and enquiry records** (step 2): Every client company with contacts, time zone, services and every call and
  email.
- **Contract stages** (step 2): Move each deal from first call to proposal to trial run to signed.
- **Follow-ups** (step 2): A follow-up for every proposal and trial, and a reminder email each morning.
- **Where new clients come from** (step 4): See which brokers, referrals and trade shows bring signed contracts.
- **Invoices and payments** (step 5): Monthly invoices and payments for each client kept in step with QuickBooks.
- **Proposal and pricing sheet** (step 7, Quotes, prices and measurements): Agents, hours, price per hour and service
  levels for each proposal.
- **Trial run tracker** (step 7, Projects and progress): Start and end dates, goals and results of each trial run, with
  a decision date.
- **Contract renewals** (step 7, Policies, contracts and renewals): Each contract's end date and service levels, with
  renewal talks flagged 90 days ahead.
- **Hiring needs from new contracts** (step 7, Staff, volunteers and shifts): See how many agents each signed or trial
  contract needs, and by when.

Conroy extras:

- **Bank-style safety** (step 3): Two-step sign-in, a log nobody can edit and alerts on unusual record opening, which
  overseas clients ask about.
- **Departments and org chart** (step 3): Departments and an org chart so sales, operations and HR each see their part;
  the owner can "View as" anyone.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the proposal summary and the follow-up after a trial run
  that wins the full contract.
- **Made for your country** (step 1 and Meet Conroy): Your own time zone and currency, with guidance on registering and
  on tax where your centre works.
- **Ask in plain words** (step 6): Ask "How many deals are at the proposal stage?" or "Which leads came from referrals
  this year?".

#### Telecom, cable and internet providers

For small internet and cable providers, business phone sellers, and Wi-Fi and fibre installers.

*Examples:* Community internet provider, Cable TV operator, Wireless internet for rural areas, Business phone systems,
Wi-Fi installer, Satellite internet reseller.

- **Words:** subscribers (for customers) and connections (for deals).
- **Sales stages:** New enquiry → Coverage checked → Plan chosen → Installation booked; won: **Connected**; lost: **Lost
  or no coverage**.
- **Extra details on each subscriber:** Plan · Monthly fee · Install address and landmark · Equipment serial number ·
  Contract end date · Bill due day · Coverage in their area · Faults this year.
- **Suggested follow-ups:** Remind subscribers three days before their monthly bill is due; Call the subscriber a day
  after an install or repair to check the service; Offer an upgrade 30 days before a contract ends.
- **Sample business:** Hilltop Cable and Internet.
- **Good to know:** Selling internet or phone service needs a telecoms licence (in Jamaica, granted on the OUR's
  advice), and cable TV needs a Broadcasting Commission licence.

Features:

- **Subscriber records** (step 2): Every subscriber with plan, address, landmark, equipment and every call and message.
- **Sign-up stages** (step 2): Move each enquiry from coverage check to plan chosen to connected.
- **Follow-ups** (step 2): Follow-ups for enquiries waiting on coverage or installation, and a morning reminder email.
- **Subscribers who may leave** (step 4): Subscribers whose monthly payment hasn't come in their usual time, before they
  leave.
- **Monthly bills** (step 5): Monthly invoices and payments kept in step with QuickBooks.
- **Coverage by area** (step 7, Listings and units): Note which districts you reach, and list enquiries waiting for
  coverage to arrive.
- **Installation schedule** (step 7, Jobs and site visits): Book installs by area and technician, and tell the
  subscriber the day and time.
- **Fault reports** (step 7, Requests and repairs): Log each fault, who is on it and when it was fixed, against the
  subscriber.
- **Outage messages** (step 7, Group messages and special dates): Tell everyone in an area about an outage or repair by
  WhatsApp or email.
- **Upgrades and contract ends** (step 7, Policies, contracts and renewals): See whose contract ends soon or who needs
  more speed, to offer an upgrade.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): WhatsApp a subscriber their install time or that their bill is due, in one
  tap, and log the reply.
- **Follow-ups that repeat** (step 2): Monthly bill reminders repeat on their own, and each staff member gets a morning
  email of who to call.
- **Keep customers coming back** (step 4): See subscribers whose monthly payment hasn't come in their usual time, and
  call them before they switch.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the upgrade offer and the message that wins back
  subscribers who left.
- **Digital first** (in Meet Conroy): Technicians log calls and notes on each subscriber from their phones, so you don't
  need extra devices.

#### Power, water and fuel providers

For small power producers, water and sewage providers, gas and fuel distributors and co-ops.

*Examples:* Small water company, Sewage treatment operator, Independent power producer, Electricity co-operative,
Cooking gas distributor, Fuel distributor to businesses, Housing scheme water provider, Public utility.

- **Words:** customers (for customers) and connections (for deals).
- **Sales stages:** Application in → Site checked → Approved → Connection booked; won: **Connected**; lost: **Not
  connected**.
- **Extra details on each customer:** Account number · Meter or connection number · Service address · Customer type ·
  Connection date · Monthly usage · Deposit paid · Area or zone.
- **Suggested follow-ups:** Confirm a connection visit the day before; Call a new customer a week after connection;
  Remind customers three days before a bill is due.
- **Sample business:** Valley Springs Water Company.
- **Good to know:** Utilities are licensed by the utilities regulator (the OUR in Jamaica), and customers' account
  details must be kept private.

Features:

- **Account holders** (step 2): Each customer with account and meter number, address and every call and message.
- **Connection stages** (step 2): Each new connection from application to site check, approval and connected.
- **Follow-ups on applications** (step 2): A follow-up for each application and missing paper, in your morning email.
- **Monthly bills** (step 5): Monthly invoices, payments and balances kept in step with QuickBooks Online.
- **Faults and service requests** (step 7, Requests and repairs): Log each fault or request with a number, who has it
  and when it was fixed.
- **Outage messages by area** (step 7, Group messages and special dates): Tell every customer in an area about an outage
  or repair at once.
- **Meter readings and visits** (step 7, Jobs and site visits): Technicians' visits and meter readings, with notes from
  site.
- **Billing from meter readings** (later): Bills worked out from meter readings belong in your billing system.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): WhatsApp a customer their connection date in one tap, and log that someone
  will be home.
- **Follow-ups that repeat** (step 2): Monthly payment follow-ups repeat on their own, with each officer's morning list
  of who to call.
- **QuickBooks Online** (step 5): Connection fees, monthly bills and balances kept in step with QuickBooks Online.
- **Bank-style safety** (step 3): Two-step sign-in and a log nobody can edit protect customers' accounts and addresses.
- **Departments and org chart** (step 3): Customer service, field and billing staff each see their own department's
  customers; the owner can "View as" anyone.

#### Franchise brands

For brands that sell franchises across islands and countries, and their franchise sales teams.

*Examples:* Food franchise brand, Retail franchise brand, Service franchise brand, Master franchise holder, Franchise
consultant, Education franchise.

- **Words:** franchise candidates (for customers) and franchise deals (for deals).
- **Sales stages:** Enquiry → Intro call → Papers sent → Site approved; won: **Agreement signed**; lost: **Did not go
  ahead**.
- **Extra details on each franchise candidate:** Country or island wanted · Money available · Business experience · Site
  found · Agreement signed on · Opening date · Royalty (%).
- **Suggested follow-ups:** Follow up two days after the intro call; Check on papers a week after sending them; Call
  each new franchisee a month after opening.
- **Sample business:** Island Patty Franchise Company.
- **Good to know:** Some countries have franchise disclosure laws, so check what papers you must give candidates before
  they sign.

Features:

- **Franchise candidate records** (step 2): Each candidate with where they want to open, money available and every call.
- **Franchise sales stages** (step 2): Each candidate from enquiry to intro call, site approved and signed.
- **Candidate follow-ups** (step 2): A follow-up after every call and paper sent, in your morning email.
- **Where candidates come from** (step 4): Which fairs, adverts and referrals bring candidates who sign.
- **Fees and royalties** (step 5): Franchise fees and monthly royalty invoices kept in step with QuickBooks Online.
- **Franchisee checklist** (step 7, Paperwork checklists): Disclosure papers, agreement, site, training and opening
  tasks, ticked off.
- **Opening plan** (step 7, Projects and progress): Each new location's steps from signing to opening day.
- **Franchisee support requests** (step 7, Requests and repairs): Questions and issues from each location, with who has
  them.

Conroy extras:

- **Conroy the salesperson** (in Meet Conroy): Conroy writes the reply to a franchise enquiry and the follow-up after
  the intro call.
- **Departments and org chart** (step 3): Each franchise sales officer sees only their own candidates; the owner can
  "View as" anyone.
- **QuickBooks Online** (step 5): Franchise fees, royalty invoices and balances kept in step with QuickBooks Online.
- **One-tap call and WhatsApp** (step 2): WhatsApp a candidate the intro call time in one tap, and log what they want to
  know.

### Learning

Schools, tutors, daycares, colleges, training centres, driving, music and dance schools.

Industries: [Tutoring and extra lessons](#tutoring-and-extra-lessons) · [Schools and prep
schools](#schools-and-prep-schools) · [Childcare, daycare and early learning](#childcare-daycare-and-early-learning) ·
[Training centres and online courses](#training-centres-and-online-courses) · [Driving schools](#driving-schools) ·
[Music, dance and arts schools](#music-dance-and-arts-schools) · [Colleges and universities](#colleges-and-universities)

#### Tutoring and extra lessons

For tutors and extra-lesson centres helping students with PEP, CSEC, CAPE and other exams.

*Examples:* Home tutor, Extra-lesson centre, PEP classes, CSEC and CAPE classes, Online tutor, Reading and maths help,
SAT and college entry prep, Homework centre.

- **Words:** students (for customers) and lesson packages (for deals).
- **Sales stages:** New enquiry → Trial lesson booked → Trial lesson done → Package chosen; won: **Paid and started**;
  lost: **Did not sign up**.
- **Extra details on each student:** Parent or guardian · Parent's WhatsApp · School and grade · Subjects · Exam and
  exam year · Group or one-to-one · Lessons left in package · Last test score.
- **Suggested follow-ups:** Call the parent the day after a trial lesson to ask how it went; Remind the parent to renew
  when two lessons are left in the package; Message exam students two months before their exam about extra sessions.
- **Sample business:** Bright Minds Extra Lessons, Portmore.
- **Good to know:** Most students are children, so get a parent's consent before messaging them and keep their details
  private under data protection law.

Features:

- **Student and parent records** (step 2): Each student with their parent, school, subjects and every call and message.
- **Trial lesson to sign-up** (step 2): Each enquiry from trial lesson to paid package, in clear sales stages.
- **Package renewal follow-ups** (step 2): A follow-up dated for when a package is nearly used, so the parent can renew
  in time.
- **Tutor access** (step 3): Each tutor sees only their own students.
- **Students who stopped coming** (step 4): Families whose lesson fees haven't come in their usual time, so you can call
  the parent.
- **Lesson timetable and register** (step 7, Classes and enrolment): Who comes to which lesson and when, with a register
  for each class.
- **Lessons used and left** (step 7, Memberships and packages): Count the lessons used in each package and flag those
  about to run out.
- **Progress notes for parents** (step 7, Classes and enrolment): Topics covered, test scores and a short monthly note
  to send the parent.
- **Exam groups** (step 7, Classes and enrolment): Students grouped by exam and year, to message each group about mock
  exams.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): Message a parent about a missed lesson by WhatsApp in one tap, and log what
  they said.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the exam-season offer and the message that turns a trial
  lesson into a package.
- **Ask in plain words** (step 6): Ask "Which families are due to pay for next month?" and get the list in plain words.
- **Keep customers coming back** (step 4): See which students are active, at risk or lapsed before the exam rush starts.
- **Sell online through Whop** (in Meet Conroy): Sell lesson packages and past-paper booklets online through Whop, paid
  before the first class.

#### Schools and prep schools

For private, prep, primary and high schools that chase enquiries, enrolment and school fees.

*Examples:* Prep school, Private primary school, Private high school, Church school, International school, Special needs
school, Boarding school, Homeschool group.

- **Words:** families (for customers) and enrolments (for deals).
- **Sales stages:** New enquiry → Tour or open day → Application in → Entrance test → Place offered; won: **Enrolled**;
  lost: **Did not enrol**.
- **Extra details on each family:** Student's name · Date of birth · Grade applying for · Start term · Current school ·
  Brother or sister at school · Fee plan · Parent's WhatsApp · How they heard of us.
- **Suggested follow-ups:** Call a family two days after their tour to ask if they want to apply; Ask each family to
  confirm next term's place six weeks before the term ends; Remind parents of the school fee balance a week before it is
  due.
- **Sample business:** Ridgeview Preparatory School, Mandeville.
- **Good to know:** Children's details are personal data under laws such as Jamaica's Data Protection Act, so collect
  only what you need and get parents' consent for messages.

Features:

- **Enquiry and enrolment tracker** (step 2): Every family from first call to enrolled, by grade and term, with every
  call and WhatsApp.
- **Re-enrolment follow-ups** (step 2): A follow-up dated before each term for every family, to confirm their child is
  coming back.
- **Who sees what** (step 3): Teachers see only the families given to their class team; fees only for people you allow.
- **Families who left** (step 4): Families who did not return this term, so you can ask why and invite them back.
- **School fee balances** (step 5): Which families owe school fees, kept in step with your invoices in QuickBooks
  Online.
- **Open days, tests and interviews** (step 7, Classes and enrolment): Book tours, open days, entrance tests and
  interviews, with reminders, scores and notes.
- **Class places and waitlists** (step 7, Classes and enrolment): Places left in each grade, and a waitlist that moves
  up when a place opens.
- **Fee payment plans** (step 7, Deposits and payment plans): School fees paid in parts, with what's owed and when, and
  a reminder before each date.
- **Messages to a class or grade** (step 7, Group messages and special dates): Send news, trips and fee reminders to
  every parent in a class or grade at once.
- **Grades and report cards** (later): Marks and report cards stay in your school records system.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): Send a parent the open day details by WhatsApp in one tap, then log whether
  they're coming.
- **Follow-ups that repeat** (step 2): Monthly fee follow-ups repeat on their own, listed in the bursar's morning email.
- **Photo to data** (step 6): Snap a parent's enquiry card from an open day and Conroy adds them as a lead for you to
  confirm.
- **Your own brand** (built in step 1): Your crest, school colours and name on every screen, your printed fee statements
  and your sign-in page.
- **QuickBooks Online** (step 5): School fee invoices, payments and each family's balance kept in step with QuickBooks
  Online.

#### Childcare, daycare and early learning

For daycares, nurseries, basic schools, after-school care and summer camps.

*Examples:* Daycare centre, Nursery, Basic school, Early childhood centre, Preschool, After-school care, Summer camp,
Home childminder.

- **Words:** families (for customers) and enrolments (for deals).
- **Sales stages:** New enquiry → Tour booked → Toured → On waitlist → Place offered; won: **Enrolled**; lost: **Did not
  enrol**.
- **Extra details on each family:** Child's name · Child's date of birth · Start date wanted · Days and hours · Fee plan
  · Second parent's phone · Emergency contact · Approved pick-up people · Brother or sister enrolled.
- **Suggested follow-ups:** Call a family the day after their tour; Tell waitlisted families as soon as a place opens in
  their child's age room; Remind parents a week before summer camp sign-ups close.
- **Sample business:** Little Sprouts Early Learning Centre, Spanish Town.
- **Good to know:** Children's details need extra care: early childhood centres are registered with a regulator (in
  Jamaica, the Early Childhood Commission), and health notes are sensitive data.

Features:

- **Family enquiries** (step 2): Every enquiry from first call to enrolled, with the child's age and start date.
- **Parent call and WhatsApp log** (step 2): Every call and message with each parent, in one place.
- **Fee reminders** (step 2): A repeating follow-up for weekly or monthly fees, in your morning email.
- **Staff access** (step 3): Teachers see only the families given to their room team; fees only for people you allow.
- **Tour bookings** (step 7, Classes and enrolment): Book tours, send reminders and follow up after each visit.
- **Waitlist by age room** (step 7, Classes and enrolment): Children waiting for a place in each age room, in the order
  they asked.
- **Daily sign-in and pick-up** (step 7, Classes and enrolment): Sign children in and out, and check each pick-up
  against the approved list.
- **Summer camp sign-ups** (step 7, Classes and enrolment): Camp weeks, places left and sign-ups, with forms and fees
  for each child.
- **Allergies and medical notes** (later): Allergies, medicines and health notes need a records system made for child
  care.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): Message a parent about a tour or a late pick-up by WhatsApp in one tap, and
  log it.
- **Follow-ups that repeat** (step 2): Weekly fee reminders and tour follow-ups repeat on their own, in your morning
  email.
- **Your own brand** (built in step 1): Your centre's logo and colours on printed fee statements, so families know it's
  you.
- **Photo to data** (step 6): Snap a parent's filled-in enquiry form and Conroy adds them as a lead for you to confirm.
- **Bank-style safety** (step 3): Children's records get two-step sign-in and a log nobody can edit of who opened them.

#### Training centres and online courses

For skills institutes, computer and trade schools, language schools and online course creators.

*Examples:* Skills training institute, Computer and IT courses, Cosmetology school, Culinary school, Language school,
Online course creator, Professional certificate courses, Company staff training.

- **Words:** students (for customers) and enrolments (for deals).
- **Sales stages:** New enquiry → Info session or call → Application in → Deposit paid; won: **Enrolled**; lost: **Did
  not enrol**.
- **Extra details on each student:** Course wanted · Intake date · How they will pay · Employer · Highest education ·
  Course balance · Certificate issued · Where they heard of us.
- **Suggested follow-ups:** Call a new enquiry within a day to invite them to the next info session; Remind a student
  three days before each instalment is due; Invite graduates to the next-level course a month after they finish.
- **Sample business:** Kingston Skills Academy.
- **Good to know:** Courses that lead to a certificate may need accreditation (in Jamaica, from the University Council
  of Jamaica or HEART/NSTA Trust).

Features:

- **Enquiries by course and intake** (step 2): Every enquiry with its course and start date, moving through sales
  stages.
- **Call and WhatsApp follow-ups** (step 2): Follow up each enquiry until they enrol, with a reminder email every
  morning.
- **Course list with prices** (step 2): Each course with price, length and intake dates, as products you can sell.
- **Past students to invite back** (step 4): Past students who haven't signed up for another course in their usual time.
- **Intakes and class lists** (step 7, Classes and enrolment): Each intake's class list, seats left and a waitlist.
- **Attendance and results** (step 7, Classes and enrolment): Mark attendance, and track who passed and who needs to
  resit.
- **Certificates** (step 7, Classes and enrolment): Record each certificate issued and print it with your logo.
- **Payment plans** (step 7, Deposits and payment plans): Course fees split into instalments, with a reminder before
  each one is due.
- **Company group training** (step 7, Classes and enrolment): Quotes, class lists and attendance for employers sending
  staff.

Conroy extras:

- **Conroy the salesperson** (in Meet Conroy): Conroy writes the course offer, the reply to "how much?" and the
  follow-up that gets the deposit.
- **Sell online through Whop** (in Meet Conroy): Sell online courses, seats and workbooks through Whop, with checkout
  shown as powered by Whop.
- **One-tap call and WhatsApp** (step 2): Call or WhatsApp an enquiry in one tap, then log whether they're coming to the
  info session.
- **Photo to data** (step 6): Snap a paper registration form and Conroy fills in the student for you to confirm.
- **QuickBooks Online** (step 5): Course fees, deposits and balances kept in step with QuickBooks Online.

#### Driving schools

For driving schools and instructors teaching cars, trucks, buses and motorcycles.

*Examples:* Driving school, Independent instructor, Truck and bus driver training, Motorcycle training, Defensive
driving course, Road code classes, Company driver training, Refresher lessons.

- **Words:** learners (for customers) and lesson packages (for deals).
- **Sales stages:** New enquiry → Learner's permit ready → Package paid → Lessons under way → Test booked; won:
  **Passed**; lost: **Did not continue**.
- **Extra details on each learner:** Licence class wanted · Manual or automatic · Learner's permit expiry · Written test
  passed · Lessons in package · Lessons done · Instructor · Pick-up spot · Test date.
- **Suggested follow-ups:** Confirm each lesson and pick-up spot the evening before; Warn the learner a month before
  their permit runs out; Ask a learner who passed to recommend a friend.
- **Sample business:** Safe Ride Driving School, Half Way Tree.
- **Good to know:** Instructors and schools may need a licence from the road traffic authority, and permit details are
  personal data, so keep them private.

Features:

- **Learner records** (step 2): Each learner with their permit date, instructor and every call and message.
- **Learner stages** (step 2): From enquiry to package paid, test booked and passed.
- **Lesson follow-ups** (step 2): Follow-ups for missed lessons and unpaid packages, in the morning email.
- **Pass rate by instructor** (step 4): How many learners each instructor gets through the test.
- **Lesson calendar by instructor** (step 7, Appointments and bookings): Book lessons by instructor and car, with
  pick-up spots and reminders.
- **Lessons used and left** (step 7, Memberships and packages): Count the lessons in each package and flag learners
  almost out.
- **Test dates and results** (step 7, Classes and enrolment): Track test bookings, results and who needs a retest.
- **Permit expiry warnings** (step 7, Policies, contracts and renewals): Warn you when a learner's permit is close to
  running out.
- **Cars and their papers** (step 7, Rentals and vehicles): Which car each instructor uses, plus service, fitness and
  insurance dates.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): Confirm tomorrow's lesson and pick-up spot by WhatsApp in one tap, and log the
  reply.
- **Photo to data** (step 6): Snap a learner's sign-up form and Conroy adds them as a customer; permit photos are not
  read in this build.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the package offer and the message that brings a learner
  back for their test.
- **Follow-ups that repeat** (step 2): A follow-up for each missed lesson and each permit expiry date, in your morning
  email.
- **Departments and org chart** (step 3): Each instructor sees only the learners given to them; the owner can 'View as'
  any of them.

#### Music, dance and arts schools

For music teachers, dance studios, art classes and drama schools with students and recitals.

*Examples:* Music school, Piano or guitar teacher, Dance studio, Drama school, Art classes, Drumming and steel pan
classes, Voice and choir lessons, Modelling and pageant classes.

- **Words:** students (for customers) and enrolments (for deals).
- **Sales stages:** New enquiry → Trial class booked → Trial class done → Term fee paid; won: **Enrolled**; lost: **Did
  not enrol**.
- **Extra details on each student:** Instrument or style · Level · Parent or guardian · Class day and time · Grade exam
  entered · Costume or uniform size · Term fees paid · Date of birth.
- **Suggested follow-ups:** Call the parent the day after a trial class; Remind families to re-enrol three weeks before
  the new term; Remind parents of costume and recital payments two weeks before the show.
- **Sample business:** Rhythm and Grace Academy of Music and Dance.
- **Good to know:** Most students are children, so get a parent's consent before messaging them and keep their details
  private.

Features:

- **Student and parent records** (step 2): Each student with their parent, class, level and every call and message.
- **Trial class to enrolled** (step 2): Each enquiry from trial class to enrolled, by class and term.
- **Term re-enrolment follow-ups** (step 2): A follow-up dated before each new term to confirm every student is coming
  back.
- **Students who stopped** (step 4): Students who did not come back this term, so you can call the parent.
- **Class timetable and rosters** (step 7, Classes and enrolment): Classes by day, teacher and room, with who's in each
  and places left.
- **Attendance and make-up classes** (step 7, Classes and enrolment): Mark attendance and book make-up classes for
  missed lessons.
- **Recitals and shows** (step 7, Events and tickets): Who's in each piece, costume sizes, rehearsal dates and ticket
  sales.
- **Grade exams** (step 7, Classes and enrolment): Who's entered for which grade exam, exam dates and results.

Conroy extras:

- **Sell online through Whop** (in Meet Conroy): Sell term places, recital tickets and recorded lessons through Whop,
  with checkout powered by Whop.
- **One-tap call and WhatsApp** (step 2): Remind a parent about rehearsal or costume money by WhatsApp in one tap, and
  log it.
- **Keep customers coming back** (step 4): See which students' fees haven't come in their usual time, before the new
  term.
- **Follow-ups that repeat** (step 2): Monthly fee reminders repeat on their own, with a morning list of who to call.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the new-term offer and the message that turns a trial class
  into an enrolment.

#### Colleges and universities

For colleges, universities and community colleges recruiting students and keeping alumni close.

*Examples:* Community college, Private university, Teachers' college, Nursing school, Business college, Overseas
university campus, Evening and part-time studies, Graduate school.

- **Words:** students (for customers) and applications (for deals).
- **Sales stages:** New enquiry → Application started → Application in → Documents complete → Offer made; won:
  **Registered**; lost: **Did not register**.
- **Extra details on each student:** Programme wanted · Start semester · Exam results · Documents received · How they
  will pay · Local or overseas · Adviser · Graduation year.
- **Suggested follow-ups:** Email an applicant a week after they start an application to help them finish; Chase missing
  transcripts and documents every five days until complete; Remind offered students to register and pay the deposit
  before the deadline.
- **Sample business:** Caribbean Coast Community College.
- **Good to know:** Student records are personal data under laws such as Jamaica's Data Protection Act, so keep grades
  in your records system and limit who opens files.

Features:

- **Applicant records** (step 2): Each applicant's programme, results and every call, email and WhatsApp.
- **Admission stages** (step 2): How many applicants sit at each stage, each with the programme and semester they want.
- **Adviser follow-ups** (step 2): Each recruiter gets their own follow-ups and a morning reminder email.
- **Department access** (step 3): Admissions, finance and each faculty see only their part.
- **Where registered students came from** (step 4): Which schools, fairs and adverts bring students who register.
- **Document checklist** (step 7, Paperwork checklists): Track transcripts, ID and references for each applicant, and
  chase what's missing.
- **Open days and campus tours** (step 7, Classes and enrolment): Book visits and info sessions, send reminders and list
  who came.
- **Scholarships and student loans** (step 7, Cases and files): Track each scholarship application and loan approval per
  student.
- **Alumni and giving** (step 7, Donations and giving): Keep in touch with graduates, track reunion invites and gifts to
  the college.
- **Grades and transcripts** (later): Grades and transcripts stay in your student records system.

Conroy extras:

- **Departments and org chart** (step 3): Admissions, finance and faculties each see their own department's students;
  the account owner can 'View as' anyone.
- **Bank-style safety** (step 3): Applicant files get two-step sign-in, a log nobody can edit, and an alert if someone
  opens too many.
- **Ask in plain words** (step 6): Ask "How many enquiries came in this month, and from where?" and get the answer in
  plain words.
- **Photo to data** (step 6): Snap an applicant's enquiry card from a careers fair and Conroy adds them as a lead for
  you to confirm.
- **Follow-ups that repeat** (step 2): Each adviser's follow-ups repeat until the documents are in, listed in their
  morning email.

### Community, faith and public

Churches, charities, clubs, unions, funeral homes, public services and campaigns.

Industries: [Churches and faith groups](#churches-and-faith-groups) · [Non-profits and
charities](#non-profits-and-charities) · [Clubs, associations and sports teams](#clubs-associations-and-sports-teams) ·
[Professional bodies, unions and chambers](#professional-bodies-unions-and-chambers) · [Funeral homes](#funeral-homes) ·
[Government and public services](#government-and-public-services) · [Political campaigns and
parties](#political-campaigns-and-parties)

#### Churches and faith groups

For churches, ministries and faith groups caring for members, visitors and givers.

*Examples:* Church, Ministry, Mission, Youth fellowship, Mosque, Synagogue, Temple, Bible school.

- **Words:** members (for customers) and newcomers (for deals).
- **Sales stages:** First-time visitor → Welcome call made → Visited again → Joined a group; won: **Became a member**;
  lost: **Did not return**.
- **Extra details on each member:** Household · Date of birth · First visit date · Ministry or group · Baptised · Gives
  by · Needs a pastoral visit · Wedding anniversary · Member since.
- **Suggested follow-ups:** Call each first-time visitor within three days of their visit; Check on a member who has
  missed three Sundays in a row; Send birthday and anniversary greetings on the day.
- **Sample business:** New Covenant Fellowship Church, May Pen.
- **Good to know:** Religious belief is sensitive personal data under laws such as Jamaica's Data Protection Act, so
  keep member and giving records private.

Features:

- **Member and visitor records** (step 2): Every member and visitor with their family, groups and every call and visit.
- **Newcomer welcome steps** (step 2): Move each first-time visitor from welcome call to member, so nobody slips away.
- **Pastoral visit follow-ups** (step 2): Follow-ups for the sick, bereaved and shut-in, in each leader's morning email.
- **Leader access** (step 3): Each group leader sees only the members given to them; the pastor sees everyone.
- **Members who stopped coming** (step 7, Classes and enrolment): Members whose attendance dropped for a month, so a
  leader can call and check on them.
- **Families and households** (step 7, Your trade's own records): Link husband, wife and children in one household
  record.
- **Groups and ministries** (step 7, Your trade's own records): Lists for choir, ushers, youth and cell groups, with a
  leader for each.
- **Tithes and offerings record** (step 7, Donations and giving): Each member's giving by date and fund, with a yearly
  statement.
- **Attendance and children's check-in** (step 7, Classes and enrolment): Service and event attendance, and safe
  check-in for the children's ministry.
- **Birthdays and anniversaries** (step 7, Group messages and special dates): A weekly list of members' birthdays and
  anniversaries to greet.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): Call or WhatsApp a first-time visitor in one tap on Monday, then log how
  they're doing.
- **Keep customers coming back** (step 4): See givers whose usual gift hasn't come in, so a leader can reach out.
- **Departments and org chart** (step 3): Each ministry leader sees only the members given to their group; the account
  owner can 'View as' any leader.
- **Follow-ups that repeat** (step 2): Pastoral visits and welcome calls repeat on their own, in each leader's morning
  email.
- **Photo to data** (step 6): Snap one visitor card and Conroy adds that newcomer for you to confirm, one card at a
  time.

#### Non-profits and charities

For charities, foundations, NGOs and community groups raising money and running programmes.

*Examples:* Charity, Foundation, Community development group, Youth programme, Service club project, Animal rescue,
Disaster relief group.

- **Words:** supporters (for customers) and donations (for deals).
- **Sales stages:** Possible giver → Met or called → Asked to give → Pledged; won: **Gift received**; lost: **Did not
  give**.
- **Extra details on each supporter:** Type of supporter · Total given · Last gift date · Gift type · Lives overseas ·
  Company or church · Volunteer skills · Prefers contact by · Needs a receipt.
- **Suggested follow-ups:** Thank every donor within two days of their gift; Ask last year's donors again a month before
  the same appeal; Remind the team a month before each grant report is due.
- **Sample business:** Hope for Tomorrow Foundation, Montego Bay.
- **Good to know:** Charities may need to register (in Jamaica, under the Charities Act), and card gifts should go
  through a payment provider, never stored here.

Features:

- **Supporter records** (step 2): Donors, volunteers, sponsors and partners with every call, gift and message.
- **Big asks in stages** (step 2): Each big ask from first meeting to pledge and gift, by campaign.
- **Thank-you follow-ups** (step 2): A follow-up to thank every giver within two days, in your morning email.
- **Donors who lapsed** (step 4): Givers who gave last year but not this year, so you can ask again.
- **Gift history and receipts** (step 7, Donations and giving): Every gift by date, appeal and fund, with a receipt you
  can send.
- **Appeals and campaigns** (step 7, Donations and giving): Group gifts by appeal, like back-to-school or hurricane
  relief, and see totals.
- **Volunteers and shifts** (step 7, Staff, volunteers and shifts): Volunteer sign-ups, hours worked and who can help on
  each date.
- **Grants and reports due** (step 7, Donations and giving): Each grant's deadlines, reports due and the funder's
  contact person.
- **Sponsors and gifts of goods** (step 7, Donations and giving): Company sponsors, what they gave and the thanks you
  promised them.

Conroy extras:

- **Ask in plain words** (step 6): Ask "Who gave last year but not this year?" and get the list in plain words.
- **Keep customers coming back** (step 4): See which donors are active, at risk or lapsed, and who is due for their
  yearly gift.
- **One-tap call and WhatsApp** (step 2): Thank a donor or call a volunteer in one tap, then log how it went.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the appeal, the sponsor proposal and the thank-you letter
  in your voice.
- **Sell online through Whop** (in Meet Conroy): Sell fundraiser tickets and supporter memberships online through Whop,
  checkout powered by Whop.

#### Clubs, associations and sports teams

For sports clubs, academies, social clubs, lodges and community associations with members.

*Examples:* Sports club, Football academy, Swim or track club, Cricket or domino club, Lodge, Citizens' association,
Past students' association, Hobby club.

- **Words:** members (for customers) and memberships (for deals).
- **Sales stages:** New enquiry → Trial or visit → Application in → Dues paid; won: **Active member**; lost: **Did not
  join**.
- **Extra details on each member:** Membership type · Dues paid until · Date joined · Team or squad · Date of birth ·
  Parent or guardian · Role · Shirt size · Emergency contact.
- **Suggested follow-ups:** Remind members a month before their membership runs out; Call a member who hasn't come to
  training or a meeting in a month; Remind parents a week before junior registration closes.
- **Sample business:** Red Hills Football and Netball Club.
- **Good to know:** Junior members are children, so get a parent's consent before messaging them and keep their details
  private.

Features:

- **Member records** (step 2): Every member with their membership type, team and every call and message.
- **Joining stages** (step 2): New enquiries from trial or visit to paid member, in clear sales stages.
- **Dues follow-ups** (step 2): A monthly follow-up that repeats for dues, plus a dated one for yearly members, in the
  treasurer's email.
- **Members who did not renew** (step 4): Lapsed members, so the committee can invite them back.
- **Dues and renewal dates** (step 7, Memberships and packages): Who has paid, who is late and when each membership runs
  out.
- **Teams, squads and rosters** (step 7, Your trade's own records): Players by team and age group, with coaches and
  contact lists.
- **Fixtures, events and sign-ups** (step 7, Events and tickets): Matches, socials and the AGM, with sign-ups and who
  turned up.
- **Committee and volunteer roles** (step 7, Staff, volunteers and shifts): Who's on the committee and who helps at each
  event.
- **Sponsors** (step 7, Donations and giving): Local sponsors, what they gave and what you promised them in return.

Conroy extras:

- **Follow-ups that repeat** (step 2): Monthly dues reminders repeat on their own, listed in the treasurer's morning
  email.
- **One-tap call and WhatsApp** (step 2): Remind a player's parent about training by WhatsApp in one tap, and log the
  reply.
- **Keep customers coming back** (step 4): See members whose dues haven't come in their usual time, before the season
  starts.
- **Sell online through Whop** (in Meet Conroy): Sell memberships, camp places and event tickets online through Whop,
  checkout powered by Whop.
- **Your own brand** (built in step 1): Your club crest and colours on every screen and on printed dues statements, so
  members know it's the club.

#### Professional bodies, unions and chambers

For chambers of commerce, trade unions, professional institutes and trade associations.

*Examples:* Chamber of commerce, Trade union, Professional institute, Trade association, Manufacturers' association,
Small business association, Teachers' or nurses' association, Exporters' association.

- **Words:** members (for customers) and memberships (for deals).
- **Sales stages:** Possible member → Contacted → Application in → Approved; won: **Dues paid**; lost: **Did not join**.
- **Extra details on each member:** Member type · Company · Dues level · Renewal date · Training hours this year ·
  Committee or branch · Industry · Workplace rep · Date joined.
- **Suggested follow-ups:** Remind members a month and a week before their dues renewal; Invite members who are short on
  training hours to the next course; Call a new member a month after joining to ask how it's going.
- **Sample business:** South Coast Business Association.
- **Good to know:** Trade union membership is sensitive personal data under laws such as Jamaica's Data Protection Act,
  so limit who can see member lists.

Features:

- **Member and company records** (step 2): Each member and member company with their contacts, calls and messages.
- **Membership drive stages** (step 2): Possible members from first call to approved and paid, in sales stages.
- **Renewal follow-ups** (step 2): A follow-up before each renewal date, in the membership officer's morning email.
- **Branch and officer access** (step 3): Branch officers see only their members; the secretary sees all.
- **Members who lapsed** (step 4): Members who did not renew in their usual time, so you can win them back.
- **Dues by member type** (step 7, Memberships and packages): Dues by level, who's paid, who's late and who lapsed.
- **Events and training sign-ups** (step 7, Events and tickets): Seminars, the AGM and training, with sign-ups,
  attendance and fees.
- **Training hours tracking** (step 7, Classes and enrolment): Hours and courses each member has done toward the yearly
  requirement.
- **Member cases and requests** (step 7, Cases and files): Questions, complaints and workplace cases logged, assigned
  and seen through.
- **Sponsors and advertisers** (step 7, Donations and giving): Event sponsors and directory advertisers, with what each
  one bought.

Conroy extras:

- **Keep customers coming back** (step 4): See member companies whose dues haven't come in their usual time, before
  renewal season.
- **Follow-ups that repeat** (step 2): Monthly dues follow-ups repeat on their own, and each officer gets a morning
  email.
- **Conroy the salesperson** (in Meet Conroy): Conroy writes the membership offer and the message that brings a lapsed
  member back.
- **QuickBooks Online** (step 5): Dues invoices, event fees and payments kept in step with QuickBooks Online.
- **Bank-style safety** (step 3): Member files get two-step sign-in, a log nobody can edit and an alert if someone opens
  too many.

#### Funeral homes

For funeral homes, undertakers, cemeteries and sellers of pre-paid funeral plans.

*Examples:* Funeral home, Undertaker, Cemetery, Crematorium, Pre-paid funeral plans, Headstone maker, Memorial and
tribute services, Bringing loved ones home from abroad.

- **Words:** families (for customers) and arrangements (for deals).
- **Sales stages:** First call → Arrangement meeting → Package chosen → Deposit paid → Service held; won: **Paid in
  full**; lost: **Chose elsewhere**.
- **Extra details on each family:** Name of the deceased · Date of passing · Next of kin · Next of kin's phone · Service
  date · Church or venue · Package · Family overseas · Pre-paid plan number · Balance owed.
- **Suggested follow-ups:** Call the family the day before the service to confirm everything; Check on the family a
  month after the service; Remind pre-paid plan holders a few days before each monthly payment.
- **Sample business:** Peace and Comfort Funeral Home, Savanna-la-Mar.
- **Good to know:** Funeral homes need health and burial permits, and pre-paid plans may fall under financial rules, so
  check yours and keep families' details private.

Features:

- **Family records** (step 2): The family, next of kin and every call and visit, in one place.
- **Arrangements in stages** (step 2): Each arrangement from first call to service held and paid in full.
- **Follow-ups for each family** (step 2): Follow-ups for documents, payments and aftercare, in your morning email.
- **Packages, caskets and extras** (step 2): Caskets, programmes and repasts as products to build each family's package.
- **Family balances** (step 5): Each family's payments and balance, kept in step with QuickBooks Online.
- **Service checklist** (step 7, Events and tickets): Each funeral's tasks: permits, church, grave, programme, hearse
  and flowers.
- **Pre-paid funeral plans** (step 7, Memberships and packages): Plan holders, monthly payments, and who has fallen
  behind.
- **Family abroad and bringing remains home** (step 7, Cases and files): Track remains flown home and relatives paying
  from overseas.
- **Aftercare and anniversaries** (step 7, Group messages and special dates): Check on families after the service and
  remember the anniversary.

Conroy extras:

- **One-tap call and WhatsApp** (step 2): Call or WhatsApp the next of kin in one tap to confirm service details, and
  log it.
- **Photo to data** (step 6): Snap the family contact's filled-in form and Conroy adds them as a customer for you to
  confirm.
- **QuickBooks Online** (step 5): Deposits, package invoices and family balances kept in step with QuickBooks Online.
- **Follow-ups that repeat** (step 2): Aftercare calls and plan payment reminders repeat on their own, in your morning
  email.
- **Made for your country** (step 1 and Meet Conroy): Package prices in your own currency, and guidance on registering
  and tax for a funeral business in your country.

#### Government and public services

For councils, MPs' and councillors' offices, agencies and public bodies serving citizens.

*Examples:* Municipal corporation, Constituency office, Councillor's office, Government agency, Tax and licensing
office, Statutory body, Embassy or consulate, Social services office.

- **Words:** citizens (for customers) and requests (for deals).
- **Sales stages:** Request received → Assigned → In progress → Waiting on citizen; won: **Resolved**; lost: **Could not
  resolve**.
- **Extra details on each citizen:** Request type · Community or district · Reference number · Date received ·
  Department · Promised reply date · Priority · Preferred contact · Photos and letters.
- **Suggested follow-ups:** Update the citizen when a request has been open for seven days; Remind the officer two days
  before the promised reply date; Call the citizen a week after it's resolved to check it stayed fixed.
- **Sample business:** Morant Bay Citizens' Service Desk.
- **Good to know:** Public bodies must follow data protection and access-to-information laws, so log who opens each file
  and limit access by department.

Features:

- **Citizen records** (step 2): Each person with every request, call, letter and visit in one place.
- **Requests in stages** (step 2): Every request from received to resolved, so nothing is lost between desks.
- **Follow-ups with due dates** (step 2): Each officer's follow-ups and promised reply dates, in the morning email.
- **Department access** (step 3): Each department sees only the people given to it; the head sees all.
- **Log nobody can edit** (step 3): A record of who opened and changed each file, ready for audits.
- **Requests by area and type** (step 7, Requests and repairs): Open and closed requests by district and type, for
  meetings and planning.
- **Reference numbers** (step 7, Requests and repairs): Each request gets a number the citizen can quote when they call
  back.
- **Passing requests between departments** (step 7, Requests and repairs): Send a request to roads, water or social
  services and see who has it now.
- **Reply-date warnings** (step 7, Requests and repairs): Flag requests getting close to the date you promised a reply.
- **Public request form** (step 7, Requests and repairs): A web form citizens fill in that becomes a request with a
  number.

Conroy extras:

- **Bank-style safety** (step 3): Citizen files get two-step sign-in, a log nobody can edit for audits, and an alert if
  a clerk opens too many.
- **Departments and org chart** (step 3): Each department sees only the people given to it; the account owner can 'View
  as' any officer.
- **Photo to data** (step 6): Snap a filled-in contact form and Conroy adds the person for you to confirm.
- **Ask in plain words** (step 6): Ask "Which follow-ups on residents' requests are overdue?" and get the answer in
  plain words.
- **One-tap call and WhatsApp** (step 2): Call or WhatsApp a citizen in one tap to update them, then log what you told
  them.

#### Political campaigns and parties

For candidates, campaign teams and party groups organising supporters and volunteers.

*Examples:* Election campaign, Party branch, Party group abroad, Youth arm, Candidate's office, Student union election,
Referendum campaign, Advocacy campaign.

- **Words:** supporters (for customers) and contacts (for deals).
- **Sales stages:** Not contacted → Contacted → Undecided → Leaning our way; won: **Supporter**; lost: **Not
  supporting**.
- **Extra details on each supporter:** Polling division · Community · Issues they care about · Volunteer · Needs a ride
  to vote · OK to contact · Last contacted · Canvasser.
- **Suggested follow-ups:** Call undecided contacts again a week after the first visit; Remind volunteers the day before
  their shift; Thank new supporters within two days of signing up.
- **Sample business:** People First Campaign Office.
- **Good to know:** Political opinions are sensitive personal data, and campaign money must follow election finance
  rules, so get consent and limit who sees lists.

Features:

- **Supporter records** (step 2): Each person with their area, issues and every call, visit and message.
- **Supporter stages** (step 2): From not contacted to undecided, leaning and supporter, by area.
- **Canvasser follow-ups** (step 2): Each canvasser's calls and visits for the day, in their morning email.
- **Canvasser access** (step 3): Each canvasser sees only the supporters given to them; the campaign manager sees all.
- **Area walk lists** (step 7, Deliveries and routes): Lists by polling division and street for door-to-door visits.
- **Volunteers and shifts** (step 7, Staff, volunteers and shifts): Who's helping, where and when, for meetings and
  election day.
- **Election day turnout** (step 7, Events and tickets): Mark who has voted and who still needs a call or a ride.
- **Meetings and rallies** (step 7, Events and tickets): Sign-ups and attendance for meetings, rallies and fundraisers.
- **Campaign contributions** (later): Gifts with the details election finance law requires need checking first.

Conroy extras:

- **Departments and org chart** (step 3): Each canvasser sees only the supporters given to them; the account owner can
  'View as' anyone.
- **Bank-style safety** (step 3): Two-step sign-in, a log nobody can edit, and an alert if someone opens too many
  supporters.
- **One-tap call and WhatsApp** (step 2): Call or WhatsApp a supporter in one tap, then log whether they'll come out.
- **Ask in plain words** (step 6): Ask "Which follow-up calls are due today?" or "Where did most new supporters come
  from?".
- **Photo to data** (step 6): Snap one supporter's sign-up card and Conroy adds them for you to confirm, one card at a
  time.

---

## 6. How the industry choice shapes the CRM

The industry pack arrives with step 2 (PHASES.md, phase 2). It changes words, stages, fields, suggestions and sample
data. It never adds a tool that is not built yet, and it never removes anything.

### 6.1 Where the question is asked

- **CRM sign-up:** a new step after "Tell us about your business" and the email code, and before "Add your logo": "What
  kind of business is it?" It can be skipped with **Something else**. Sign-up becomes five short steps.
- **Settings › Your industry**, for the owner (and anyone allowed to change settings), at any time.
- **Meet Conroy's "I only want the CRM" path:** Meet Conroy's Welcome already guesses one of 16 kinds of business from
  what the person types. Each guess points to an industry in the catalogue (§9), so the browser opens with that industry
  suggested: "We think you're: Hair salons and barbershops. **Yes** · **Choose another**".

### 6.2 What the choice sets

1. **The words for customers and deals.** Menus, buttons, headings, empty screens, emails, the guide and the assistant's
   answers use them. A salon sees clients and bookings; an insurance broker clients and policies; a tutor students and
   lesson packages; a villa guests and bookings. Leads stay "leads", with the spec's statuses New, Contacted, Qualified
   and Lost.
2. **The default sales stages.** All but the last two of the industry's stages become the columns of the sales board.
   The last two name the won and the lost outcome: for a salon, "Done and rebooked" and "Did not book". Underneath they
   are still won and lost, so reports, targets, the win rate and QuickBooks Online work exactly the same. The owner can
   rename, add, reorder and remove stages as before.
3. **Extra details on each customer.** 7 to 10 fields per industry, each with a reason (for a salon, "Colour formula: so
   any stylist can repeat it"). Kinds: text, date, a choice from a list, yes or no, money, number and phone number. The
   owner can turn any of them off in Settings › Your industry.
4. **Suggested follow-ups.** Three per industry (for a salon, "Remind the client when she's due back, based on her usual
   visit gap"). They are offered with one tap, "Add this follow-up", and are never added by themselves. They use step
   2's follow-ups: a due date, and weekly or monthly repeats.
5. **Sample data.** "Try with sample data" builds the industry's sample business (for a salon, Crown and Glory Hair
   Studio Half Way Tree), with customers whose extra details are filled in, deals spread across the industry's stages,
   and its suggested follow-ups. One tap removes it, as before (UI.md §2.5).
6. **Help pages that match.** The guide uses the business's own words. "Choosing your industry" explains the choice and
   how to change it; "Your industry's fields" lists that industry's extra details and why each one helps. Each Industry
   tool gets its own guide page when it is built.

### 6.3 "Something else"

Anyone whose business is not listed, or who would rather not say, chooses **Something else**. The CRM then uses the
plain defaults: customers and deals; the stages New, Talking, Quote sent and Negotiating, then Won or Lost
(OWNER-DECISIONS.md D12); no extra fields; and the general sample data. They can pick an industry later in Settings.

### 6.4 Changing industry later

Changing industry never removes anything:

- The words change at once, for everyone in the business.
- **Stages:** the owner is asked "Use the stages for your new industry?" If yes, a short matching screen puts each open
  deal on a new stage (a best guess is filled in), and an old stage that still holds deals stays until it is empty. If
  no, the stages stay as they are.
- **Extra details:** fields the new industry uses are added. Fields it does not use are hidden, not dropped: their
  values stay, and switching back shows them again. A field with the same name and kind in both (for example the date
  Birthday) is one field and stays in view.
- Sample data, if it is in the CRM, stays as it was until it is removed.
- The change is written to the security log, like other settings changes.

### 6.5 A worked example: a hair salon

1. At sign-up, the owner types "braids" in the search box and picks **Hair salons and barbershops**.
2. The menus now say **Clients** and **Bookings**.
3. The board's columns are New enquiry, Consultation, Booked, Deposit paid. The won area says "Done and rebooked", the
   lost area "Did not book".
4. Each client has Usual stylist or barber, Hair type, Colour formula, Sensitive scalp or allergies, Visits every,
   Birthday, Products they use, Missed bookings.
5. The first follow-up offered: "Remind the client when she's due back, based on her usual visit gap".
6. **Try with sample data** opens Crown and Glory Hair Studio Half Way Tree with its clients and bookings.
7. "Where you fit" shows the booking calendar, deposits, loyalty rewards and chair rent as "Coming in step 7", and
   rebook follow-ups and client cards as ready once step 2 is live.

---

## 7. Industry tools (step 7)

25 tools cover the 598 step 7 features. Each tool serves several industries, so one calendar, one renewals list or one
deposits screen works for many kinds of business, in each one's own words. When step 7 arrives, a business has the tools
its industry uses switched on; any business can turn any tool on or off in Settings › Industry tools, and turning one
off hides it without removing what was recorded.

### 7.1 Build order

The tools that serve the most industries come first (when two serve the same number, the one with more features goes
first). They are built in five batches of five; each batch passes the gate in PHASES.md before the next starts.

| Order | Tool | Industries | Features |
|---|---|---|---|
| 1 (batch 1) | [Group messages and special dates](#group-messages-and-special-dates) | 37 | 39 |
| 2 (batch 1) | [Events and tickets](#events-and-tickets) | 32 | 41 |
| 3 (batch 1) | [Deposits and payment plans](#deposits-and-payment-plans) | 32 | 38 |
| 4 (batch 1) | [Quotes, prices and measurements](#quotes-prices-and-measurements) | 30 | 32 |
| 5 (batch 1) | [Policies, contracts and renewals](#policies-contracts-and-renewals) | 29 | 31 |
| 6 (batch 2) | [Appointments and bookings](#appointments-and-bookings) | 27 | 31 |
| 7 (batch 2) | [Memberships and packages](#memberships-and-packages) | 26 | 30 |
| 8 (batch 2) | [Deliveries and routes](#deliveries-and-routes) | 25 | 29 |
| 9 (batch 2) | [Projects and progress](#projects-and-progress) | 24 | 36 |
| 10 (batch 2) | [Paperwork checklists](#paperwork-checklists) | 24 | 24 |
| 11 (batch 3) | [Partners and commissions](#partners-and-commissions) | 22 | 23 |
| 12 (batch 3) | [Jobs and site visits](#jobs-and-site-visits) | 21 | 27 |
| 13 (batch 3) | [Forms, consent and waivers](#forms-consent-and-waivers) | 19 | 20 |
| 14 (batch 3) | [Stock, batches and special orders](#stock-batches-and-special-orders) | 18 | 20 |
| 15 (batch 3) | [Cases and files](#cases-and-files) | 17 | 24 |
| 16 (batch 4) | [Your trade's own records](#your-trades-own-records) | 15 | 17 |
| 17 (batch 4) | [Rooms, tables and seats](#rooms-tables-and-seats) | 15 | 16 |
| 18 (batch 4) | [Equipment and warranties](#equipment-and-warranties) | 14 | 18 |
| 19 (batch 4) | [Staff, volunteers and shifts](#staff-volunteers-and-shifts) | 14 | 17 |
| 20 (batch 4) | [Requests and repairs](#requests-and-repairs) | 12 | 17 |
| 21 (batch 5) | [Loyalty and gift cards](#loyalty-and-gift-cards) | 12 | 12 |
| 22 (batch 5) | [Classes and enrolment](#classes-and-enrolment) | 10 | 22 |
| 23 (batch 5) | [Rentals and vehicles](#rentals-and-vehicles) | 9 | 16 |
| 24 (batch 5) | [Listings and units](#listings-and-units) | 7 | 10 |
| 25 (batch 5) | [Donations and giving](#donations-and-giving) | 5 | 8 |

### 7.2 What step 7 sends, and money

- **Messages.** Emails go from the CRM's own mail service. WhatsApp messages go one tap at a time from the person's
  phone (a **Next person** button walks through a group). Sending WhatsApp or text messages in bulk needs a paid
  messaging service; that is the owner's choice (OWNER-DECISIONS.md D18).
- **Money.** The tools record deposits, balances and payment plans. Taking a card payment goes through a payment
  provider or a Whop checkout link; card numbers are never kept in the CRM.
- **Online booking pages** are public pages, like the business's sign-in page. They show only open times, never another
  customer's name or details.

### 7.3 The tools

#### Group messages and special dates

Message the right group at once, and remember birthdays, anniversaries and 'it's ready' news.

- **Used by** 37 industries (39 features): Retail shops and boutiques · Online stores and social sellers · Phone and
  electronics shops · Jewellers and watch shops · Direct sellers and home-based reps · Florists and gift baskets ·
  Higglers and informal importers · Restaurants, bars and cafes · Catering and food trucks · Bakeries and cake makers ·
  Hotels and guesthouses · Villas and short-term rentals · Tattoo and piercing studios · Pet grooming and boarding ·
  Physiotherapy and rehab · Veterinary clinics · Farms and fresh produce · Farm supply and feed stores · Coworking and
  shared offices · Tour operators and attractions · Couriers, delivery and freight · Boat charters and water sports ·
  Carnival bands and mas camps · Fun parks and kids' party places · Gaming lounges, casinos and betting · Theatres and
  performing arts · Insurance agents and brokers · Banks, credit unions and co-ops · Money transfer and cambios ·
  Financial advisers and planners · Mortgage and loan brokers · Partner and savings groups · Telecom, cable and internet
  providers · Power, water and fuel providers · Schools and prep schools · Churches and faith groups · Funeral homes.
- **For example:** "New stock messages to the right people" (Retail shops and boutiques); "Review requests after
  delivery" (Online stores and social sellers); "Upgrade-ready list" (Phone and electronics shops).

#### Events and tickets

Event checklists, guest lists, running orders, tickets, check-in at the door, screening days and sponsors.

- **Used by** 32 industries (41 features): Direct sellers and home-based reps · Liquor and wine shops · Catering and
  food trucks · Makeup artists and bridal beauty · Personal trainers and yoga · Medical clinics and doctors · Pharmacies
  · Optometrists and opticians · Labs and diagnostic centres · Chiropractors · Natural and holistic health ·
  Agro-processors and food makers · Crafts, handmade and home goods · Rum, beer and drinks makers · Travel agencies ·
  Airport transfers and charter buses · Event planners and wedding services · DJs, bands and entertainers · Event venues
  · Party promoters and ticketed events · Carnival bands and mas camps · Gaming lounges, casinos and betting · Theatres
  and performing arts · Golf and country clubs · Recording studios and music artists · Artists and art galleries ·
  Banks, credit unions and co-ops · Music, dance and arts schools · Clubs, associations and sports teams · Professional
  bodies, unions and chambers · Funeral homes · Political campaigns and parties.
- **For example:** "Home parties and hosts" (Direct sellers and home-based reps); "Tastings" (Liquor and wine shops);
  "Final numbers and prep list" (Catering and food trucks).

#### Deposits and payment plans

Deposits, balances, lay-away, payment plans, credit limits and promises to pay.

- **Used by** 32 industries (38 features): Retail shops and boutiques · Supermarkets and grocery shops · Hardware and
  building supplies · Furniture and appliance stores · Florists and gift baskets · Higglers and informal importers ·
  Bakeries and cake makers · Hotels and guesthouses · Villas and short-term rentals · Hair salons and barbershops ·
  Makeup artists and bridal beauty · Tattoo and piercing studios · Water, ice and gas delivery · Dental clinics ·
  Fashion, tailoring and sewing · Crafts, handmade and home goods · Wholesale and distribution · Farm supply and feed
  stores · Quarries and aggregates · Taxis, route taxis and transport · Travel agencies · Couriers, delivery and freight
  · Gas stations and fuel accounts · Event planners and wedding services · Event venues · Carnival bands and mas camps ·
  Fun parks and kids' party places · Microfinance and money lenders · Partner and savings groups · Debt collection
  agencies · Schools and prep schools · Training centres and online courses.
- **For example:** "Lay-away plans" (Retail shops and boutiques); "On-account limits" (Supermarkets and grocery shops);
  "Credit limit warnings" (Hardware and building supplies).

#### Quotes, prices and measurements

Build a quote from materials, sizes, guest counts or packages, with the right prices for each customer.

- **Used by** 30 industries (32 features): Hardware and building supplies · Auto parts and accessories · Liquor and wine
  shops · Restaurants, bars and cafes · Catering and food trucks · Makeup artists and bridal beauty · Plumbing,
  electrical and AC services · Mechanics, auto repair and detailing · Landscaping and gardening · Solar sellers and
  installers · Moving and storage · Private hospitals and medical travel · Farms and fresh produce · Crafts, handmade
  and home goods · Printing, signs and business centres · Wholesale and distribution · Manufacturing and factories ·
  Importers and exporters · Quarries and aggregates · Construction and contractors · Roofing and waterproofing ·
  Welding, grills and gates · Cabinet and furniture makers · Travel agencies · Warehousing and logistics · DJs, bands
  and entertainers · Event venues · Notaries, signing agents and JPs · Self-employed and side hustles · Call centres and
  outsourcing (BPO).
- **For example:** "Quotes from a materials list" (Hardware and building supplies); "Trade prices for mechanics" (Auto
  parts and accessories); "Party drinks calculator" (Liquor and wine shops).

#### Policies, contracts and renewals

Policies, contracts, licences and IDs with their end dates, and a reminder in time to renew.

- **Used by** 29 industries (31 features): Cannabis dispensaries and herb houses · Pet grooming and boarding · Cleaning
  services · Landscaping and gardening · Security guards and alarm companies · Laundry and dry cleaning · Waste
  collection, recycling and scrap · Fire safety and equipment servicing · Optometrists and opticians · Agro-processors
  and food makers · Importers and exporters · Customs brokers and freight forwarders · Medicine and medical supply sales
  · Rum, beer and drinks makers · Rentals and property management · Land surveyors and valuers · Taxis, route taxis and
  transport · Travel agencies · Warehousing and logistics · Gaming lounges, casinos and betting · Accountants,
  bookkeepers and tax help · Insurance agents and brokers · Money transfer and cambios · Corporate and trust service
  providers · IT services and software companies · Recruitment and staffing agencies · Call centres and outsourcing
  (BPO) · Telecom, cable and internet providers · Driving schools.
- **For example:** "Permit expiry warnings" (Cannabis dispensaries and herb houses); "Shot expiry check" (Pet grooming
  and boarding); "Site checks and contract renewals" (Cleaning services).

#### Appointments and bookings

A calendar by person, chair or room, online booking, reminders, deposits to hold a slot and waitlists.

- **Used by** 27 industries (31 features): Car dealers · Catering and food trucks · Hair salons and barbershops · Nails,
  lashes and brows · Spas and massage · Makeup artists and bridal beauty · Aesthetic and skin clinics · Tattoo and
  piercing studios · Solar sellers and installers · Medical clinics and doctors · Dental clinics · Pharmacies · Labs and
  diagnostic centres · Counselling and mental health · Chiropractors · Fashion, tailoring and sewing · Real estate sales
  · Coworking and shared offices · DJs, bands and entertainers · Photographers and videographers · Talent, modelling and
  booking agencies · Financial advisers and planners · Notaries, signing agents and JPs · Self-employed and side hustles
  · Consultants and business coaches · Recruitment and staffing agencies · Driving schools.
- **For example:** "Test drive bookings" (Car dealers); "Event and truck calendar" (Catering and food trucks); "Booking
  calendar with walk-ins" (Hair salons and barbershops).

#### Memberships and packages

Memberships, dues, session packs and service plans: what was bought, what is used and what is left.

- **Used by** 26 industries (30 features): Spas and massage · Aesthetic and skin clinics · Gyms and fitness studios ·
  Personal trainers and yoga · Pet grooming and boarding · Plumbing, electrical and AC services · Mechanics, auto repair
  and detailing · Laundry and dry cleaning · Physiotherapy and rehab · Counselling and mental health · Chiropractors ·
  Nutrition and weight loss · Natural and holistic health · Veterinary clinics · Coworking and shared offices · Gas
  stations and fuel accounts · Theatres and performing arts · Golf and country clubs · Media, publishing and content
  creators · Consultants and business coaches · Marketing, advertising and PR agencies · Tutoring and extra lessons ·
  Driving schools · Clubs, associations and sports teams · Professional bodies, unions and chambers · Funeral homes.
- **For example:** "Packages and memberships" (Spas and massage); "Packages and skin plans" (Aesthetic and skin
  clinics); "Check-in at the door" (Gyms and fitness studios).

#### Deliveries and routes

Each day's stops grouped by area, pick-up lists, parcel status and proof of delivery.

- **Used by** 25 industries (29 features): Supermarkets and grocery shops · Online stores and social sellers · Hardware
  and building supplies · Furniture and appliance stores · Florists and gift baskets · Liquor and wine shops · Pet
  grooming and boarding · Water, ice and gas delivery · Landscaping and gardening · Laundry and dry cleaning · Waste
  collection, recycling and scrap · Pharmacies · Labs and diagnostic centres · Wholesale and distribution · Importers
  and exporters · Customs brokers and freight forwarders · Medicine and medical supply sales · Quarries and aggregates ·
  Tour operators and attractions · Taxis, route taxis and transport · Airport transfers and charter buses · Couriers,
  delivery and freight · Warehousing and logistics · Party and equipment rentals · Political campaigns and parties.
- **For example:** "Delivery runs by area" (Supermarkets and grocery shops); "Courier and tracking numbers" (Online
  stores and social sellers); "Delivery schedule" (Hardware and building supplies).

#### Projects and progress

Each order or project through its steps: proofs, approvals, workshop board, changes and handover.

- **Used by** 24 industries (36 features): Furniture and appliance stores · Bakeries and cake makers · Optometrists and
  opticians · Hearing care and audiology · Fashion, tailoring and sewing · Printing, signs and business centres ·
  Manufacturing and factories · Construction and contractors · Architects, engineers and interiors · Land surveyors and
  valuers · Welding, grills and gates · Cabinet and furniture makers · Photographers and videographers · Graphic
  designers and creative studios · Media, publishing and content creators · Recording studios and music artists ·
  Artists and art galleries · Film and TV production · Assessors and loss adjusters · Self-employed and side hustles ·
  IT services and software companies · Marketing, advertising and PR agencies · Call centres and outsourcing (BPO) ·
  Franchise brands.
- **For example:** "Made-to-order tracking" (Furniture and appliance stores); "Baking calendar" (Bakeries and cake
  makers); "Lab tracking and 'ready' messages" (Optometrists and opticians).

#### Paperwork checklists

The papers each deal needs, ticked off as they come in, with reminders for what is missing.

- **Used by** 24 industries (24 features): Car dealers · Plumbing, electrical and AC services · Solar sellers and
  installers · Waste collection, recycling and scrap · Fire safety and equipment servicing · Private hospitals and
  medical travel · Importers and exporters · Customs brokers and freight forwarders · Real estate sales · Architects,
  engineers and interiors · Travel agencies · Marinas and yacht services · Air charter and island flights · Film and TV
  production · Accountants, bookkeepers and tax help · Law firms and attorneys · Banks, credit unions and co-ops ·
  Financial advisers and planners · Mortgage and loan brokers · Immigration, visa and study-abroad help · Corporate and
  trust service providers · Citizenship by investment agents · Franchise brands · Colleges and universities.
- **For example:** "Loan and paperwork checklist" (Car dealers); "Certificates on file" (Plumbing, electrical and AC
  services); "Loan and connection paperwork" (Solar sellers and installers).

#### Partners and commissions

Hotels, agents, employers and referrers who send you work, and the commission owed each way.

- **Used by** 22 industries (23 features): Cannabis dispensaries and herb houses · Hotels and guesthouses · Villas and
  short-term rentals · Spas and massage · Counselling and mental health · Private hospitals and medical travel · Real
  estate sales · Rentals and property management · Tour operators and attractions · Travel agencies · Airport transfers
  and charter buses · Boat charters and water sports · Air charter and island flights · Golf and country clubs · Talent,
  modelling and booking agencies · Insurance agents and brokers · Mortgage and loan brokers · Notaries, signing agents
  and JPs · Immigration, visa and study-abroad help · Corporate and trust service providers · Citizenship by investment
  agents · Marketing, advertising and PR agencies.
- **For example:** "Partner referrals" (Cannabis dispensaries and herb houses); "Travel agent and booking-site
  commissions" (Hotels and guesthouses); "Owner statements" (Villas and short-term rentals).

#### Jobs and site visits

Crew and technician schedules, job sheets with photos, on-site checklists and the customer's sign-off.

- **Used by** 21 industries (27 features): Plumbing, electrical and AC services · Cleaning services · Landscaping and
  gardening · Appliance repair · Solar sellers and installers · Pest control · Pools, water tanks and pumps · Security
  guards and alarm companies · Moving and storage · Fire safety and equipment servicing · Veterinary clinics · Printing,
  signs and business centres · Rentals and property management · Roofing and waterproofing · Land surveyors and valuers
  · Welding, grills and gates · Cabinet and furniture makers · Marinas and yacht services · Assessors and loss adjusters
  · Telecom, cable and internet providers · Power, water and fuel providers.
- **For example:** "Job calendar for each technician" (Plumbing, electrical and AC services); "Crew schedule" (Cleaning
  services); "Job photos" (Landscaping and gardening).

#### Forms, consent and waivers

Intake, consent, waiver and agreement forms signed on the phone and kept on the customer's record.

- **Used by** 19 industries (20 features): Nails, lashes and brows · Spas and massage · Aesthetic and skin clinics ·
  Tattoo and piercing studios · Gyms and fitness studios · Personal trainers and yoga · Medical clinics and doctors ·
  Dental clinics · Counselling and mental health · Natural and holistic health · Tour operators and attractions · Boat
  charters and water sports · Fun parks and kids' party places · Photographers and videographers · Graphic designers and
  creative studios · Talent, modelling and booking agencies · Film and TV production · Partner and savings groups ·
  Self-employed and side hustles.
- **For example:** "Patch tests and consent forms" (Nails, lashes and brows); "Intake forms on the phone" (Spas and
  massage); "Consent forms before treatment" (Aesthetic and skin clinics).

#### Stock, batches and special orders

Special orders, samples, consignment, batches and pick lists, followed until collected.

- **Used by** 18 industries (20 features): Supermarkets and grocery shops · Online stores and social sellers · Hardware
  and building supplies · Phone and electronics shops · Auto parts and accessories · Direct sellers and home-based reps
  · Higglers and informal importers · Mechanics, auto repair and detailing · Laundry and dry cleaning · Farms and fresh
  produce · Agro-processors and food makers · Crafts, handmade and home goods · Manufacturing and factories · Medicine
  and medical supply sales · Rum, beer and drinks makers · Farm supply and feed stores · Warehousing and logistics ·
  Carnival bands and mas camps.
- **For example:** "Standing orders that copy themselves" (Supermarkets and grocery shops); "Pre-orders and restock
  lists" (Online stores and social sellers); "Special orders" (Hardware and building supplies).

#### Cases and files

Each case, claim or application with its people, key dates, status and papers on one page.

- **Used by** 17 industries (24 features): Mechanics, auto repair and detailing · Medical clinics and doctors ·
  Pharmacies · Roofing and waterproofing · Accountants, bookkeepers and tax help · Law firms and attorneys · Insurance
  agents and brokers · Financial advisers and planners · Mortgage and loan brokers · Notaries, signing agents and JPs ·
  Immigration, visa and study-abroad help · Citizenship by investment agents · Assessors and loss adjusters · Debt
  collection agencies · Colleges and universities · Professional bodies, unions and chambers · Funeral homes.
- **For example:** "Insurance jobs" (Mechanics, auto repair and detailing); "Referrals to specialists and labs" (Medical
  clinics and doctors); "Repeat prescription requests" (Pharmacies).

#### Your trade's own records

Extra details your trade keeps on each customer: measurements, vehicles, pets, progress and visit logs.

- **Used by** 15 industries (17 features): Auto parts and accessories · Jewellers and watch shops · Personal trainers
  and yoga · Cleaning services · Mechanics, auto repair and detailing · Nutrition and weight loss · Veterinary clinics ·
  Fashion, tailoring and sewing · Cabinet and furniture makers · Marinas and yacht services · Graphic designers and
  creative studios · Money transfer and cambios · Consultants and business coaches · Churches and faith groups · Clubs,
  associations and sports teams.
- **For example:** "Vehicles on each customer" (Auto parts and accessories); "Appraisals and certificates" (Jewellers
  and watch shops); "Progress check-ins" (Personal trainers and yoga).

#### Rooms, tables and seats

Which rooms, villas, tables, kennels, halls, seats or slots are taken each day, so nothing is promised twice.

- **Used by** 15 industries (16 features): Restaurants, bars and cafes · Hotels and guesthouses · Villas and short-term
  rentals · Pet grooming and boarding · Home care and elderly care · Coworking and shared offices · Tour operators and
  attractions · Boat charters and water sports · Marinas and yacht services · Air charter and island flights · Event
  venues · Fun parks and kids' party places · Golf and country clubs · Media, publishing and content creators ·
  Recording studios and music artists.
- **For example:** "Table reservations" (Restaurants, bars and cafes); "Rooms and nights calendar" (Hotels and
  guesthouses); "Calendar for each villa" (Villas and short-term rentals).

#### Equipment and warranties

Machines and appliances by serial number, with warranty dates and when each service is due.

- **Used by** 14 industries (18 features): Phone and electronics shops · Furniture and appliance stores · Plumbing,
  electrical and AC services · Appliance repair · Solar sellers and installers · Pest control · Pools, water tanks and
  pumps · Fire safety and equipment servicing · Hearing care and audiology · Machinery and equipment dealers · Roofing
  and waterproofing · Cabinet and furniture makers · Boat charters and water sports · IT services and software
  companies.
- **For example:** "Warranty tracking" (Phone and electronics shops); "Warranty and service calls" (Furniture and
  appliance stores); "Equipment at each address" (Plumbing, electrical and AC services).

#### Staff, volunteers and shifts

Caregivers, drivers, volunteers, candidates and subcontractors, with skills, shifts and pay.

- **Used by** 14 industries (17 features): Villas and short-term rentals · Security guards and alarm companies · Home
  care and elderly care · Construction and contractors · Taxis, route taxis and transport · DJs, bands and entertainers
  · Theatres and performing arts · Talent, modelling and booking agencies · Film and TV production · Recruitment and
  staffing agencies · Call centres and outsourcing (BPO) · Non-profits and charities · Clubs, associations and sports
  teams · Political campaigns and parties.
- **For example:** "Cleaning and staff schedule" (Villas and short-term rentals); "Post instructions for guards"
  (Security guards and alarm companies); "Caregiver matching" (Home care and elderly care).

#### Requests and repairs

Repairs, faults and requests logged with a number, who has it and when it was fixed.

- **Used by** 12 industries (17 features): Phone and electronics shops · Jewellers and watch shops · Appliance repair ·
  Security guards and alarm companies · Hearing care and audiology · Rentals and property management · Banks, credit
  unions and co-ops · IT services and software companies · Telecom, cable and internet providers · Power, water and fuel
  providers · Franchise brands · Government and public services.
- **For example:** "Repair job sheets" (Phone and electronics shops); "Repair envelopes" (Jewellers and watch shops);
  "Waiting on parts list" (Appliance repair).

#### Loyalty and gift cards

Points, stamps, referral rewards and gift cards, seen when the customer pays.

- **Used by** 12 industries (12 features): Retail shops and boutiques · Supermarkets and grocery shops · Cannabis
  dispensaries and herb houses · Liquor and wine shops · Restaurants, bars and cafes · Hair salons and barbershops ·
  Nails, lashes and brows · Spas and massage · Gyms and fitness studios · Pharmacies · Gas stations and fuel accounts ·
  Gaming lounges, casinos and betting.
- **For example:** "Loyalty points" (Retail shops and boutiques); "Loyalty points" (Supermarkets and grocery shops);
  "Loyalty points" (Cannabis dispensaries and herb houses).

#### Classes and enrolment

Timetables, class lists, places left, waitlists, attendance, exams and certificates.

- **Used by** 10 industries (22 features): Gyms and fitness studios · Tutoring and extra lessons · Schools and prep
  schools · Childcare, daycare and early learning · Training centres and online courses · Driving schools · Music, dance
  and arts schools · Colleges and universities · Churches and faith groups · Professional bodies, unions and chambers.
- **For example:** "Class timetable and bookings" (Gyms and fitness studios); "Lesson timetable and register" (Tutoring
  and extra lessons); "Open days, tests and interviews" (Schools and prep schools).

#### Rentals and vehicles

Cars, machines and party items: what is out, with whom, until when, its papers and its condition.

- **Used by** 9 industries (16 features): Moving and storage · Waste collection, recycling and scrap · Machinery and
  equipment dealers · Taxis, route taxis and transport · Car rental · Airport transfers and charter buses · Air charter
  and island flights · Party and equipment rentals · Driving schools.
- **For example:** "Move calendar and trucks" (Moving and storage); "Skip and bin hire" (Waste collection, recycling and
  scrap); "Rental bookings and returns" (Machinery and equipment dealers).

#### Listings and units

Homes, cars, units and artworks with photos and status, matched to the people waiting for them.

- **Used by** 7 industries (10 features): Car dealers · Jewellers and watch shops · Moving and storage · Real estate
  sales · Rentals and property management · Artists and art galleries · Telecom, cable and internet providers.
- **For example:** "Cars on the lot" (Car dealers); "Wish list matches" (Jewellers and watch shops); "Storage units"
  (Moving and storage).

#### Donations and giving

Gifts, tithes, appeals, grants and sponsors, with receipts and yearly statements.

- **Used by** 5 industries (8 features): Colleges and universities · Churches and faith groups · Non-profits and
  charities · Clubs, associations and sports teams · Professional bodies, unions and chambers.
- **For example:** "Alumni and giving" (Colleges and universities); "Tithes and offerings record" (Churches and faith
  groups); "Gift history and receipts" (Non-profits and charities).

---

## 8. Not in this build

### 8.1 Why some things wait

- **Health records.** Clinical notes, results, charts, X-rays and prescriptions need a records system made for them,
  with consent and safeguards that a sales and follow-up tool does not have. Health businesses can still use the CRM for
  contact details, bookings, follow-ups and reminders. Anything more waits for a privacy review (OWNER-DECISIONS.md
  D19).
- **Card details.** Card numbers and card holds belong with a payment provider. The CRM never keeps them (§7.2).
- **Licensed systems stay the record.** Bank balances, loan interest, money transfer reports, company registers, school
  grades and utility bills stay in the licensed system the business already uses. The CRM keeps the people, the
  conversations and the follow-ups around them.
- **Connections to outside websites and catalogues** (booking websites' calendars, parts catalogues, an online shop's
  cart) need agreements and connections that this build does not include.
- **Bulk WhatsApp and text messages** need a paid messaging service (OWNER-DECISIONS.md D18).
- **The cloud computer for the tax website** is a later add-on (OWNER-DECISIONS.md D10).

### 8.2 The "later" features

32 features are marked "later". Each line says why.

- **Unfinished checkout reminders** ([Online stores and social sellers](#online-stores-and-social-sellers)): Remind
  buyers who left items in their online cart.
- **Parts that fit each car** ([Auto parts and accessories](#auto-parts-and-accessories)): Look up which parts fit a
  customer's vehicle from a parts catalogue.
- **Product health details** ([Cannabis dispensaries and herb houses](#cannabis-dispensaries-and-herb-houses)): Dosing
  and health notes for patients need a licensed clinical system.
- **Booking-site calendars kept in step** ([Hotels and guesthouses](#hotels-and-guesthouses)): Keeping booking websites'
  calendars in step with your rooms is not part of this build.
- **Before-and-after photos** ([Aesthetic and skin clinics](#aesthetic-and-skin-clinics)): Clinical photos need a secure
  records system and the client's written consent.
- **Product batch per client** ([Aesthetic and skin clinics](#aesthetic-and-skin-clinics)): Which product batch was used
  on whom belongs in a clinical records system.
- **Medical charts and prescriptions** ([Medical clinics and doctors](#medical-clinics-and-doctors)): Clinical and
  private notes, results and prescriptions need a medical records system.
- **Tooth charts and X-rays** ([Dental clinics](#dental-clinics)): Tooth charts, X-rays and clinical notes need a dental
  records system.
- **Dispensing records** ([Pharmacies](#pharmacies)): Prescription and dispensing registers belong in your pharmacy
  system.
- **Eye exam results** ([Optometrists and opticians](#optometrists-and-opticians)): Full exam records, readings and
  scans need a clinical records system.
- **Treatment notes and assessments** ([Physiotherapy and rehab](#physiotherapy-and-rehab)): Clinical notes,
  measurements and progress scores need a clinical records system.
- **Results to doctors and patients** ([Labs and diagnostic centres](#labs-and-diagnostic-centres)): Sending test
  results needs a lab results system with proper safeguards.
- **Session notes** ([Counselling and mental health](#counselling-and-mental-health)): Therapy notes and assessments
  need a secure clinical records system.
- **Care and medicine records** ([Home care and elderly care](#home-care-and-elderly-care)): Medicine charts and care
  notes need a proper care records system.
- **Exam notes and X-rays** ([Chiropractors](#chiropractors)): Clinical notes and X-rays need a clinical records system.
- **Hearing test results** ([Hearing care and audiology](#hearing-care-and-audiology)): Hearing charts and clinical
  notes need a clinical records system.
- **Medical nutrition notes** ([Nutrition and weight loss](#nutrition-and-weight-loss)): Notes for clients with diabetes
  or kidney disease need a clinical records system.
- **Health notes** ([Natural and holistic health](#natural-and-holistic-health)): Health histories and treatment notes
  need a secure clinical records system.
- **Medical notes and lab results** ([Veterinary clinics](#veterinary-clinics)): Full clinical records for animals
  belong in your veterinary system.
- **Medical records** ([Private hospitals and medical travel](#private-hospitals-and-medical-travel)): Clinical notes
  and results need a hospital records system.
- **Card holds for deposits** ([Car rental](#car-rental)): Holding a card for the deposit needs a payment provider and
  card safety rules.
- **Money held for clients** ([Law firms and attorneys](#law-firms-and-attorneys)): Client money kept apart under the
  attorneys' accounts rules needs a proper trust ledger.
- **Accounts and balances** ([Banks, credit unions and co-ops](#banks-credit-unions-and-co-ops)): Balances and
  repayments stay in your banking system, which Conroy does not replace.
- **Interest and loan balances** ([Microfinance and money lenders](#microfinance-and-money-lenders)): Interest and
  balances stay in your loan system; Conroy holds the follow-ups.
- **Transfer records and reports** ([Money transfer and cambios](#money-transfer-and-cambios)): Transfers, cash and
  reports to the authorities stay in your licensed system.
- **Registers and filings** ([Corporate and trust service providers](#corporate-and-trust-service-providers)): Statutory
  registers and filings stay in your licensed registry system.
- **Source-of-funds files** ([Citizenship by investment agents](#citizenship-by-investment-agents)): Bank and
  source-of-funds papers belong in a secure document system.
- **Billing from meter readings** ([Power, water and fuel providers](#power-water-and-fuel-providers)): Bills worked out
  from meter readings belong in your billing system.
- **Grades and report cards** ([Schools and prep schools](#schools-and-prep-schools)): Marks and report cards stay in
  your school records system.
- **Allergies and medical notes** ([Childcare, daycare and early learning](#childcare-daycare-and-early-learning)):
  Allergies, medicines and health notes need a records system made for child care.
- **Grades and transcripts** ([Colleges and universities](#colleges-and-universities)): Grades and transcripts stay in
  your student records system.
- **Campaign contributions** ([Political campaigns and parties](#political-campaigns-and-parties)): Gifts with the
  details election finance law requires need checking first.

### 8.3 Licences and private details, by industry

119 of the 145 industries carry a "Good to know" line. The CRM keeps contact, booking and follow-up details; it does not
issue licences or permits, and it does not replace a licensed system. These lines are shown on each industry's "Where
you fit" page so nobody is surprised. They are general guidance, not legal advice.

**Shops and selling**

- **Supermarkets and grocery shops:** Food handlers need a permit, and selling alcohol or tobacco needs a licence from
  the local authority.
- **Online stores and social sellers:** Never keep card numbers in notes; take card payments only through a proper
  checkout, and get permission before sending offers.
- **Phone and electronics shops:** Keep customers' passcodes out of notes, and take ID when buying used phones so you
  don't buy stolen goods.
- **Furniture and appliance stores:** Payment plans that charge interest can fall under consumer credit and
  hire-purchase rules; keep agreements and IDs private.
- **Car dealers:** In Jamaica, used-car importers need Trade Board certification; buyer IDs and loan papers must be kept
  private.
- **Jewellers and watch shops:** Large cash sales and buying gold can fall under anti-money-laundering rules; keep ID
  records and values private.
- **Direct sellers and home-based reps:** Get each person's permission before sending them offers, and follow your
  brand's rules on what you can claim.
- **Cannabis dispensaries and herb houses:** Needs a Cannabis Licensing Authority licence in Jamaica (or your country's
  licence); check ID and age, keep permit records, and only send offers to people who agreed.
- **Higglers and informal importers:** Goods brought in to sell must be declared and duty paid at customs, and your
  business registered for tax.
- **Liquor and wine shops:** Selling alcohol needs a spirit licence from the local authority (the municipal corporation
  in Jamaica); check age and ID, and never sell to minors.

**Food and hospitality**

- **Restaurants, bars and cafes:** Allergy notes are health details, so keep them only with the guest's agreement and
  share them only with the kitchen.
- **Catering and food trucks:** Allergy and diet notes are health details, so keep them private and share them only with
  the kitchen team.
- **Bakeries and cake makers:** Food handlers need a permit, and allergy notes are health details, so keep them only
  with the customer's agreement.
- **Hotels and guesthouses:** Hotels and guest houses in Jamaica need a tourism licence, and guests' passport and
  contact details must be kept private under data protection law.
- **Villas and short-term rentals:** Holiday homes rented to visitors in Jamaica need a tourism licence, and guests who
  booked through a booking website should only get offers if they agreed.

**Beauty, fitness and pet care**

- **Hair salons and barbershops:** In Jamaica barbers, hairdressers and salons need a licence from the parish municipal
  corporation after a public health inspection.
- **Nails, lashes and brows:** Beauty services in Jamaica need a parish licence and public health inspection; keep patch
  test and consent records for lash, tint and microblading work.
- **Spas and massage:** Keep guests' health forms private, and check your parish licence and public health rules for spa
  and beauty services.
- **Aesthetic and skin clinics:** Injections and medical lasers must be done by licensed medical staff, and client
  photos and treatment details are sensitive health data.
- **Tattoo and piercing studios:** Check your local health rules for tattoo and piercing studios, and check ID and age
  before working on anyone.
- **Gyms and fitness studios:** Health questions and injuries are sensitive data; keep signed waivers safe.
- **Personal trainers and yoga:** Clients' health questions and injuries are sensitive data, so keep them private, and
  keep signed waivers safe.
- **Pet grooming and boarding:** Ask for proof of each pet's vaccinations before boarding or daycare, and keep it on
  file.

**Home and trade services**

- **Water, ice and gas delivery:** Drinking water and cooking gas sellers need health and safety approvals; Conroy keeps
  records but not those licences.
- **Plumbing, electrical and AC services:** Electrical work must be done by a licensed electrician and passed by a
  licensed inspector before the power company connects supply (JPS in Jamaica).
- **Cleaning services:** You hold keys and alarm codes, so keep them only on the client's record and log who sees them.
- **Landscaping and gardening:** Spraying weed and pest chemicals may need a Pesticides Control Authority licence in
  Jamaica (or your country's licence).
- **Solar sellers and installers:** Grid-tied systems need the power company's approval (in Jamaica a net billing
  licence and JPS contract), and wiring must pass a licensed inspector.
- **Pest control:** Pest control operators need a Pesticides Control Authority licence and must keep records of the
  pesticides they use for three years.
- **Security guards and alarm companies:** Security companies and every guard must be licensed by the Private Security
  Regulation Authority; keep licence dates on file.
- **Waste collection, recycling and scrap:** Waste collectors need a licence from the waste authority (the NSWMA in
  Jamaica), and scrap dealers need a scrap metal licence and must keep sellers' ID records.
- **Fire safety and equipment servicing:** Businesses need fire safety approval from the fire service (the Jamaica Fire
  Brigade in Jamaica), and servicing should follow the maker's instructions and national standards.

**Health and care**

- **Medical clinics and doctors:** Health details are sensitive data under laws such as Jamaica's Data Protection Act,
  so keep clinical notes in a medical records system and only contact and visit details here.
- **Dental clinics:** Dental records are sensitive health data, so keep charts and X-rays in a dental records system and
  limit who can open each patient.
- **Pharmacies:** Pharmacies and pharmacists must be registered with the Pharmacy Council of Jamaica, and medicine
  histories are sensitive health data.
- **Optometrists and opticians:** Eye exam results are health data and eye care staff must be registered to practise, so
  keep full exam records in a clinical system.
- **Physiotherapy and rehab:** Therapists in Jamaica must be registered with the Council for Professions Supplementary
  to Medicine, and treatment details are sensitive health data.
- **Labs and diagnostic centres:** Test results are sensitive health data and labs need proper approval, so keep results
  in your lab system, never in messages or in Conroy.
- **Counselling and mental health:** Counselling details are highly sensitive, so ask how each client wants to be
  contacted and keep session notes in a secure clinical system.
- **Home care and elderly care:** In Jamaica nursing homes must be registered with the Ministry of Health and Wellness,
  and residents' health details are sensitive data.
- **Chiropractors:** Patients' health details are sensitive data, and chiropractors should check they are registered to
  practise where they work.
- **Hearing care and audiology:** Hearing test results are health data, and tests and fittings should be done by
  qualified, registered staff.
- **Nutrition and weight loss:** Weight and health conditions are sensitive data, and medical nutrition advice should
  come from a registered dietitian.
- **Natural and holistic health:** Health details are sensitive data, so keep them private, and don't claim a remedy
  cures an illness when you sell it.
- **Veterinary clinics:** Vets in Jamaica must be registered with the Jamaica Veterinary Board, and some animal
  medicines can only be sold on a vet's prescription.
- **Private hospitals and medical travel:** Hospitals must be registered with the health ministry (the Ministry of
  Health and Wellness in Jamaica); health details are sensitive data, so keep clinical records in a hospital system.

**Farming, making and trade**

- **Agro-processors and food makers:** Food makers need health and food safety approvals, and export markets ask for
  extra certificates and labels.
- **Wholesale and distribution:** Selling alcohol or tobacco wholesale needs a licence, and food must be stored to
  health rules.
- **Manufacturing and factories:** Goods must meet national standards (the Bureau of Standards Jamaica), and food makers
  need health approval.
- **Importers and exporters:** Imports and exports need licences, customs papers and health certificates; Conroy tracks
  them but does not issue them.
- **Customs brokers and freight forwarders:** Customs brokers must be licensed by the customs authority (the Jamaica
  Customs Agency in Jamaica), and declarations are filed in the customs system itself.
- **Medicine and medical supply sales:** Medicines may be sold only to licensed buyers (in Jamaica, under the Pharmacy
  Council and the Ministry of Health and Wellness), and no patient details belong here.
- **Rum, beer and drinks makers:** Making and selling alcohol needs licences and excise registration with the tax and
  customs authorities, and alcohol may not be sold or marketed to minors.
- **Farm supply and feed stores:** Farm chemicals may be sold only under a Pesticides Control Authority licence in
  Jamaica (or your country's licence), and some only to licensed buyers.
- **Quarries and aggregates:** Quarrying needs a quarry licence (from the Mines and Geology Division in Jamaica) and
  environmental permits.

**Property and building**

- **Real estate sales:** Dealers and salespeople must hold a Real Estate Board licence, and clients' deposits belong in
  a separate trust account.
- **Rentals and property management:** Tenant ID copies, references and bank details are personal data under Jamaica's
  Data Protection Act; keep only what you need.
- **Construction and contractors:** Building work needs approval from the local planning authority (the municipal
  corporation in Jamaica) before it starts.
- **Architects, engineers and interiors:** Only registered architects may use the title or sign plans (the Architects
  Registration Board in Jamaica), and engineers must be registered too (the Professional Engineers Registration Board).
- **Land surveyors and valuers:** Lenders and NHT accept ID reports only from commissioned land surveyors, and
  valuations only from their approved valuers.

**Travel, transport and logistics**

- **Tour operators and attractions:** Tour operators and attractions in Jamaica need a tourism licence and insurance,
  and signed waivers must be kept safe.
- **Taxis, route taxis and transport:** Taxis, route taxis and buses in Jamaica need road licences from the Transport
  Authority, and passengers' numbers and trips must be kept private.
- **Car rental:** Car rentals serving visitors in Jamaica need a tourism licence, and renters' licence and card details
  must be kept private.
- **Travel agencies:** Passport numbers and trip payments need extra care, and some countries require travel agents to
  be licensed or bonded.
- **Airport transfers and charter buses:** Carrying visitors for hire in Jamaica needs a Transport Authority road
  licence and a tourism licence, and flight and contact details must be kept private.
- **Couriers, delivery and freight:** Couriers bringing in packages must follow customs rules, and customers' addresses
  and parcel contents must be kept private.
- **Boat charters and water sports:** Boats carrying passengers need marine licences and safety checks, water sports for
  visitors in Jamaica need a tourism licence, and waivers must be kept safe.
- **Warehousing and logistics:** Bonded warehouses need customs approval, and food or medicine storage must follow
  health rules.
- **Marinas and yacht services:** Visiting boats must clear customs and immigration on arrival, and marinas may need
  port authority approval.
- **Air charter and island flights:** Carrying passengers by air needs an air operator certificate from the civil
  aviation authority (the JCAA in Jamaica), and passport details must be kept private.
- **Gas stations and fuel accounts:** Fuel retail needs licences and safety approvals for storing fuel, and bank card
  details must never be kept in notes.

**Events, fun and leisure**

- **Event planners and wedding services:** Marriage officers are appointed by law, and couples need a marriage licence.
- **DJs, bands and entertainers:** Playing recorded music in public needs a music licence (from JACAP in Jamaica), and
  noise rules limit late-night sound.
- **Event venues:** Public events need entertainment and fire safety permits from the local authority and the fire
  service.
- **Party promoters and ticketed events:** Public events in Jamaica need an entertainment permit and police approval,
  and patrons should only get promotions if they agreed.
- **Carnival bands and mas camps:** Road parades need police and local authority permits, and masqueraders' details must
  be kept private.
- **Fun parks and kids' party places:** Rides and play equipment need safety checks, signed waivers must be kept safe,
  and children's details need a parent's consent.
- **Gaming lounges, casinos and betting:** Licensed by the gaming regulator (the BGLC in Jamaica); check age and ID, and
  never market to people who asked to be excluded.
- **Theatres and performing arts:** Public shows need an entertainment permit, and performing others' plays or music
  needs the rights holders' permission.

**Creative and media**

- **Photographers and videographers:** Drone filming needs a civil aviation permit in Jamaica, and photos of people,
  especially children, need their or a parent's agreement before you show them.
- **Media, publishing and content creators:** Radio and TV stations need a broadcasting licence (the Broadcasting
  Commission in Jamaica), and paid posts should be marked as adverts.
- **Talent, modelling and booking agencies:** Many talent are young, so get a parent's consent for minors, and some
  countries license employment and booking agencies.
- **Film and TV production:** Filming in public places needs permits (in Jamaica, through the film commission at
  JAMPRO), and people you film should sign releases.

**Money and professional**

- **Accountants, bookkeepers and tax help:** Clients' tax numbers, bank details and income are private, so give staff
  only the access they need and follow your country's privacy law.
- **Law firms and attorneys:** Attorneys must keep client matters confidential and handle client money under their legal
  council's accounts rules, so access and records need extra care.
- **Insurance agents and brokers:** Insurance agents and brokers need a licence from the financial regulator (the FSC in
  Jamaica), and clients' health and claims details must be kept private.
- **Banks, credit unions and co-ops:** Banks, building societies and credit unions are supervised by financial
  regulators, so member data needs strict access control and balances stay in the banking system.
- **Microfinance and money lenders:** Lending to the public needs a licence in most countries (in Jamaica, a Bank of
  Jamaica microcredit licence), pawnshops may need a pawnbroker or moneylender licence and must record each customer's
  ID, and collecting must follow consumer protection rules.
- **Money transfer and cambios:** Cambios and remittance agents need a licence (from the Bank of Jamaica in Jamaica) and
  must check ID and keep records, so customer data needs strict care.
- **Financial advisers and planners:** Giving investment or pension advice needs a licence from the financial regulator
  (the FSC in Jamaica), and client ID and money records must be kept safe.
- **Mortgage and loan brokers:** Arranging loans may need a licence or registration where you work, and buyers' income
  and ID papers must be kept private.
- **Notaries, signing agents and JPs:** Notaries are appointed under law, justices of the peace in Jamaica serve without
  charge, and signers' ID details must be kept private.
- **Immigration, visa and study-abroad help:** Only licensed or authorised advisers may give immigration advice for many
  countries, nobody can promise a visa, and clients' papers must be kept private.
- **Partner and savings groups:** An informal partner holds no deposits for profit: keep honest records, charge no
  interest, and only collect what members agreed.
- **Corporate and trust service providers:** Licensed by the financial regulator (CIMA in Cayman, the FSC in the BVI);
  client ID and ownership records need strict access.
- **Citizenship by investment agents:** Only government-licensed agents may file; nobody can promise approval; passports
  and source-of-funds papers need strict care.
- **Assessors and loss adjusters:** Assessors and adjusters may need registration with the insurance regulator (the FSC
  in Jamaica), and claim details must be kept private.

**Business and tech services**

- **Debt collection agencies:** Collectors must treat debtors fairly under consumer protection law and, in Jamaica,
  register as data controllers, so keep honest records.
- **IT services and software companies:** You handle clients' data on their behalf, so follow their instructions and
  your country's data protection law.
- **Marketing, advertising and PR agencies:** Only message people who agreed to marketing, and mark paid or sponsored
  posts as adverts.
- **Recruitment and staffing agencies:** Recruiting workers needs a licence in many countries (in Jamaica, from the
  Ministry of Labour), and job seekers' personal details must be kept private.
- **Call centres and outsourcing (BPO):** Your clients' customer data and any card details need strict care, and sales
  calls must follow do-not-call rules in the client's country.
- **Telecom, cable and internet providers:** Selling internet or phone service needs a telecoms licence (in Jamaica,
  granted on the OUR's advice), and cable TV needs a Broadcasting Commission licence.
- **Power, water and fuel providers:** Utilities are licensed by the utilities regulator (the OUR in Jamaica), and
  customers' account details must be kept private.
- **Franchise brands:** Some countries have franchise disclosure laws, so check what papers you must give candidates
  before they sign.

**Learning**

- **Tutoring and extra lessons:** Most students are children, so get a parent's consent before messaging them and keep
  their details private under data protection law.
- **Schools and prep schools:** Children's details are personal data under laws such as Jamaica's Data Protection Act,
  so collect only what you need and get parents' consent for messages.
- **Childcare, daycare and early learning:** Children's details need extra care: early childhood centres are registered
  with a regulator (in Jamaica, the Early Childhood Commission), and health notes are sensitive data.
- **Training centres and online courses:** Courses that lead to a certificate may need accreditation (in Jamaica, from
  the University Council of Jamaica or HEART/NSTA Trust).
- **Driving schools:** Instructors and schools may need a licence from the road traffic authority, and permit details
  are personal data, so keep them private.
- **Music, dance and arts schools:** Most students are children, so get a parent's consent before messaging them and
  keep their details private.
- **Colleges and universities:** Student records are personal data under laws such as Jamaica's Data Protection Act, so
  keep grades in your records system and limit who opens files.

**Community, faith and public**

- **Churches and faith groups:** Religious belief is sensitive personal data under laws such as Jamaica's Data
  Protection Act, so keep member and giving records private.
- **Non-profits and charities:** Charities may need to register (in Jamaica, under the Charities Act), and card gifts
  should go through a payment provider, never stored here.
- **Clubs, associations and sports teams:** Junior members are children, so get a parent's consent before messaging them
  and keep their details private.
- **Professional bodies, unions and chambers:** Trade union membership is sensitive personal data under laws such as
  Jamaica's Data Protection Act, so limit who can see member lists.
- **Funeral homes:** Funeral homes need health and burial permits, and pre-paid plans may fall under financial rules, so
  check yours and keep families' details private.
- **Government and public services:** Public bodies must follow data protection and access-to-information laws, so log
  who opens each file and limit access by department.
- **Political campaigns and parties:** Political opinions are sensitive personal data, and campaign money must follow
  election finance rules, so get consent and limit who sees lists.

---

## 9. For the builders: the file and its rules

[industries.json](industries.json) is the single source of truth for both apps. Version 1, updated 2026-12-14. Change it
only through a reviewed change that passes `industry.catalogue_valid` (PHASES.md, phase 2).

### 9.1 What is in it

- `sectors`: `id`, `name`, `line` (14).
- `extras`: the 14 Conroy extras: `id`, `name`, `line`, `when` (`step1` to `step6`, or `meet-conroy`), `whenNote` (a
  note for builders, never shown: the screens work out each label from what is live, UI.md §21.3).
- `modules`: the 25 Industry tools: `id`, `name`, `line`, `industries` (ids).
- `industries` (145): `id`, `name`, `sector`, `who`, `examples`, `customerWord` and `dealWord` (`one`, `many`), `stages`
  (5 to 7; the last two are the won and the lost outcome), `fields` (`name`, `kind`, `why`), `features` (`name`, `line`,
  `when`, and `module` on step 7 features), `extras` (`id`, `line`), `reminders`, `sampleBusiness`, `regulated` (a note,
  or null) and `sources` (research addresses; never shown in the apps).
- `welcomeMap`: each of Meet Conroy's 16 Welcome guesses (welcome.js) → an industry id.
- `welcomeKeywords`: 35 groups of lower-case words that Welcome checks before `welcomeMap` (for example "bakery" →
  Bakeries and cake makers). Used for matching only; never shown.

Meet Conroy's 16 guesses:

| Welcome guess | Industry |
|---|---|
| `beauty` | [Hair salons and barbershops](#hair-salons-and-barbershops) |
| `food` | [Catering and food trucks](#catering-and-food-trucks) |
| `fashion` | [Fashion, tailoring and sewing](#fashion-tailoring-and-sewing) |
| `crafts` | [Crafts, handmade and home goods](#crafts-handmade-and-home-goods) |
| `trades` | [Plumbing, electrical and AC services](#plumbing-electrical-and-ac-services) |
| `auto` | [Mechanics, auto repair and detailing](#mechanics-auto-repair-and-detailing) |
| `creative` | [Graphic designers and creative studios](#graphic-designers-and-creative-studios) |
| `teach` | [Tutoring and extra lessons](#tutoring-and-extra-lessons) |
| `fitness` | [Personal trainers and yoga](#personal-trainers-and-yoga) |
| `farming` | [Farms and fresh produce](#farms-and-fresh-produce) |
| `tourism` | [Tour operators and attractions](#tour-operators-and-attractions) |
| `tech` | [IT services and software companies](#it-services-and-software-companies) |
| `events` | [Event planners and wedding services](#event-planners-and-wedding-services) |
| `cleaning` | [Cleaning services](#cleaning-services) |
| `pets` | [Pet grooming and boarding](#pet-grooming-and-boarding) |
| `retail` | [Retail shops and boutiques](#retail-shops-and-boutiques) |

### 9.2 The rules the file follows

`industry.catalogue_valid` checks all of these:

- It parses; `version` is 1; `updated` is a date. 9 to 14 sectors, each with 1 to 14 industries; ids are unique,
  lower-case words joined by hyphens; every industry's sector exists.
- Lengths: industry name ≤ 40 characters; who ≤ 100; feature name ≤ 45; feature line ≤ 110; extra line ≤ 120; stage ≤
  22; field name ≤ 30; sector name ≤ 40 and line ≤ 90; tool name ≤ 45 and line ≤ 110.
- 4 or more examples; 5 to 7 stages, none repeated, the last a lost-type stage; field kinds from text, date, choice,
  yesno, money, number, phone.
- 6 to 10 features, names not repeated; `when` is step2 to step7 or later; at least 3 industry-specific features (step 7
  or later); every step 7 feature names a tool that lists its industry, and no other feature names a tool.
- 3 to 5 extras per industry from the 14 ids, none repeated; no two industries share an extra's sentence.
- Every `welcomeMap` and `welcomeKeywords` entry points to a real industry; all 16 Welcome guesses are there.
- Wording, in everything shown (all but `sources`, `welcomeKeywords` and the extras' `whenNote`): never "free" in any
  form, "delete", "CRM" (the app shows the business's own name), "pipeline", "sync", "automation", "lead scoring",
  "omnichannel", "KPI", "ROI" or "360"; no other software product or brand names (QuickBooks and Whop only where they
  name the real connection or checkout).
- Honesty: a step 2 feature does not promise yearly or every-term repeats, photos or files; a step 4 feature uses only
  what the step 4 reports show (sales by period and by person, where leads come from, retention and due to reorder), and
  sales by item or by customer are step 6 questions to the assistant; signed forms leave out health questions
  (OWNER-DECISIONS.md D19); an extra's sentence does not promise more than its step builds (for example, photo to data
  reads order forms, invoices, business cards and delivery slips, not IDs or passports; only the owner can "View as").

### 9.3 To settle before phase 2 starts

- **Choice fields have no option list yet.** 293 fields are of kind `choice`; most name their options in `why`
  ("Natural, relaxed, locs, braids or short cut"). Add an `options` list to each in industries.json before phase 2, or
  show them as a short text box with the business's own list (Settings › Lists) until then.
- **Stable field keys.** Give each field a key made from its name and kind (for example `birthday:date`), so a field
  renamed in the file keeps its values, and a field with the same name and kind in two industries is one field (§6.4).
  11 names are used with two different kinds (for example Deposit received as yes or no, and as money); the key keeps
  them apart.
- **The stage rule** (§6.2): all but the last two stages are board columns; the last two label Won and Lost.
- **Sample data maker:** one generator for all industries, from the catalogue (the sample business, its words, stages,
  fields and suggested follow-ups), using made-up names and phone numbers that cannot reach a real person.
- **Catalogue version per business:** each business keeps the version it chose from, so an update to the file never
  changes a business's stages or fields without the owner saying so.
- **Wording tests** (`wording.*`) also scan the catalogue's shown text.
