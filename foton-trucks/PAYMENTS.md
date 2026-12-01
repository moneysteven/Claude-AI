# Payments: reservation deposits and full payments

This site has no server, so it never handles card details. Every payment happens on the payment provider's own **hosted payment page**. The site only sends the buyer there with the right amount and a reference for the truck.

There is one switch, in `src/data/site.config.ts`:

```ts
paymentProvider: 'fygaro', // or 'stripe'
```

Rebuild the site (`npm run build`) after any change to the config or to `src/data/prices.json`.

## When the payment buttons appear

| On a model page | Shown when |
| --- | --- |
| **Reserve with a deposit** (goes to checkout) | the truck has a deposit amount (its own in `prices.json`, or the standard deposit in `site.config.ts`) **and** a payment link for the active provider |
| **Reserve with a deposit** (goes to the quote form) | either of those is missing. No payment is started; the buyer asks for deposit details instead |
| **Pay in full** | the truck has a price **and** a payment link for the active provider |

If an amount is blank the site shows **Price on request** and never starts a charge.

## Fygaro (default)

Fygaro is a hosted payment platform used by Caribbean businesses. Confirm with Fygaro that it can pay out to your Jamaican bank account in the currency you want (JMD or USD).

### 1. One payment button for every truck (simplest)

1. In your Fygaro dashboard, create a **payment button / payment link** in the currency you want to charge (JMD or USD).
2. Copy its URL into `site.config.ts`:

   ```ts
   fygaroPaymentLinkBase: 'https://…your Fygaro button URL…',
   fygaroCurrency: 'JMD', // the currency that button charges in
   ```

3. Set the standard deposit (and any per-truck prices/deposits) in the same currency:

   ```ts
   reservationDepositDefaultJmd: '500000',
   ```

The site then sends buyers to:

```
<your button URL>?amount=500000.00&client_reference=auman-r-bj4269-deposit
```

`amount` and `client_reference` are the parameter names Fygaro's help centre gives for plain payment-button URLs. Fygaro records the reference with the payment, so you can see which truck it was for.

> **Important:** with a plain button URL, a determined buyer could edit the amount in the address bar. **Always check the amount and reference in your Fygaro dashboard before you confirm a reservation.** Fygaro's signed (JWT) button links lock the amount, but they are a paid-plan feature and need a small server to sign each link, which this static site does not include.

### 2. A fixed-amount link per truck (amount can't be changed)

1. In Fygaro, create a link with a fixed amount for one truck (for example the GTL deposit).
2. Paste the full URL into that truck's record in `src/data/prices.json`:

   ```json
   {
     "id": "auman-gtl-8x4-dump",
     "price_jmd": "",
     "price_usd": "150000",
     "deposit_jmd": "",
     "deposit_usd": "10000",
     "fygaro_deposit_link": "https://…fixed 10,000 USD link…",
     "fygaro_full_link": "https://…fixed 150,000 USD link…",
     "stripe_deposit_link": "",
     "stripe_full_link": ""
   }
   ```

3. Keep the amounts in `prices.json` the same as in Fygaro; the site shows the `prices.json` figures to the buyer.

A per-truck link always takes priority over `fygaroPaymentLinkBase`.

### 3. Return page

In each Fygaro button's settings, set the **return / redirect URL after payment** to:

```
https://YOUR-SITE/checkout/thank-you/
```

If Fygaro offers a cancel or failure URL, use `https://YOUR-SITE/checkout/cancelled/`.

Fygaro can add its payment ID to the return URL (as `reference`); the thank-you page shows it to the buyer. The page also remembers which truck the buyer was paying for, so it can name it.

> The Fygaro help centre could not be opened while this site was built, so the parameter names above come from its published search summaries. Test once with a small amount and confirm in your dashboard that the amount and reference arrive as expected.

## Stripe (optional)

> **Check eligibility first.** Stripe only accepts businesses registered in its supported countries (see https://stripe.com/global). A Jamaica-registered business may not be able to open a Stripe account; Fygaro is the default for that reason.

Stripe removed its browser-only checkout (`redirectToCheckout`) in 2025, so a static site can no longer start Stripe Checkout from a publishable key and price ID alone. This site uses **Stripe Payment Links** instead: they are hosted Stripe Checkout pages and need no server. That is why `stripePublicKey` can stay blank.

1. Set `paymentProvider: 'stripe'` in `site.config.ts`.
2. In the Stripe Dashboard, create a **Payment Link** for each payment you want to take online: a deposit link and/or a full-price link per truck. Payment Links have a fixed amount, so use one link per amount.
3. In each link's **After payment** settings, choose to redirect customers to your website:

   ```
   https://YOUR-SITE/checkout/thank-you/?session_id={CHECKOUT_SESSION_ID}
   ```

4. Paste the links into `src/data/prices.json` (`stripe_deposit_link`, `stripe_full_link`).
5. For the standard deposit used by every truck without its own deposit, paste one link into `site.config.ts` → `stripeDefaultDepositLink`.

The site adds `client_reference_id=<truck-id>-deposit` (or `-full`) to every Stripe link. Stripe reports it on the payment, so you can tell which truck it was for.

## After a payment

A static site cannot verify payments by itself, so the confirmation step is manual and the wording on the site reflects that:

1. The buyer pays on the hosted page and returns to `/checkout/thank-you/`, which says a member of the team will confirm the reservation. It does **not** promise a delivery date.
2. You see the payment and its reference (`<truck-id>-deposit` or `<truck-id>-full`) in your Fygaro or Stripe dashboard.
3. You check the amount, contact the buyer and send the sales contract.

If you later want automatic confirmation emails, both providers offer webhooks. That needs a small server or serverless function; the `lib/providers/` code in the hardware-store app at the root of this repository shows the pattern.
