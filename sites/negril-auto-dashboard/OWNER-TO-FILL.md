# [Owner to fill in]

Nothing below was invented: these values are empty until the owner enters them (Settings, Inventory, Staff).

## Settings (Settings screen)
- [ ] **GCT registered?** yes / no
- [ ] **GCT rate %** (only if registered)
- [ ] **Prices already include GCT?** yes / no
- [ ] **WhatsApp number** for the business (turns on WhatsApp buttons on the website and the floating button)
- [ ] **Receipt footer** (e.g. returns policy)
- [ ] **Cashier discount limit %** (0 = cashiers cannot discount)
- [ ] **Online reserve for pickup**: on or off (off by default)
- [ ] Confirm **opening hours** (currently Mon–Sat 9:00 AM–5:00 PM, Sunday closed)
- [ ] Confirm **info@negrilauto.com** still receives mail (the old negrilauto.com website is down)

## Parts (Inventory)
- [ ] The parts table is **empty**. Import `starter-parts.csv` (the website's current 48 part types, no prices, stock 0) or add parts one by one, then correct names and departments.
- [ ] **Sell price** per part (empty = "ASK FOR PRICE" on the website) and whether to **show the price on the website**
- [ ] **Cost price** per part (owner/manager only; needed for profit reports)
- [ ] **Opening stock**, **reorder level** and **bin/location** per part
- [ ] **Photos** for the 4HL1 alternator, Hino Ranger gearbox and power steering pump (and any other part) so "Recently listed" and the gallery use them
- [ ] Barcodes / SKUs where you have them

## Staff
- [ ] Owner account: sign up in the app, then run the one SQL line from the handoff to make it the owner
- [ ] Each staff member: name, email, role (manager / cashier / parts clerk); they sign up first, then the owner adds them on the Staff screen
- [ ] Each person sets their own PIN under *My profile*

## Hosting
- [ ] Where the website will live (domain: negrilauto.com?) and where the dashboard will live (e.g. a Netlify address)
- [ ] After choosing the domain: canonical URL and absolute share-image URL in the website `<head>`
- [ ] In Supabase → Authentication → URL configuration, add the dashboard's address as the Site URL / redirect URL so password-reset and sign-up confirmation emails link back to it

## Business facts to confirm
- [ ] Are the St. Elizabeth and Montego Bay locations still open (from the archived About page, Oct 2025)?
- [ ] Suppliers list (the database has a suppliers table; the dashboard records the supplier in the receiving note for now)
