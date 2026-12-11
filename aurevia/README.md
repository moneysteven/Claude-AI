# Aurévia Hair Growth — website and shop

A premium, mobile-first shop for the Aurévia Hair Growth Oil by Alisaundra Lewis (August Town, Kingston, Jamaica).
Customers tap **Purchase now**, choose pickup or delivery, add their details and pay in the Whop checkout, which
appears right on the page. Every order is emailed to Alisaundra, and the customer gets a confirmation email.

```
index.html              the website (CSS and JS are inside it)
404.html                friendly "page not found"
assets/                 images (AVIF/WebP/JPEG), fonts, three.js, video, config.js
_src/                   source of index.html — edit here, then run: python3 _src/build.py
_preview/               preview build used for the Claude Artifact — don't upload
```

## 1. The facts

Open `_src/app.js`. At the top is `SITE`: name, phone, email, delivery options and fees, pickup place, prep time,
the Whop checkout and the price shown on the site. Anything left as `null` shows on the page as a labelled placeholder
like **[Owner to fill in: …]**. After a change, run `python3 _src/build.py` to rebuild `index.html`.

- **Reviews:** add real reviews, copied word for word and with permission, to `REVIEWS` in the same file.
  The "Kind words" section stays hidden while the list is empty.
- **Results:** only real, unedited before/after photos of a customer who agreed in writing go in `SITE.RESULTS`.

Search the built page for `Owner to fill in` / `Owner to confirm` to find anything still missing.

## 2. How an order works

1. **Purchase now** opens the order form: the product (any number of bottles), pickup or delivery, then name, phone, email
   and notes.
2. **Delivery options** (an extra charge on top of the product price):
   Pickup in August Town, Kingston (free) · Knutsford Express JMD 700 (collect at the nearest office) ·
   876 On The Go JMD 500 to a branch, or from JMD 1,500 to the door · Overseas (quoted by email).
   No same-day delivery: the site asks customers to allow 1–3 days for the order to be prepared (`PREP_TIME`).
3. **Continue to secure payment**: the order is emailed to `EMAIL` (subject "New Aurévia order AUR-XXXXXX – waiting
   for payment") and the Whop checkout loads in the order card. Whop asks for the email, phone and shipping address
   and takes the payment. The order number is saved on the Whop payment (metadata `order`).
4. **Paid**: the page shows a thank-you, Whop emails its receipt, and the owner gets a second email
   ("Paid ✓ Aurévia order AUR-XXXXXX"). The customer gets a copy of the confirmation. If the bank asks for an extra
   check (3-D Secure), the customer comes back to the site with the result and the site handles that too.

Nothing sends a WhatsApp message, and nobody has to leave the site to order.

### One-time step: activate the order emails
Emails are sent through FormSubmit (formsubmit.co, free, no account). The first order sends an email to
lewisalisaundra@gmail.com asking to **Activate** the form. Click it once (check Spam/Promotions too). Until then, order
and Club emails aren't delivered, so place a test order yourself right after uploading.

### Delivery fees
Whop charges the product price (USD 15.00). Delivery fees are shown separately on the site, and for now the customer is
told: "We'll email you a secure link to pay it before your order ships". To charge a fee **in the same payment**,
create a pricing option for that fee on the same Whop product (one-time, same currency) and put its `plan_…` id in
`plan` on that delivery option in `SITE.DELIVERY`. The checkout then charges product + fee together.

### Whop settings used by the site
- `WHOP_CONFIG: 'ch_533TVX1FAU0NyCK'` (from the checkout link) and `WHOP_PLAN: 'plan_aduAdmQyupmrQ'` (the oil).
- `PRICE: 15, CURRENCY: 'USD'` is only what the site displays. Keep it the same as the price in Whop.
- `MAX_QTY: null` means no limit on the site. **In Whop, the Hair Growth Oil price must allow more than one per order**
  (Whop calls this “allow multiple quantity”; also keep its stock unlimited). Until then Whop refuses orders for
  2 or more, and the site shows the customer a “Try again / Change quantity / Email us” message instead of
  sending them to a one-bottle payment page. To set a cap later, put a number here (e.g. `MAX_QTY: 10`).
- If the checkout can't load (or in the Claude preview), the site shows an "Open secure checkout" button that opens
  the same Whop checkout link instead.
- Whop lists every payment in its dashboard and emails the buyer an "Order Confirmation" receipt.

## 3. Upload to Hostinger
Upload `index.html`, `404.html` and `assets/` to `public_html` (File Manager or FTP). Don't upload `_src/` or
`_preview/`. Turn on HTTPS (free SSL in hPanel): the Whop checkout needs it.
Optional `.htaccess` line for a friendly 404: `ErrorDocument 404 /404.html`.

## Logo, label and bottle
- The logo is the gold flame icon from the label (`assets/img/flame-64.png`, `flame-160.png`) with the name set in
  Cinzel (`assets/fonts/cinzel-*`), a free font close to the serif on the label, and "Hair Growth" underneath.
- The 3D bottle (`assets/js/bottle.js`) is the 2 fl oz (60 ml) dropper bottle, with the label artwork
  (`assets/img/label-wrap-2048.jpg`, 2:1) wrapped once around the body. To change the label, replace both
  `label-wrap-2048.jpg` and `label-wrap-1024.jpg` with the new artwork at the same 2:1 shape.
- Product photos are rendered from the same model with `_src/render-bottle.html` (open it through a local web server).

## Intro video and top-of-page video
- `assets/video/intro-540.mp4` / `intro-720.mp4`: Alisaundra's selfie video up to her 360° turn. It plays
  full-screen when the site opens (in a portrait frame on laptops). When her hair fills the camera (4.72s) it zooms
  through the hair and the website fades in.
- `assets/video/hero-540.mp4` / `hero-720.mp4`: the same video from that moment to the end. It starts on the same
  frame, so the hand-off is seamless, then loops at the top of the page. A "Pause" button sits under the buttons.
- Phones get the 540p files and larger screens the 720p ones. The original iPhone HDR footage was converted to normal
  colour so her skin tones match the photos.
- The intro plays once per visit (reloading in the same tab skips it), and can be skipped with the "Skip intro"
  button, any key, or by scrolling. It doesn't play for visitors who chose reduced motion or Data Saver, when the page
  is opened at a section link (e.g. `#shop`), or if the video can't start within 4.5 seconds. Those visitors see her
  photo instead. Add `?intro=1` to the address to see it again.
- To change the blend moment, edit `BLEND_AT` in `_src/app.js` and rebuild.

## Preview mode
Add `?preview=1` to the address (or set `PREVIEW: true` in `assets/js/config.js`) to click through the shop without
sending anything: no emails go out, and the checkout opens on Whop's own page. Keep it off on the live site.
