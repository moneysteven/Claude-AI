# Payments — reservation deposits and full payments

The site never collects card details. A buyer picks **Reserve with a deposit** or **Pay in full** on a truck's page, lands on that truck's checkout page (`/checkout/<truck-id>/`), ticks the terms box, and is sent to a **hosted payment page** run by your payment provider. When they finish, the provider sends them back to `/thank-you/`.

One switch in `src/data/site.config.ts` picks the provider:

```ts
paymentProvider: 'fygaro', // default — Jamaica-friendly, pays out to local JMD/USD accounts
// paymentProvider: 'stripe',
```

## When does a "pay" button appear?

Only when **both** of these are filled in for the active provider:

| Payment | Amount (in `src/data/prices.json`) | Link |
|---|---|---|
| Deposit | `deposit_jmd` and/or `deposit_usd` for the truck — or, if those are blank, `reservationDepositDefaultJmd` / `reservationDepositDefaultUsd` in `site.config.ts` | `payment_links.fygaro_deposit` (or `stripe_deposit`) for the truck — or, **only when the default deposit is used**, `defaultDepositPaymentLinks.fygaro` (or `.stripe`) in `site.config.ts` |
| Full price | `price_jmd` and/or `price_usd` | `payment_links.fygaro_full` (or `stripe_full`) |

If the amount is blank the site shows **Price on request** (or "Amount on request" for a deposit) and sends the buyer to the quote form or WhatsApp. If the amount is set but the link isn't, the checkout page shows the amount and says online payment isn't set up for that truck yet. **Nothing is ever charged from a blank or guessed amount.**

> **Important:** the amount on the payment link is what the buyer actually pays. Make every link's amount and currency match the figure in `prices.json`. The site shows your figures for information; the provider's page shows (and charges) the link's amount.

## Fygaro (default)

Fygaro payment links (also called payment buttons) are created in your Fygaro dashboard. Because this is a static site with no server, use **fixed-amount** links: the amount can't be changed by the buyer.

1. Log in to Fygaro and create a new payment link / button.
2. Give it a clear name, e.g. `Deposit — Auman R BJ4269` or `Full price — Auman R BJ4269`.
3. Set the **currency** (JMD or USD) and the **fixed amount** — the same figure you put in `prices.json`.
4. Set the **return / success URL** to your thank-you page, e.g.
   `https://www.your-domain.com/thank-you/?truck=auman-r-bj4269&type=deposit`
   (use `type=full` for a full-payment link). Fygaro also adds its own `reference` (payment id) and `custom_reference` to the return URL; the thank-you page shows them to the buyer.
5. Save, then copy the link (it looks like `https://fygaro.com/en/pb/<button-id>/`).
6. Paste it into `src/data/prices.json` for that truck:

   ```json
   {
     "id": "auman-r-bj4269",
     "price_jmd": "21500000",
     "price_usd": "",
     "deposit_jmd": "500000",
     "deposit_usd": "",
     "payment_links": {
       "fygaro_deposit": "https://fygaro.com/en/pb/xxxxxxxx/",
       "fygaro_full": "https://fygaro.com/en/pb/yyyyyyyy/",
       "stripe_deposit": "",
       "stripe_full": ""
     }
   }
   ```

   You can paste just the **button id** instead of the full link if you also set `fygaroPaymentLinkBase` in `site.config.ts` (e.g. `'https://fygaro.com/en/pb/'`).

7. Rebuild and redeploy (`npm run build`).

**One deposit for every truck?** Set `reservationDepositDefaultJmd` (and/or `…Usd`) in `site.config.ts`, create **one** fixed-amount Fygaro link for that amount, and paste it into `defaultDepositPaymentLinks.fygaro`. Any truck without its own deposit then uses it. Because one link serves many trucks, set its return URL to `https://www.your-domain.com/thank-you/` (no `truck=`); the site adds a reference (below) so you can see which truck was reserved.

**Payment reference.** With `paymentAppendReference: true` (default), the site adds `?client_reference=<truck-id>-deposit` (or `-full`) to Fygaro links, so you can see which truck each payment was for. Fygaro documents `client_reference` as a pre-filled reference field on payment links. If a link ever rejects it, set `paymentAppendReference: false`.

Check Fygaro's current help pages for the exact menu names, since dashboards change: [Fygaro payment links help](https://help.fygaro.com/en-us/category/payment-links-gjhaxo/).

*Not supported on purpose:* Fygaro's "pre-filled amount" URL parameter lets the buyer edit the amount, and its tamper-proof JWT links need your secret key — which must never be put in a static website. Fixed-amount links avoid both problems.

## Stripe (optional)

Use Stripe only if your business already has a Stripe account that can receive payouts. At the time of writing Jamaica was not on Stripe's list of supported business countries, so check [stripe.com/global](https://stripe.com/global) first. That is why Fygaro is the default.

This site uses **Stripe Payment Links**, which open Stripe's hosted Checkout page. Stripe's old browser-only "redirect to Checkout with a publishable key and price id" integration is deprecated, and creating Checkout Sessions needs a server with your secret key — so Payment Links are the safe option for a static site.

1. In the Stripe Dashboard, create a **Product** for each truck (or one per deposit/full amount) with a fixed price in the right currency.
2. Create a **Payment Link** for that price.
3. Under **After payment**, choose "Don't show confirmation page — redirect customers to your website" and enter
   `https://www.your-domain.com/thank-you/?truck=<truck-id>&type=deposit&session_id={CHECKOUT_SESSION_ID}`.
4. Copy the link (`https://buy.stripe.com/...`) into `payment_links.stripe_deposit` / `stripe_full` in `prices.json`.
5. Set `paymentProvider: 'stripe'` in `site.config.ts` and rebuild.

With `paymentAppendReference: true`, the site adds `?client_reference_id=<truck-id>-deposit` (or `-full`) to Stripe links; it appears on the payment in your Stripe Dashboard.

`stripePublicKey` in the config is **not needed** for Payment Links. It is kept for a possible future server-side integration. **Never** put a Stripe secret key (`sk_live_…` / `sk_test_…`) anywhere in this project — the build refuses to run if it finds one in the config.

## After a payment

- The thank-you page tells the buyer a member of the team will confirm the reservation. It does not promise a delivery date.
- Landing on `/thank-you/` does **not** prove a payment succeeded. Always confirm the payment in your Fygaro or Stripe dashboard before confirming a reservation.
- Refunds are made from the provider's dashboard, following your deposit, refund & cancellation policy and the sales contract.

## Testing

1. Fill one truck's deposit amount and a **test-mode** payment link (both providers offer test modes) in a local copy.
2. Run `npm run dev`, open the truck's page, click **Reserve with a deposit**, tick the terms box and continue.
3. Complete a test payment and check you return to `/thank-you/` with the truck shown.
4. Swap in the live link before deploying.
