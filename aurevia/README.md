# Aurévia Hair Growth — website, shop and owner dashboard

A premium, mobile-first shop for the Aurévia Hair Growth Oil by Alisaundra Lewis. Customers order as guests: they tap
**Purchase now**, add their delivery details and pay on the Whop checkout. Each order is emailed to Alisaundra and sent
to her WhatsApp. (A built-in bank transfer / PayPal checkout with an owner dashboard is also included — see below.)

```
index.html              the website (CSS and JS are inside it)
owner/                  the owner dashboard (sign-in only)
assets/                 images (AVIF/WebP/JPEG), fonts, three.js, supabase-js, video, config.js
setup.sql               paste into Supabase → SQL Editor (safe to run twice, deletes nothing)
supabase/functions/owner-alert/   optional private email alert to the owner (Resend)
_src/                   source of index.html — edit here, then run: python3 _src/build.py
_preview/               preview build used for the Claude Artifact — don't upload
```

## 1. Fill in the facts (before going live)

Open `_src/app.js`. At the top is `SITE` — every `null` shows on the page as a labelled placeholder like
**[Owner to fill in: phone]**. Fill in her name, phone, email, socials, delivery and pickup details,
reply hours, the about text, returns details and the footer credit line. Then run `python3 _src/build.py`
to rebuild `index.html`.

- **Reviews:** add real reviews, copied word for word and with permission, to `REVIEWS` in the same file.
  The "Kind words" section stays hidden while the list is empty. No stars are shown unless they're real.
- **Results:** only real, unedited before/after photos of a customer who agreed in writing go in
  `SITE.RESULTS` (with the product and number of weeks). Until then the section shows her own photos
  ("From roots to ends") with no results claim.
- **Products, prices, stock, delivery fees, bank accounts and PayPal** are not in the code. The owner sets them
  in the dashboard (Settings).

Search the built page for `Owner to fill in` / `Owner to confirm` to find anything still missing.

## 2. Supabase (database, sign-in, receipts)

1. Create a free project at supabase.com.
2. In `setup.sql`, change `owner@example.com` (line marked `>>> OWNER EMAIL <<<`) to the owner's login email.
3. Supabase → **SQL Editor** → paste all of `setup.sql` → **Run**. The last result lists the tables and policies.
4. Supabase → **Authentication → Users → Add user**: create the owner with that email and a strong password.
   Turn **off** "Allow new users to sign up" (Authentication → Providers → Email) — nobody else needs an account.
   Under Authentication → URL Configuration, add your site address (e.g. `https://yourdomain.com/owner/`) as a
   redirect URL so "Forgot password" works.
5. Supabase → **Project Settings → API**: copy the **Project URL** and the **anon public** key into
   `assets/js/config.js`. Never paste the `service_role` key anywhere in the site.
6. Sign in at `/owner/`, then in **Settings** add: products & prices, delivery options, bank account(s),
   PayPal.Me name and USD rate, the email address for alerts. The shop's order card switches on as soon as
   the products have prices and there is at least one delivery option.

### Optional: email alert to the owner
When an order is placed or a customer taps "I've sent the payment", the owner can get a private email.
No message is ever sent to customers automatically.
1. Create a Resend account, verify your domain, create an API key.
2. Install the Supabase CLI, then: `supabase functions deploy owner-alert --no-verify-jwt`
3. Supabase → Edge Functions → Secrets: `RESEND_API_KEY`, `ALERT_FROM` (e.g. `Aurévia <orders@yourdomain.com>`),
   `ALERT_SECRET` (any long random string).
4. In the SQL Editor:
   ```sql
   update private.config set alert_function_url = 'https://<project-ref>.supabase.co/functions/v1/owner-alert',
                             alert_secret = '<the same ALERT_SECRET>';
   ```
   Alerts are logged (without customer details) in the `alert_log` table.

## 3. Upload to Hostinger
Upload `index.html`, `404.html`, `owner/` and `assets/` to `public_html` (File Manager or FTP). Don't upload `_src/`,
`_preview/`, `setup.sql` or `supabase/`. Add HTTPS (free SSL in hPanel).
Optional `.htaccess` lines for a friendly 404: `ErrorDocument 404 /404.html`.

## Purchase now (Whop checkout) — switched on

Set in `_src/app.js` → `SITE`:

```
PHONE: '+1 (876) 883-9057'
WHATSAPP: '18768839057'
EMAIL: 'lewisalisaundra@gmail.com'
WHOP_CHECKOUT: 'https://whop.com/checkout/ch_533TVX1FAU0NyCK/'
PRICE: null          // optional, e.g. 'JMD 3,500' — Whop shows the real price at checkout
ORDER_EMAIL: null    // only if orders should go to a different inbox than EMAIL
```

What happens when a customer taps **Purchase now**:
1. They choose a quantity and fill in name, phone/WhatsApp, email, delivery address and notes (all checked).
2. The order (reference `AUR-XXXXXX`, product, quantity, contact and address) is **emailed automatically** to
   `EMAIL` through FormSubmit (formsubmit.co — free, no account; the customer's email is set as reply-to).
3. **WhatsApp opens** to +1 (876) 883-9057 with the whole order already written out. The customer taps Send.
   WhatsApp doesn't let a website send a message by itself; fully automatic WhatsApp needs the paid
   WhatsApp Business API.
4. They tap **Pay now on Whop** and pay on the Whop checkout. Whop sends its own receipt and payment notice.

**One-time step:** the very first order sends an email from FormSubmit to lewisalisaundra@gmail.com asking to
**Activate** the form. Click it once (check Spam/Promotions too). Until then, order emails aren't delivered — place one
test order yourself right after uploading. Club sign-ups are emailed the same way while no database is set up.

Good to know:
- Match the order email/WhatsApp message to the Whop payment by the customer's name and email.
- Whop sets the price. If the Whop product doesn't allow buying more than one, ask the customer to pay for each bottle
  or change the Whop product settings.
- Order emails aren't sent from the Claude preview (it blocks outside connections); they work on the real site.
- To use the built-in bank transfer / PayPal checkout instead, set `WHOP_CHECKOUT: null` and set up Supabase.

## How the built-in checkout works (when `WHOP_CHECKOUT` is null)
1. The customer chooses products → delivery → details → **places the order** (status *Awaiting payment*).
   The database recalculates every price; whatever the browser sends is ignored.
2. They see the bank details / PayPal link for the exact amount, pay in their own bank app, tap
   **I've sent the payment** and can attach a receipt (JPG/PNG/PDF, 5 MB max) → status *Payment to check*.
3. The owner checks her bank/PayPal and taps **Payment received ✓** in the dashboard → *Paid*. Only then is the
   order confirmed; she messages the customer from her own WhatsApp/SMS/email using the ready-written text.

The site never collects card numbers, CVVs, banking passwords, PINs or one-time codes.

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
Add `?preview=1` to the address (or set `PREVIEW: true` in `assets/js/config.js`) to click through the whole
shop and dashboard with sample data. Nothing is saved or sent. Keep it off on the live site.
