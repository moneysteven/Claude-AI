# Meet Conroy server: design

Version 1 design, 12 December 2026. The endpoints are in [API.md](API.md).

This folder is the server for Meet Conroy's selling features. It sits next to the app (`apps/meet-conroy`), not
inside it, so it can never ship with the front end.

Two rules never change:
- Meet Conroy's platform fee is **8% of the price, rounded to the nearest cent**.
- The lowest product price is **US$9.00**.

There are no trial periods, and nothing is offered at no cost. The app tells people plainly that payments,
checkout, verification and payouts are provided by Whop.

---

## 0. Decisions at a glance

| # | Decision | Why, in one line |
|---|---|---|
| 1 | **Fee: both mechanisms.** Every checkout our app creates carries `application_fee_amount` = 8% (exact cents, our rounding). The platform also sets `child_markups.payments = {percentage: 8, fixed: 0}` as a backstop. | The spec says the markup covers only payments *without* a checkout application fee, so a payment pays one or the other, never both. |
| 2 | **Pin `Api-Version-Date: 2026-12-09-3`**, as a constant in code. | That is the version of the OpenAPI spec we checked every call against. We do not use the SDK, so its older default does not apply. |
| 3 | **Zero runtime dependencies.** Standard `fetch`, WebCrypto, `Request`/`Response`, ES modules. | A tiny supply chain. The same code runs on Node 20+, Deno (Supabase Edge Functions) and Cloudflare Workers. |
| 4 | **Hosted Whop pages only in v1** (account links for verification and payouts). The server mints **no** Whop access tokens. | No Whop credential of any kind ever reaches a browser. |
| 5 | **Two Whop keys.** A narrow *runtime* key lives on the server. A *setup* key is used once by the owner and then deleted. | If the runtime key ever leaked, it could not move money out, change fees or edit webhooks. |
| 6 | **Money in integer cents, USD only.** Converted to Whop's dollar amounts only at the Whop boundary. | No floating-point money anywhere in our logic. |
| 7 | **The database enforces the fee too.** A check constraint rejects any order whose fee is not 8% of its price. | Defence in depth: a bug in the code still cannot save a wrong fee. |
| 8 | **Files unlock only from a signed `payment.succeeded` webhook, after re-reading the payment from Whop.** | The browser, the return page and the webhook body itself are never trusted. |
| 9 | **Recommended host: Supabase** (Edge Functions + Postgres + Auth + Storage). | One bill, one dashboard, and the sign-in and database the later phases need. |
| 10 | **Product pause is our own gate**, plus deleting open checkout links. Whop's publish/unpublish are not used. | The spec says those two only control the whop.com marketplace listing. |

---

## 1. What the server does, and what it does not do

It does:
- create a Whop subaccount for each seller, on first use;
- hand out fresh Whop-hosted links for verification ("onboarding") and payouts;
- create and edit products, with the price and the fee decided on the server;
- create one checkout link per order, with the 8% fee on it;
- receive Whop's webhooks, verify them, and record payments, refunds and disputes;
- unlock a buyer's file after a verified payment, and give short-lived download links;
- list a seller's sales and let a seller refund their own sale;
- keep an append-only audit log of every money and permission action.

It does not:
- move money between balances, start payouts or touch payout methods (Whop's hosted payouts portal does that);
- mint Whop tokens for embedded components (not in v1);
- create subscriptions, trials, promo codes or affiliates;
- accept any URL, fee, Whop account ID or price total from a client.

---

## 2. Sources, the pinned spec, and how calls were checked

**The contract.** Every Whop call below was checked against the pinned OpenAPI file:
- URL: `https://raw.githubusercontent.com/whopio/whop-mcp-server/main/packages/server/inputs/openapi.json`
- Commit `4365b881230dc07895f16b32ad6e81c0f4ad4489` (12 Dec 2026).
- SHA-256 of the file: `87491af322e2ef0dbaece1f4bfeccba1d85710cf8f988205380fcd23e5214972`.
- `info.x-api-version-date` is `2026-12-09-3`. We pin that version.
- Servers: `https://api.whop.com/api/v1` (production), `https://sandbox-api.whop.com/api/v1` (sandbox).
- Auth: `bearerAuth`, header `Authorization: Bearer <key>`.

Also used: the architecture brief and the critic's corrections (the critic wins over the reports), the
`@whop/sdk` 2.8.1 package (for the webhook signing rule only), Whop's skills repo, and Whop's permission catalogue
(`scope-definitions.json` in the same repo).

**Every Whop call the server makes.** "Scope" is the `bearerAuth` scope in the spec.

| operationId | Method and path | Scope | Required fields we send | Used by |
|---|---|---|---|---|
| `createAccount` | `POST /accounts` | `company:create_child` (key type `account_api_key`) | `email` (required for a subaccount), `title`, `external_id`, `metadata`, `country`?, `send_customer_emails` | Seller onboarding |
| `retrieveAccount` | `GET /accounts/{id}` | `company:basic:read` **or** `company:balance:read`. `capabilities` and `required_actions` are filled in only with `company:balance:read`. | path `id` | Seller status, webhooks |
| `createAccountLink` | `POST /account_links` | none listed ("Requires an API key") | `account_id`, `use_case` (`account_onboarding` or `payouts_portal`), `return_url`, `refresh_url` (all four required) | Onboarding and payouts links |
| `createProduct` | `POST /products` | `access_pass:create` (`x-whop-requires-account`) | `account_id`, `title` (required, max 80), `description` (max 1,500) | Products |
| `updateProduct` | `PATCH /products/{id}` | `access_pass:update` | `title`?, `description`? | Products |
| `createCheckoutConfiguration` | `POST /checkout_configurations` | `checkout_configuration:create` | `account_id`, `mode: "payment"`, `variant { currency, billing_type: "one_time", initial_price, application_fee_amount, product_id, title, visibility: "hidden", unlimited_stock: true }`, `redirect_url`, `metadata` | Checkout |
| `deleteCheckoutConfiguration` | `DELETE /checkout_configurations/{id}` | `checkout_configuration:delete` | path `id` | Pause, expiry |
| `retrievePayment` | `GET /payments/{id}` | `payment:basic:read` | path `id` | Webhooks, refunds |
| `listPayments` | `GET /payments` | `payment:basic:read` | `account_id`, `query` (a payment ID), `first`; or `account_id`, `product_id`, `created_after` | Fee check, reconcile |
| `refundPayment` | `POST /payments/{id}/refund` | `payment:manage` | path `id`; `partial_amount`? (omit for the rest), `metadata` | Refunds |

Setup only (owner's one-time script, setup key): `retrieveRequestingAccount` (`GET /accounts/me`,
`company:basic:read`), `retrieveAccountFees` (`GET /accounts/{account_id}/fees`), `updateAccountFees`
(`PATCH /accounts/{account_id}/fees`, `company:update_child_fees`), `createWebhook` (`POST /webhooks`, `url`
required), `listWebhooks` (`GET /webhooks`), `testWebhook` (`POST /webhooks/{id}/test`, `event` required) — the
three webhook calls need `developer:manage_webhook`. `listPermissions` (`GET /permissions`, `resource_id` required)
needs no scope and checks whichever key calls it.

**Headers on every Whop call:**
- `Authorization: Bearer <WHOP_API_KEY>`
- `Api-Version-Date: 2026-12-09-3`
- `Idempotency-Key: <key>` on every POST, PATCH and DELETE (section 7.4 lists the key formats). The spec lists the
  header on `createAccount`, `createProduct`, `createCheckoutConfiguration`, `refundPayment`, `createWebhook` and
  `testWebhook`. It does not list it on `createAccountLink`, `updateProduct` or `deleteCheckoutConfiguration`. We
  send it anyway. PATCH and DELETE are idempotent by nature, and a duplicate account link is harmless.
- `Content-Type: application/json`, `Accept: application/json`, `User-Agent: meet-conroy-server/1`.

**Corrections to the brief, found while checking the spec:**
1. `publishProduct` and `unpublishProduct` only control the whop.com marketplace listing. Publishing a normal product
   now fails with `discover_listing_discontinued`. We do not use them for pause and resume.
2. The product scope is `access_pass:create`. `product:create` does not exist in Whop's permission catalogue.
3. A seller's `capabilities` and `required_actions` are returned only to a key with `company:balance:read`.
4. The raw-HTTP permission check is `GET /permissions?resource_id=biz_…&actions=…` (`listPermissions`). It needs no
   scope.
5. `GET /verifications` (`identity:read`) is not needed. `Account.verification` already carries the KYC status. We
   drop `identity:read`.
6. In `GET /payments` list items, `total`, `refunded_amount` and `application_fee.amount` are JSON **numbers**. In
   the full `Payment` (and in webhooks), money is a `Money` object with a decimal **string**. Our parser accepts both.
7. `identity_profile.approved`, `.rejected` and `.needs_action` can be subscribed to (they are in the
   `createWebhook` events enum), but the spec has no payload for them. We treat them as "re-read the account".
8. A variant with `visibility: "hidden"` "is reachable only by its direct link" (spec, `Variant.visibility`). We use
   it on every inline variant, so our prices never show on the seller's public Whop page.
9. Under `child_markups`, a `payment_methods` or `card_regions` row overrides `payments`. Only `payments` is
   documented as skipping payments with an application fee. So we set only `payments`, and the setup script checks
   that no other row has a custom markup.
10. Webhooks are attached to an account (`Webhook.resource_id`), not to a key. So the setup key can be deleted after
    setup. The sandbox plan confirms this.

---

## 3. Money rules

- All amounts in our code and database are **integers in US cents**. Currency is always `usd`.
- `MIN_PRICE_CENTS = 900` (US$9.00). Fixed forever.
- `MAX_PRICE_CENTS = 1_000_000` (US$10,000.00). A sanity cap against typos. The owner can confirm it (Q13).
- `FEE_PERCENT = 8`. Fixed forever.
- `feeCents(price) = Math.floor((price * 8 + 50) / 100)`. That is "8%, rounded to the nearest cent".
  - With whole-cent prices an exact half cent cannot happen (8p − 50 is never a multiple of 100), so any rounding
    mode gives the same answer.
  - Examples: 900 → 72; 999 → 80; 2000 → 160; 4900 → 392; 1,000,000 → 80,000.
- `sellerGetsBeforeWhopFeeCents = price − fee`. The app shows it as "You get US$X before Whop's processing fee".
- A price that is not a safe integer, is below 900 or above the cap is refused. Below 900 gives **422
  `price_below_minimum`** with the message "The lowest price is US$9.00."

**At the Whop boundary only:**
- To Whop: `cents / 100` as a JSON number (2000 → `20`, 160 → `1.6`, 72 → `0.72`). Whop's fields are in major units:
  "5.00 means $5.00 for USD" (`application_fee_amount`), and `initial_price` is "in the variant currency".
  A unit test checks every cent value from 900 to 1,000,000: the JSON text has at most two decimals and parses back to
  the same cents.
- From Whop: a `Money` object (`{ amount: "10.00", currency: "usd" }`) is parsed with a strict pattern
  `^-?\d{1,12}(\.\d{1,2})?$` and string arithmetic. A plain number (list items) is accepted only when
  `|n × 100 − round(n × 100)| < 1e-6`. Anything else, or a currency other than `usd`, is an error.

---

## 4. The fee mechanism

**What the spec offers.**

| | A. Checkout application fee | B. Platform payments markup |
|---|---|---|
| Field | `variant.application_fee_amount` on `createCheckoutConfiguration` | `child_markups.payments` on `updateAccountFees` (`PATCH /accounts/{platform biz}/fees`) |
| Unit | Major currency units per unit, fixed amount: "Application fee the platform collects per unit, in the variant currency (5.00 means $5.00 for USD)." | `percentage` "where `2` means 2%", plus `fixed` "in US dollars" |
| We send | `round(price × 8%)` in dollars, e.g. `1.6` | `{ "percentage": 8, "fixed": 0 }` |
| Scope | `checkout_configuration:create` | `company:update_child_fees` (setup key only) |
| Covers | Only checkouts our app creates | "The markup on payments the subaccount collects **without a checkout application fee**" — so every other subaccount sale, such as one a seller makes inside Whop |
| Rounding | Ours, exact | Whop's, not documented |
| Rules | "Must be positive and below the initial price." "Only valid for subaccounts with a parent account." "Collection is capped to remaining proceeds." | Change only if `GET …/fees` shows `adjustable: true` and `maximum.percentage ≥ 8` |
| Seen per payment | `application_fee { amount, amount_captured, amount_refunded }` on `GET /payments` list items | Only as `platform_markup_fee` lines in financial activity |

**Decision: use both.**
- **A on every app checkout.** It gives the exact cents the owner's rule asks for. Each payment shows its fee.
- **B as a backstop**, set once by the owner's setup script. It covers sales made outside the app.
- The spec text guarantees they never stack: B skips any payment that carries A.
- Neither changes what the buyer pays. Both come out of the seller's proceeds, on top of Whop's own fees.

**Checks that keep it honest:**
- The DB rejects an order whose `fee_cents` is not 8% of `price_cents` (section 8).
- After each paid order, the server reads the payment's list item (`listPayments` with `query = pay_…`) and compares
  `application_fee.amount` with our `fee_cents`. A mismatch is audit-logged and alerted. It does not block the
  buyer's file, because the buyer has paid.
- The setup script refuses to set B unless `payments` is `adjustable` and its `maximum` allows 8%, and unless no
  `payment_methods` or `card_regions` row has a custom markup (correction 9).
- Sandbox test: one app checkout shows exactly one 8% deduction (an `application_fee`) and no
  `platform_markup_fee` for that payment.

**If B is not allowed** on the owner's account: we run A alone. The owner can then choose to make sellers' Whop teams
view-only (`subaccount_team_view_only`, Q5), so sales can only start from the app.

---

## 5. Main flows

### 5.1 Seller onboarding

1. The app calls `POST /v1/seller` with consent to share the seller's email and country with Whop.
2. The server reads the seller's **confirmed** email from our user records. The request never carries an email.
3. If our store already has a `biz_` for this user, it returns the status. No account is created.
4. Otherwise it inserts a `sellers` row in state `creating` (one row per user, so two taps cannot create two accounts).
5. It calls `createAccount` with `Idempotency-Key: mc:seller:v1:<userId>`:
   `{ email, title, external_id: <userId>, metadata: { mc_user_id }, country?, send_customer_emails: true }`.
   - "Retrying with the same `email` and `external_id` returns the existing account." So even a lost response is safe.
   - A different email with the same `external_id` returns 409. We show "contact support". We never send
     `reassign_external_id`.
6. It checks the response: `id` matches `^biz_…`, and `parent_account.id` equals `WHOP_PLATFORM_ACCOUNT_ID`.
7. It saves the `biz_` and writes an audit row.
8. The app then asks for an onboarding link (`POST /v1/seller/onboarding-link`) and opens it as a top-level page.
9. Coming back to `return_url` means nothing by itself. The app calls `GET /v1/seller`, which reads the status from
   Whop (`retrieveAccount`).

### 5.2 Products

- Create: the server checks the price, creates our product row, then calls `createProduct` with
  `{ account_id, title, description }` and `Idempotency-Key: mc:product:v1:<productId>`.
- The price lives only in our database. Whop gets it on each checkout. (`POST /variants` has no fee field.)
- Edit title or description: `updateProduct`. Edit price: our database only. New checkouts use the new price.
- Pause: set `status = paused`, then delete every open (unpaid) checkout link for that product with
  `deleteCheckoutConfiguration` ("so its checkout URL can no longer be used"). Resume: set `status = active`.
- Never sent: `trial_period_days`, `renewal_price`, `billing_period`, any affiliate field, `visibility` on create.
- The file: the seller asks for an upload URL (`file-upload-url`, allowed types only, at most 200 MB), uploads
  straight to the private bucket under a server-made key, then calls `file-confirm`, which checks the object
  exists. A product with no file cannot be sold (409 `product_not_ready`). Whop never holds the file.

### 5.3 Checkout

1. A signed-in buyer calls `POST /v1/checkouts` with `{ productId }` and an `Idempotency-Key` header.
2. The server loads the product (must be `active`) and its seller (must have a `biz_` and not be disconnected).
3. It refuses a buyer who is the seller, and a buyer who already owns the product. If the same buyer has an open
   order for the same product at the same price from the last hour, that order is returned instead of a new one,
   so repeated taps do not pile up checkout links.
4. It creates an order: `price_cents` copied from the product, `fee_cents = feeCents(price)`, status `created`.
5. It calls `createCheckoutConfiguration` with `Idempotency-Key: mc:checkout:v1:<orderId>`:

```json
{
  "account_id": "<seller biz_, from our store>",
  "mode": "payment",
  "variant": {
    "currency": "usd",
    "billing_type": "one_time",
    "initial_price": 20,
    "application_fee_amount": 1.6,
    "product_id": "<prod_, from our store>",
    "title": "<product title, max 80>",
    "visibility": "hidden",
    "unlimited_stock": true
  },
  "redirect_url": "<APP_ORIGIN>/whop/return?order=<orderId>",
  "metadata": { "mc_order_id": "<orderId>", "mc_product_id": "<productId>" }
}
```

6. It checks `purchase_url` is `https` on a Whop host, saves the `ch_` ID and the variant `plan_` ID on the order,
   and returns them.
7. The front end either redirects to `purchase_url` or mounts Whop's embedded checkout with the `ch_` ID (that needs
   no token). The return page shows "Waiting for Whop to confirm" and polls `GET /v1/orders/{id}`.
8. Open orders expire after 24 hours. The scheduled job deletes their checkout links. A payment that still arrives
   later always wins over expiry.

### 5.4 Payment, then unlock

Only a signed webhook can unlock a file. Steps for `payment.succeeded` (section 6 has the verification):
1. Verify the signature. Skip if the event ID is already processed.
2. Re-read the payment: `retrievePayment(data.id)` (3-second timeout on this path).
3. Find our order by `metadata.mc_order_id`. Load the seller from **our** order, not from the payload.
4. All of these must hold, or nothing unlocks:
   - `status == "paid"`;
   - `account_id` equals the seller's `biz_` in our store;
   - `checkout_configuration_id` equals the order's `ch_`;
   - `metadata.mc_order_id` equals the order ID;
   - `currency == "usd"`;
   - `subtotal` equals the order's `price_cents`.
5. In one database transaction: record the event ID, set the order to `paid`, grant the entitlement, write the audit
   row.
6. A mismatch is recorded as `payment.mismatch` in the audit log, alerted, and answered with 200 (so Whop does not
   retry forever).
7. Then, outside the transaction, the fee check from section 4.

A payment with no `mc_order_id` (a sale made directly in Whop) is stored as an external sale. It is listed for the
seller as "Sold on Whop" and never unlocks anything.

### 5.5 Refunds

1. The seller calls `POST /v1/sales/{saleId}/refund` with an `Idempotency-Key` header. Body: optional `amountCents`.
2. The sale is loaded from our store **where `seller_user_id` = the caller**. Not found → 404.
3. The server re-reads the payment and refuses unless: `account_id` is the seller's `biz_`, `refundable` is true, the
   payment is not disputed, and the amount is at most what is left.
4. It creates our refund row, then calls `refundPayment` with `Idempotency-Key: mc:refund:v1:<refundId>`,
   `partial_amount` only for a partial refund, and `metadata { mc_refund_id, mc_order_id }`.
5. Whop emails the buyer. The final state arrives through `refund.created` / `refund.updated` and a payment re-read.
6. A full refund revokes the buyer's download access. A partial refund keeps it. (Owner defaults, Q9.)

### 5.6 Disputes

- `dispute.created` / `dispute.updated`: re-read the payment and derive the state (section 6.4).
- While a dispute is open, downloads are paused. A won dispute restores them. A lost dispute revokes them.
- A disputed payment cannot be refunded, so the refund endpoint refuses it.

---

## 6. Webhooks

### 6.1 Set-up

- One webhook in v1, created by the setup script on the platform account with `child_resource_events: true`
  ("enabling this sends events only from its subaccounts") and `api_version_date: "2026-12-09-3"`.
- URL: `https://<api host>/v1/webhooks/whop`. It must be public `https` with no redirects. Whop refuses localhost.
- The signing secret (`ws_…`) is returned only once, in the create response. The script prints it once for the owner
  to store as `WHOP_WEBHOOK_SECRET`.
- A second, platform-level webhook (`child_resource_events: false`) is not needed in v1. It can come with an owner
  earnings view.

### 6.2 Verification (Standard Webhooks, Whop's key rule)

Order of checks. Any failure gives **401** with a generic body, and nothing is parsed or stored.
1. Method is POST. `Content-Length`, if present, is at most 256 KB.
2. Read the raw body as bytes, stopping at 256 KB (413 beyond that).
3. Headers present: `webhook-id` (1–255 characters, pattern `^[A-Za-z0-9_\-]+$`), `webhook-timestamp` (digits only),
   `webhook-signature`.
4. `|now − timestamp| ≤ 300` seconds, in both directions.
5. Signed content: the bytes of `"<webhook-id>.<webhook-timestamp>."` followed by the raw body bytes.
6. Key: the **UTF-8 bytes of the whole secret string, `ws_` prefix included**. No base64 decoding and no prefix
   stripping. (The SDK's own helper says: "Whop's backend HMACs with the *literal bytes* of the secret it issued.")
7. Expected value: base64 of HMAC-SHA256, computed with `crypto.subtle`.
8. `webhook-signature` may hold several space-separated entries. Only `v1,<base64>` entries count. Each one is
   compared with a constant-time comparison over equal-length bytes. One match passes.
9. During a secret rotation, the check also tries `WHOP_WEBHOOK_SECRET_NEXT`.

Only after that: parse the JSON; check `id` equals the `webhook-id` header, `api_version == "v1"`, `type` is on our
list, and `data` is an object.

### 6.3 Idempotency and order

- Fast path: if `processed_events` already has the event ID, answer 200.
- The event ID is recorded **in the same database transaction** as the state change. So a crash part-way leaves
  nothing recorded, and Whop's retry (same `webhook-id`) runs it again.
- If the Whop re-read fails, the server answers 503 and records nothing. Whop retries (about 12 times over about 71
  hours, per Whop's skill). The scheduled reconcile job is a second safety net.
- Delivery order is not guaranteed. So the server never applies the payload as a delta. It always re-reads the
  payment or account and derives the current state from it.
- Unknown event types are recorded as `ignored` and answered with 200.

### 6.4 Events we subscribe to, and what each changes

| Event | Re-read | What changes |
|---|---|---|
| `payment.created`, `payment.pending`, `payment.requires_action` | `retrievePayment` | Order → `waiting` ("Waiting for Whop to confirm"). File stays locked. |
| `payment.succeeded` | `retrievePayment` | Section 5.4: order → `paid`, entitlement granted, fee check. |
| `payment.failed`, `payment.canceled` | `retrievePayment` | Buyer sees "Payment didn't go through". The order stays open, so the buyer can try again. |
| `refund.created`, `refund.updated` | `retrievePayment` (from `data.payment.id`) | `refunded_amount ≥ total` → `refunded`, entitlement revoked. Less → `partly_refunded`, access kept. Our refund row is updated. |
| `dispute.created`, `dispute.updated` | `retrievePayment` (from `data.payment`) | Open dispute → `disputed`, downloads paused. `dispute_won` → back to paid. `dispute_lost` → revoked. Seller and owner alerted. |
| `dispute_alert.created` | none | Early warning to the seller. No state change. |
| `account.updated`, `verification.succeeded`, `identity_profile.updated`, `identity_profile.approved`, `identity_profile.rejected`, `identity_profile.needs_action`, `payout_account.status_updated` | `retrieveAccount` | Refresh the seller's cached verification state, `can_accept_payments`, `can_withdraw` and required actions. |
| `account.deleted` | none | Seller → `disconnected`, products paused. Buyers keep their files. |

**Deriving an order's state from a re-read payment** (a pure, tested function):

| Payment | Order state | Entitlement |
|---|---|---|
| `status` is `open`, `draft`, `pending`, `authorized` or `unresolved` | `waiting` | none |
| `status` is `void` or `uncollectible` | `failed` | none |
| `paid`, `substatus` in `dispute_needs_response`, `dispute_under_review`, `open_dispute` | `disputed` | paused |
| `paid`, `substatus` is `dispute_lost` | `dispute_lost` | revoked |
| `paid`, refunded ≥ total | `refunded` | revoked |
| `paid`, 0 < refunded < total | `partly_refunded` | active |
| `paid`, otherwise | `paid` | active |

---

## 7. Ports and adapters

The core is plain functions that take ports. Adapters plug in per runtime. Tests use in-memory adapters, a fake Whop
and a fake clock.

### 7.1 Store

One interface. Every method that changes money state is **atomic**.

| Area | Methods |
|---|---|
| Users | `getUserContact(userId)` → `{ email, emailConfirmed }` |
| Sellers | `getSeller(userId)`, `getSellerByWhopAccount(bizId)`, `beginSellerCreate(userId, country)` → `created` or `exists`, `setSellerAccount(userId, bizId)`, `markSellerConflict(userId)`, `updateSellerStatus(userId, fields)` |
| Products | `createProduct(row)`, `setWhopProductId(id, prodId)`, `getProductForSeller(sellerId, id)`, `getActiveProduct(id)`, `listProductsForSeller(sellerId, cursor)`, `updateProduct(sellerId, id, patch)`, `setProductStatus(sellerId, id, status)` |
| Orders | `createOrder(row)`, `setOrderCheckout(orderId, chId, planId)`, `getOrderForBuyer(buyerId, orderId)`, `getOrder(orderId)`, `findOpenOrder(buyerId, productId)`, `listOpenOrdersForProduct(productId)`, `listSalesForSeller(sellerId, filter, cursor)`, `expireOrder(orderId)` |
| Money events | `applyPaymentState({ eventId, eventType, bodySha256, orderId, paymentId, state, refundedCents, actor })` — records the event, updates the order and entitlement, appends audit, all in one transaction; returns `applied` or `duplicate`. `recordExternalPayment(…)`, `recordIgnoredEvent(…)`, `hasProcessedEvent(eventId)` |
| Refunds | `createRefund(row)`, `setRefundWhopId(id, refundId)`, `updateRefundState(id, state)` |
| Entitlements | `getEntitlement(buyerId, orderId)`, `getEntitlementForProduct(buyerId, productId)` |
| Idempotency | `idemBegin(userId, scope, key, requestSha256, now)` → `new`, `replay` (with stored response), `mismatch` or `in_progress`; `idemFinish(…, status, body)`; `idemRelease(…)` |
| Rate limits | `rateHit(bucket, windowSeconds, limit, now)` → `{ allowed, retryAfterSeconds }` |
| Audit | `appendAudit({ actorType, actorId, action, subjectType, subjectId, requestId, details })` |

Adapters:
- `store-memory` — for tests and local runs. It refuses to start when `WHOP_ENV=production`.
- `store-supabase` — calls Postgres functions through Supabase's REST endpoint (`POST /rest/v1/rpc/<function>`) with
  `fetch`. No database driver, so still zero dependencies. Each Store method is one SQL function, so each runs in one
  transaction.
- A contract test suite runs the same cases against both adapters.

### 7.2 AuthVerifier

`verify(authorizationHeader)` → `{ userId, aal }` or throws `Unauthenticated`.

Default adapter `auth-jwt` (WebCrypto only):
- Header must be `Bearer <token>`. Token at most 8 KB, three base64url parts.
- `alg` must be on the adapter's allow-list. `none` is always refused.
  - Mode `jwks`: `ES256` or `RS256`. `kid` is required. Keys come from `AUTH_JWKS_URL` (https only, same host as
    `AUTH_ISSUER`), cached for 10 minutes, at most 10 keys. An unknown `kid` triggers at most one refetch per minute.
  - Mode `hs256`: `HS256` only, key from `AUTH_JWT_SECRET` (at least 32 bytes).
  - A token whose `alg` belongs to the other mode is refused (no algorithm confusion).
- Claims: `iss` equals `AUTH_ISSUER` exactly; `aud` contains `AUTH_AUDIENCE`; `exp` in the future; `nbf` and `iat`
  not in the future; 30 seconds of clock skew allowed; `exp − iat` at most 24 hours.
- `sub` must be a UUID. `role` must be `authenticated`. (A Supabase project's public `anon` key is itself a JWT, with
  role `anon`. It must never pass as a user.)
- For Supabase: `AUTH_ISSUER = https://<project>.supabase.co/auth/v1`, `AUTH_AUDIENCE = authenticated`,
  `AUTH_JWKS_URL = https://<project>.supabase.co/auth/v1/.well-known/jwks.json`.

Later phases (PIN, passkey) can require `aal2` for refunds and payout links. The field is already returned.

### 7.3 Clock and Ids

- `Clock.now()` → milliseconds. Used for JWT times, the webhook window, rate-limit windows, idempotency expiry and
  order expiry. Tests use a fake clock.
- `Ids.uuid()` → `crypto.randomUUID()`. Tests use a counter.

### 7.4 WhopClient

A thin `fetch` client, one method per operation in section 2, each building its JSON body from an **allow-list of
fields**.

- Base URL: from `WHOP_ENV` only, `production` → `https://api.whop.com/api/v1`, `sandbox` →
  `https://sandbox-api.whop.com/api/v1`. There is no base-URL setting, so the key can never be sent anywhere else.
- Every path parameter is checked against its ID pattern, then `encodeURIComponent`-ed.
- Timeouts with `AbortSignal.timeout`: 8 seconds per attempt on user requests, 3 seconds on the webhook path. An
  overall deadline is passed in.
- Retries: at most 2, only on network errors, 408, 429, 500, 502, 503 and 504. POST is retried only with an
  Idempotency-Key, which every write has. Backoff 300 ms × 3ⁿ with full jitter. `Retry-After` is honoured up to 5
  seconds. No retries on the webhook path.
- Idempotency keys (Whop keeps them 24 hours; "the same key with a different request returns 400"):

| Call | Key | Note |
|---|---|---|
| `createAccount` | `mc:seller:v1:<userId>` | Also naturally idempotent on email + `external_id` |
| `createProduct` | `mc:product:v1:<productId>` | Our product ID is created once per client Idempotency-Key |
| `createCheckoutConfiguration` | `mc:checkout:v1:<orderId>` | |
| `refundPayment` | `mc:refund:v1:<refundId>` | |
| `createAccountLink`, `updateProduct`, `deleteCheckoutConfiguration` | `mc:link:v1:<uuid>`, `mc:product-update:v1:<uuid>`, `mc:checkout-delete:v1:<uuid>` | A random UUID per logical request, reused across its retries |

- Errors become `WhopError { status, type, requestId (x-request-id), operationId }`. Whop's message is logged after
  redaction. It is never sent to a client.
- Mapping to our errors: 409 on `createAccount` → our 409 `seller_conflict`. 401/403 → 503 `upstream_unavailable` and
  an owner alert naming the operation and its scope. 429 or 5xx after retries → 503 with `Retry-After`. Other 4xx →
  502 `upstream_rejected` and an alert.
- Response checks: IDs match their patterns; URLs we hand on (`url`, `purchase_url`) are `https` on `whop.com` or a
  subdomain of it.

### 7.5 FileStore

`createUploadUrl(key, contentType, maxBytes)`, `createDownloadUrl(key, ttlSeconds, fileName)`, `exists(key)`.
- Adapter `files-supabase`: a **private** Storage bucket, signed URLs through Storage's REST API with `fetch`.
- Download links last 60 seconds. Keys are `<sellerId>/<productId>/<random 32 hex>`, never a user-chosen name.

### 7.6 RateLimiter and Logger

- The rate limiter uses `Store.rateHit` (fixed windows). A Cloudflare deployment could swap in Durable Objects.
- If the rate-limit store fails, every authenticated write fails closed with 503.
- The logger writes JSON lines and redacts every string (section 9.8).

---

## 8. Database (Postgres on Supabase)

**Layout.**
- Tables live in schema `mc_private`. It is **not** in Supabase's exposed API schemas, so the public `anon` key cannot
  see it.
- The server's SQL functions live in schema `mc_api`. That schema is exposed to the REST endpoint, but `EXECUTE` is
  granted to `service_role` only, and revoked from `public`, `anon` and `authenticated`. (Postgres grants EXECUTE to
  PUBLIC by default, so the revoke is required.)
- Nothing is created in `public`.
- Row-level security is enabled **and forced** on every table. Read policies exist only for the row's owner. There
  are no write policies for `anon` or `authenticated`, so writes are always denied to them. The server's
  `service_role` bypasses RLS. The policies are defence in depth: if someone later exposes the schema by mistake,
  each signed-in user still sees only their own rows and can change nothing.

```sql
create schema if not exists mc_private;
revoke all on schema mc_private from public, anon, authenticated;
grant usage on schema mc_private to service_role;

create table mc_private.sellers (
  user_id             uuid primary key references auth.users(id) on delete restrict,
  whop_account_id     text unique check (whop_account_id ~ '^biz_[A-Za-z0-9]{4,64}$'),
  state               text not null default 'creating'
                      check (state in ('creating','active','disconnected','conflict')),
  country             char(2) check (country ~ '^[A-Z]{2}$'),
  verification        text not null default 'not_started'
                      check (verification in ('not_started','in_progress','needs_action','verified','rejected')),
  can_accept_payments boolean not null default false,
  can_withdraw        boolean not null default false,
  status_checked_at   timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create table mc_private.products (
  id              uuid primary key,
  seller_user_id  uuid not null references mc_private.sellers(user_id),
  whop_product_id text unique check (whop_product_id ~ '^prod_[A-Za-z0-9]{4,64}$'),
  title           text not null check (char_length(title) between 1 and 80),
  description     text not null default '' check (char_length(description) <= 1500),
  price_cents     integer not null check (price_cents between 900 and 1000000),
  status          text not null default 'active' check (status in ('active','paused')),
  file_key        text check (file_key ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f]{32}$'),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table mc_private.orders (
  id                  uuid primary key,
  product_id          uuid not null references mc_private.products(id),
  seller_user_id      uuid not null references mc_private.sellers(user_id),
  buyer_user_id       uuid not null references auth.users(id),
  price_cents         integer not null check (price_cents between 900 and 1000000),
  fee_cents           integer not null,
  currency            text not null default 'usd' check (currency = 'usd'),
  status              text not null default 'created' check (status in
                      ('created','waiting','paid','partly_refunded','refunded','disputed','dispute_lost','failed','expired')),
  whop_checkout_id    text unique check (whop_checkout_id ~ '^ch_[A-Za-z0-9]{4,64}$'),
  whop_variant_id     text check (whop_variant_id ~ '^plan_[A-Za-z0-9]{4,64}$'),
  whop_payment_id     text unique check (whop_payment_id ~ '^pay_[A-Za-z0-9]{4,64}$'),
  refunded_cents      integer not null default 0 check (refunded_cents >= 0),
  fee_seen_cents      integer,               -- application_fee.amount read back from Whop
  created_at          timestamptz not null default now(),
  expires_at          timestamptz not null,
  paid_at             timestamptz,
  updated_at          timestamptz not null default now(),
  constraint fee_is_8_percent check (fee_cents = (price_cents * 8 + 50) / 100),
  constraint buyer_is_not_seller check (buyer_user_id <> seller_user_id)
);

create table mc_private.external_payments (  -- sales made directly in Whop, no order of ours
  whop_payment_id text primary key check (whop_payment_id ~ '^pay_[A-Za-z0-9]{4,64}$'),
  seller_user_id  uuid not null references mc_private.sellers(user_id),
  whop_product_id text,
  total_cents     integer not null,
  refunded_cents  integer not null default 0,
  state           text not null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table mc_private.entitlements (
  order_id      uuid primary key references mc_private.orders(id),
  buyer_user_id uuid not null references auth.users(id),
  product_id    uuid not null references mc_private.products(id),
  state         text not null check (state in ('active','paused','revoked')),
  granted_at    timestamptz not null default now(),
  changed_at    timestamptz not null default now(),
  reason        text
);

create table mc_private.refunds (
  id             uuid primary key,
  order_id       uuid not null references mc_private.orders(id),
  requested_by   uuid not null references auth.users(id),
  amount_cents   integer check (amount_cents > 0),   -- null = the rest of the payment
  whop_refund_id text unique,
  state          text not null default 'requested' check (state in ('requested','pending','succeeded','failed')),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create table mc_private.processed_events (
  event_id    text primary key check (char_length(event_id) between 1 and 255),
  event_type  text not null,
  body_sha256 bytea not null,
  outcome     text not null check (outcome in ('applied','ignored','mismatch')),
  received_at timestamptz not null default now()
);

create table mc_private.idempotency_keys (
  user_id        uuid not null,
  scope          text not null,
  key            text not null check (key ~ '^[A-Za-z0-9_-]{16,128}$'),
  request_sha256 bytea not null,
  state          text not null check (state in ('in_progress','done')),
  status_code    integer,
  response       jsonb,
  created_at     timestamptz not null default now(),
  expires_at     timestamptz not null,
  primary key (user_id, scope, key)
);

create table mc_private.rate_limits (
  bucket       text not null,
  window_start timestamptz not null,
  hits         integer not null,
  primary key (bucket, window_start)
);

create table mc_private.audit_log (
  id           bigint generated always as identity primary key,
  at           timestamptz not null default now(),
  actor_type   text not null check (actor_type in ('user','whop','system','owner')),
  actor_id     text,
  action       text not null,
  subject_type text,
  subject_id   text,
  request_id   text,
  details      jsonb not null default '{}',   -- never secrets, emails or tokens
  prev_hash    bytea,
  row_hash     bytea not null
);
```

**Row-level security** (repeat `enable` and `force` for every table above):

```sql
alter table mc_private.sellers enable row level security;
alter table mc_private.sellers force row level security;
-- … the same two lines for every other table …

create policy sellers_self_read      on mc_private.sellers      for select to authenticated
  using (user_id = (select auth.uid()));
create policy products_owner_read    on mc_private.products     for select to authenticated
  using (seller_user_id = (select auth.uid()));
create policy orders_party_read      on mc_private.orders       for select to authenticated
  using (buyer_user_id = (select auth.uid()) or seller_user_id = (select auth.uid()));
create policy entitlements_self_read on mc_private.entitlements for select to authenticated
  using (buyer_user_id = (select auth.uid()));
-- external_payments, refunds, processed_events, idempotency_keys, rate_limits, audit_log: no policies at all.
-- No insert, update or delete policy exists for anon or authenticated on any table.
```

**The audit log is append-only:**

```sql
revoke update, delete, truncate on mc_private.audit_log from public, anon, authenticated, service_role;
create function mc_private.audit_refuse_change() returns trigger language plpgsql as $$
begin raise exception 'audit_log is append-only'; end $$;
create trigger audit_no_update   before update or delete on mc_private.audit_log
  for each row execute function mc_private.audit_refuse_change();
create trigger audit_no_truncate before truncate on mc_private.audit_log
  for each statement execute function mc_private.audit_refuse_change();
```

A `before insert` trigger takes an advisory lock, reads the last `row_hash`, and sets
`row_hash = sha256(prev_hash || canonical row)` with `pgcrypto`. A verify script walks the chain and reports the
first broken link.

**The function schema:**

```sql
create schema if not exists mc_api;
revoke all on schema mc_api from public, anon, authenticated;
grant usage on schema mc_api to service_role;
alter default privileges in schema mc_api revoke execute on functions from public, anon, authenticated;
-- after creating the functions:
revoke execute on all functions in schema mc_api from public, anon, authenticated;
grant  execute on all functions in schema mc_api to service_role;
```

Functions are `security invoker` with `set search_path = ''`, and use fully qualified names. `getUserContact` is the
one `security definer` function: it reads only `email` and `email_confirmed_at` from `auth.users` for one ID.

Housekeeping (Supabase `pg_cron`): delete idempotency keys after expiry, rate-limit windows older than one day, and
processed events older than 90 days. The audit log is never deleted.

---

## 9. Security controls

### 9.1 Secrets
- The Whop runtime key exists only in the server's environment as `WHOP_API_KEY`. Never in code, tests, fixtures,
  logs, errors, the repo or the front end. Tests use fake values such as `test_key_not_real`.
- `.env.example` lists variable **names only**. `.env` is already ignored by the repo's `.gitignore`.
- At start-up the server validates its configuration and fails with a generic message. It never prints a value.
- A test scans the repo (this folder and `apps/meet-conroy`) for key-shaped strings (`apik_`, `ws_`, `whsec_`,
  `sb_secret_`, long `eyJ…` tokens) and fails if it finds one.
- Rotation runbook: create a new key with the same permissions → set the secret → redeploy → delete the old key. For
  the webhook secret: create a new webhook → set `WHOP_WEBHOOK_SECRET_NEXT` → swap → delete the old webhook.
- The key pasted in chat earlier must be rotated before launch (Q2).

### 9.2 Authentication and authorisation
- Every endpoint authenticates the caller, with three exceptions:
  - `GET /v1/health` returns only `{"status":"ok"}`;
  - `POST /v1/webhooks/whop` is authenticated by its signature;
  - `POST /v1/internal/tick` is authenticated by `CRON_SECRET` (constant-time compare). It is not routed at all on
    Cloudflare, where the cron calls the Worker directly.
- Authorisation always uses **our** records, keyed by the verified user ID:
  - a seller's `biz_` comes from `sellers` by user ID — never from a request;
  - products, sales and refunds are looked up with `seller_user_id = caller`;
  - orders and downloads with `buyer_user_id = caller`.
- Something that exists but is not yours gives **404**, the same as something that does not exist. No enumeration.
- No cookies are used, so there is no CSRF surface.

### 9.3 Input validation
- `Content-Type: application/json` is required on bodies (415 otherwise). This also blocks "simple" cross-site form
  posts.
- Body limit: 16 KB on our endpoints, 256 KB on the webhook. Enforced while reading the stream, not only from
  `Content-Length`.
- URL at most 2,048 characters. Paths with `..`, `//`, encoded slashes or backslashes are refused. Only known query
  parameters are accepted.
- Every body is checked against a strict schema. **Unknown fields are refused**, so a client sending `feeCents`,
  `accountId`, `price` or `total` gets 400.
- Keys `__proto__`, `constructor` and `prototype` are refused at any depth. Validated values are copied into fresh
  objects.
- Strings: Unicode NFC, trimmed, no control characters (newline allowed in `description`), length counted in code
  points.
- Numbers: `Number.isSafeInteger` for cents.
- IDs: our IDs are UUIDs. Whop IDs match `^(biz|prod|plan|pay|ch|hook|msg)_[A-Za-z0-9]{4,64}$` by type.
- Country: `^[A-Z]{2}$`.
- **No endpoint accepts a URL.** Every URL we send to Whop is built from `APP_ORIGIN`, which must be `https` with no
  path, query or credentials. Every URL we pass back is checked to be `https` on a Whop host.

### 9.4 CORS
- Allowed origin: exactly `APP_ORIGIN`. Requests from other origins get no CORS headers. A preflight from another
  origin gets 403.
- Methods `GET, POST, PATCH, OPTIONS`. Headers `Authorization, Content-Type, Idempotency-Key`.
  `Access-Control-Allow-Credentials` is never sent. `Vary: Origin`. Preflight cache 600 seconds.
- The webhook and tick routes send no CORS headers at all.

### 9.5 Security headers (every response, errors and 404s included)
- `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`
- `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `Referrer-Policy: no-referrer`
- `Cross-Origin-Opener-Policy: same-origin`
- `Cross-Origin-Resource-Policy: same-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()`
- `Cache-Control: no-store`
- `X-Request-Id: <uuid>`
- No `Server` or `X-Powered-By` header.

### 9.6 Rate limits
Fixed windows in the Store. Every 429 carries `Retry-After`.

| Bucket | Limit |
|---|---|
| Any route, per IP | 300 per 5 minutes |
| Failed authentication, per IP | 20 per 10 minutes, then blocked for 15 minutes |
| Any authenticated route, per user | 120 per minute |
| `POST /v1/seller` | 5 per hour per user |
| `GET /v1/seller` (reads Whop live) | 60 per minute per user |
| Onboarding and payouts links | 20 per hour per user |
| File upload URLs | 20 per hour per user |
| Product create and edit | 60 per hour per user |
| `POST /v1/checkouts` | 20 per 10 minutes per buyer |
| Downloads | 30 per 10 minutes per buyer |
| Refunds | 10 per hour per seller |
| Webhook, per IP | 1,200 per minute; bad signatures 30 per 10 minutes, then blocked for 15 minutes |

The client IP comes from the platform's own header only: `CF-Connecting-IP` on Cloudflare, the first
`X-Forwarded-For` entry on Supabase, the socket address on local Node. IPs are stored only as an HMAC with
`IP_HASH_KEY`.

### 9.7 Errors
- Clients get `{ "error": { "code", "message", "requestId" } }`. The `code` comes from a fixed list (API.md). The
  message is short and calm.
- Validation errors may list field names and the rule broken. They never echo input values.
- No stack traces, upstream messages, SQL or configuration ever reach a client.

### 9.8 Logging and redaction
- JSON lines: time, level, request ID, route, status, duration, user ID (our UUID), operationId. No emails, no raw IPs.
- Every string is redacted before writing:
  - the exact values of `WHOP_API_KEY`, the webhook secrets, the Supabase service key, `CRON_SECRET` and
    `AUTH_JWT_SECRET`;
  - `Bearer …`, `apik_…`, `ws_…`, `whsec_…`, `sb_secret_…`, anything that looks like a JWT;
  - email addresses.
- Upstream bodies are truncated to 2 KB after redaction.

### 9.9 Audit log
Append-only and hash-chained (section 8). One row for each of these actions:
`seller.consent`, `seller.created`, `seller.conflict`, `seller.link_issued` (onboarding or payouts), `product.created`,
`product.updated`, `product.price_changed`, `product.paused`, `product.resumed`, `checkout.created`, `order.waiting`,
`order.paid`, `order.fee_checked`, `order.fee_mismatch`, `payment.mismatch`, `order.refunded`, `order.disputed`,
`entitlement.granted`, `entitlement.paused`, `entitlement.revoked`, `refund.requested`, `refund.updated`,
`webhook.rejected` (counted, at most one row per IP per minute), `config.started` (version and environment name only).

### 9.10 Our own idempotency
- `POST /v1/checkouts`, `POST /v1/sales/{id}/refund`, `POST /v1/products` and `POST /v1/seller` require an
  `Idempotency-Key` header: 16–128 characters of `[A-Za-z0-9_-]` (a UUID is fine).
- Keys are scoped by user and route, and kept 24 hours.
- Same key and same body → the stored response is replayed. Same key and a different body → 422
  `idempotency_key_reused`. Still running → 409 `request_in_progress`. A stale `in_progress` (over 60 seconds) can be
  taken over.

### 9.11 Supply chain
- `package.json` has empty `dependencies` and `devDependencies`. A test asserts this.
- Tests use `node:test` and `node:assert`.
- Deploy tools (the Supabase CLI or `wrangler`) are run by the person deploying. They are never runtime code.

---

## 10. Runtime targets and entry points

**Language.** Plain JavaScript ES modules with JSDoc types. No build step. Node, Deno and Workers all run it as is.

**Folder layout:**

```
apps/meet-conroy-server/
  docs/DESIGN.md, docs/API.md
  src/
    app.js                  createApp(ports, config) -> { fetch(request) }
    config.js               reads and validates env (names in .env.example)
    router.js               exact routes, methods, query allow-lists, base path
    http/                   body reader with cap, JSON, CORS, security headers, errors, request IDs
    auth/jwt.js             JWT verify (jwks | hs256), WebCrypto
    money.js                cents, fee, Whop money parse and format
    validate.js             schemas, strict objects
    webhooks/verify.js      Standard Webhooks check, Whop key rule
    webhooks/handle.js      event routing, payment state derivation
    handlers/               seller.js, products.js, checkouts.js, orders.js, sales.js, refunds.js, tick.js, health.js
    whop/client.js          WhopClient (fetch, retries, timeouts, idempotency, pinned version)
    ports/                  JSDoc typedefs: Store, AuthVerifier, Clock, Ids, FileStore, Logger
    adapters/               store-memory.js, store-supabase.js, files-supabase.js, logger.js, clock.js, ids.js
  entry/
    node.mjs                local http server (127.0.0.1:8787)
    worker.mjs              Cloudflare Worker: export default { fetch, scheduled }
    supabase/api/index.ts            Deno.serve(app.fetch)
    supabase/whop-webhooks/index.ts  Deno.serve(app.fetch), webhook route only
  sql/                      migrations (section 8)
  tools/                    setup.mjs (owner's one-time script), sync-supabase.mjs, verify-audit.mjs
  test/                     node:test suites
  .env.example              names only
  package.json              "type": "module", engines node >= 20, no dependencies
```

**Entry points:**
- **Node (local):** `node --env-file=.env entry/node.mjs`. It turns `IncomingMessage` into a `Request` (with the body
  cap), calls `app.fetch`, and writes the `Response`. It binds to 127.0.0.1 by default. Whop cannot reach localhost,
  so webhook testing uses a tunnel (ngrok or Cloudflare Tunnel).
- **Supabase Edge Functions:** two functions.
  - `api` for every user route.
  - `whop-webhooks` for the webhook. Deploy it with the gateway's JWT check turned off (`--no-verify-jwt`), because
    Whop sends no Supabase token.
  - `internal-tick` for the 10-minute job (added in the build). Also `--no-verify-jwt`: the scheduler sends
    `Authorization: Bearer <CRON_SECRET>`, which the gateway's JWT check on `api` would refuse. Each function serves
    only its own route group.
  - Our code verifies tokens itself either way.
  - `BASE_PATH` strips `/functions/v1/<name>`.
  - `tools/sync-supabase.mjs` copies `src/` into `supabase/functions/_shared/mc/` before `supabase functions deploy`
    (Supabase bundles shared code from `_shared`; confirm with the CLI version used).
- **Cloudflare Workers:** `entry/worker.mjs`. `fetch` serves routes. `scheduled` runs the tick job. Secrets go in with
  `wrangler secret put`. The Store still points at Supabase Postgres through its REST endpoint, unless another adapter
  is written.

**Configuration (names only; `.env.example` holds the same list):**

| Name | Meaning |
|---|---|
| `APP_ORIGIN` | The app's exact https origin. Used for CORS and every return URL. |
| `BASE_PATH` | Path prefix to strip (empty on Node and Workers). |
| `WHOP_ENV` | `sandbox` or `production`. |
| `WHOP_API_KEY` | The runtime key (section 13). |
| `WHOP_PLATFORM_ACCOUNT_ID` | The owner's platform `biz_`. Checked against `parent_account.id` of each subaccount. |
| `WHOP_WEBHOOK_SECRET`, `WHOP_WEBHOOK_SECRET_NEXT` | Signing secret, plus the next one during rotation. |
| `AUTH_MODE` | `jwks` (default) or `hs256`. |
| `AUTH_ISSUER`, `AUTH_AUDIENCE`, `AUTH_JWKS_URL`, `AUTH_JWT_SECRET` | Token checks (the last only for `hs256`). |
| `STORE` | `supabase` or `memory` (`memory` is refused in production). |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Store and file adapters (injected automatically on Supabase). |
| `PRODUCT_FILES_BUCKET` | Name of the private Storage bucket. |
| `CRON_SECRET` | Authenticates the tick route. |
| `IP_HASH_KEY` | Key for hashing IPs in rate limits and logs. |
| `LOG_LEVEL` | `info` by default. |
| `WHOP_SETUP_API_KEY` | **Never set on the server.** Only in the owner's shell while running `tools/setup.mjs`. |

**The tick job** (every 10 minutes):
- expire `created` orders past `expires_at` and delete their checkout links;
- reconcile `created` and `waiting` orders older than 15 minutes with `listPayments` (by seller, product and time,
  matched on `checkout_configuration_id`);
- re-run fee checks that failed.

---

## 11. Recommended host

**Supabase** (Edge Functions, Postgres, Auth, Storage, scheduled jobs). Reasons:
- **Cost.** One bill. There is a no-cost starter tier while building. The paid Pro plan is about US$25 a month when
  the app goes live (check supabase.com/pricing). There is no server to rent or patch.
- **Simplicity.** One dashboard and one CLI cover the database, sign-in, private file storage, functions, secrets
  and cron. Edge Functions run Deno with web-standard APIs, so our zero-dependency code runs unchanged.
- **The later phases.** The app needs per-person sign-in (the PIN and passkey phase), CRM access areas and
  Connections next. Supabase Auth issues the tokens this server already verifies. Postgres row-level security is the
  natural home for "each person sees only their areas". Starting here avoids a migration later.

**Cloudflare Workers** is a good second target: strong DDoS protection and a low price. But it would still need a
database and a sign-in provider, so more vendors. The code supports it from day one.

---

## 12. Threat model (STRIDE)

Each row names a test the build must include. Tests live in `test/` and run with `node --test`.

| # | Asset | Threat | Control | Test that proves it |
|---|---|---|---|---|
| S1 | User identity | Forged, expired or wrong-audience token; `alg: none`; HS/RS confusion; Supabase `anon` key used as a user | JWT checks in 7.2 | `auth.rejects_alg_none`, `auth.rejects_bad_signature`, `auth.rejects_wrong_iss`, `auth.rejects_wrong_aud`, `auth.rejects_expired`, `auth.rejects_nbf_future`, `auth.rejects_unknown_kid`, `auth.rejects_hs256_in_jwks_mode`, `auth.rejects_role_anon`, `auth.rejects_non_uuid_sub` |
| S2 | Payment state | Fake Whop webhook | HMAC check in 6.2 before any parsing | `webhook.rejects_tampered_body`, `webhook.rejects_wrong_secret`, `webhook.rejects_missing_headers`, `webhook.rejects_old_timestamp`, `webhook.rejects_future_timestamp`, `webhook.accepts_one_valid_of_many`, `webhook.ignores_non_v1_entries`, `webhook.known_answer_vector` (cross-checked with `node:crypto`) |
| S3 | Buyer's file | "I paid" from the browser: return page, `onComplete`, a forged call | No client route changes order state. Unlock only from a signed event plus a re-read. | `orders.status_unchanged_by_client_calls`, `unlock.only_from_verified_webhook` |
| S4 | Whop key | Key sent to a fake host through config or DNS tricks | Fixed base URLs by `WHOP_ENV`. No base-URL setting. https only. | `whop.refuses_unknown_env`, `whop.sends_key_only_to_whop_hosts` |
| T1 | Price and fee | Client sends its own fee, price total or account ID | Strict schemas refuse unknown fields. Server computes the fee. DB check constraint. | `checkouts.rejects_fee_field`, `products.rejects_price_below_900` (422), `products.rejects_float_price`, `money.fee_table`, `sql.fee_constraint_rejects_wrong_fee` |
| T2 | Other sellers' data | IDOR: seller A edits, pauses, refunds or lists seller B's items | Every lookup is scoped by the verified user ID | `products.other_seller_gets_404`, `sales.other_seller_gets_404`, `refunds.other_seller_gets_404`, `orders.other_buyer_gets_404` |
| T3 | Seller's Whop account | `account_id` injected by a client | Unknown fields refused. `biz_` read from the store. Fake Whop asserts the value. | `seller.rejects_account_field`, `whop.account_id_comes_from_store` |
| T4 | Payment state | Signed event whose re-read shows another account, amount or checkout | Section 5.4 checks | `unlock.refuses_account_mismatch`, `unlock.refuses_amount_mismatch`, `unlock.refuses_checkout_mismatch`, `unlock.refuses_currency_mismatch` |
| T5 | Payment state | Replayed or duplicated webhook | Event-ID dedupe in the same transaction, ±300 s window | `webhook.duplicate_applies_once`, `webhook.crash_midway_retries_cleanly` |
| T6 | Audit log | Rows edited or deleted | Revoked grants, refusing triggers, hash chain | `sql.audit_update_fails`, `sql.audit_delete_fails`, `audit.chain_detects_edit` |
| T7 | Money state | Out-of-order events | State derived from a re-read, never from deltas | `webhook.refund_before_success_ends_refunded`, `derive.state_table` |
| R1 | Money actions | A seller denies a refund or price change | Audit row per action, with actor and request ID | `audit.one_row_per_money_action` |
| I1 | Whop key and secrets | Leak through code, logs, errors or the front end | Env only, redacting logger, generic errors, repo scan | `logger.redacts_known_secrets`, `logger.redacts_patterns`, `errors.never_include_upstream_message`, `repo.no_key_shaped_strings`, `envexample.names_only` |
| I2 | Records | ID enumeration | UUIDs, 404 for not-yours, rate limits | `ids.not_yours_equals_missing` |
| I3 | API responses | Read from another site | Exact-origin CORS, no credentials | `cors.foreign_origin_gets_no_headers`, `cors.foreign_preflight_403` |
| I4 | Users | Clickjacking, sniffing, caching | Security headers on every response | `headers.present_on_every_route_and_error` (200, 400, 401, 404, 405, 413, 429, 500, OPTIONS) |
| I5 | Product files | Download without paying, or a link shared later | Entitlement check, private bucket, 60-second signed URL | `downloads.require_active_entitlement`, `downloads.paused_during_dispute`, `downloads.revoked_after_full_refund` |
| I6 | Internals | Stack traces, SQL, config in replies | Generic 500 | `errors.generic_500_body` |
| D1 | Service | Request flood, huge bodies | Rate limits, streamed body caps | `limits.body_over_16kb_413`, `limits.webhook_over_256kb_413`, `ratelimit.returns_429_with_retry_after` |
| D2 | Service | Whop slow or down | Timeouts, bounded retries, 503 | `whop.timeout_returns_503_in_budget`, `whop.retries_only_safe_statuses` |
| D3 | Service | Flood of badly signed webhooks | HMAC before the database, per-IP block | `webhook.bad_signature_flood_blocks_ip` |
| E1 | Refunds | A buyer, or another seller, refunds a sale | Refund only by the sale's seller | `refunds.buyer_cannot_refund` |
| E2 | Whop scopes in browsers | A token with broad scopes | v1 mints no Whop tokens | `static.no_access_tokens_call` |
| E3 | Whop account | A leaked key used to drain money | Least-privilege runtime key: no payout, transfer, fee or webhook scopes | `tools/setup.mjs` permission check (`listPermissions`): every needed scope granted, every dangerous one absent |
| E4 | Database | Public `anon` key used against tables | Unexposed schema, forced RLS, no grants, EXECUTE revoked | `sql.anon_cannot_select`, `sql.authenticated_cannot_write`, `sql.anon_cannot_execute_mc_api` |
| E5 | Idempotency | Replaying another user's key to get their response | Keys scoped by user ID | `idem.keys_are_per_user` |
| E6 | Redirects | Open redirect through return URLs | URLs built only from `APP_ORIGIN`. No URL input. | `static.no_url_inputs`, `seller.link_urls_from_app_origin` |
| E7 | Supply chain | A malicious package | Zero dependencies | `package.no_dependencies` |

---

## 13. Least-privilege Whop permissions

**Runtime key** — name it "Meet Conroy server". Tick exactly these in Whop (Developer › Account API Keys):

| Permission | Why | operationId |
|---|---|---|
| `company:create_child` | Create a seller's subaccount | `createAccount` |
| `company:balance:read` | Read a seller's status, including `capabilities` and `required_actions` (filled in only with this scope) | `retrieveAccount` |
| `access_pass:create` | Create a product on a seller's subaccount | `createProduct` |
| `access_pass:update` | Edit a product's title and description | `updateProduct` |
| `checkout_configuration:create` | Create a checkout link with the 8% fee | `createCheckoutConfiguration` |
| `checkout_configuration:delete` | Kill open links on pause and expiry | `deleteCheckoutConfiguration` |
| `payment:basic:read` | Re-read payments; read the fee back; reconcile | `retrievePayment`, `listPayments` |
| `payment:manage` | Refund a seller's own sale | `refundPayment` |

- `createAccountLink` needs no extra permission ("Requires an API key").
- **Only if the sandbox says so:** `plan:create`. The spec lists only `checkout_configuration:create` for
  `createCheckoutConfiguration`, but an inline variant creates a variant. An older docs page also listed
  `plan:create`. Add it only if the sandbox returns 403 on checkout creation.

**Do not tick** on the runtime key: any `payout:*` (withdraw, transfer, destinations, account update),
`payment:charge`, `company:update`, `company:update_child_fees`, `company:delete_child`, `company:suspend_child`,
`developer:manage_webhook`, `developer:manage_api_key`, `identity:*`, `member:*`, or a system role such as Owner or
Admin.

**Setup key** — name it "Meet Conroy setup — delete after use". It is used once by `tools/setup.mjs`, then deleted:

| Permission | Why | operationId |
|---|---|---|
| `company:basic:read` | Learn the platform `biz_` | `retrieveRequestingAccount` (`GET /accounts/me`) |
| `company:update_child_fees` | Read the fee schedule and set the 8% backstop markup | `retrieveAccountFees`, `updateAccountFees` |
| `developer:manage_webhook` | Create the webhook, list webhooks, send a test event | `createWebhook`, `listWebhooks`, `testWebhook` |
| `company:update` (only if the owner says yes to Q5 or Q10) | `subaccount_team_view_only`, `subaccount_notifications` | `updateAccountPreferences` |
| `payout:account:update` (only if the owner says yes to Q6) | `covers_subaccount_negative_balances` (cannot be undone by the owner) | `updateAccountPreferences` |

**What the setup script does** (it stops at the first failure and prints no secret):
1. `retrieveRequestingAccount` with the setup key against both hosts. The one that answers shows the environment.
   Print the `biz_` for `WHOP_PLATFORM_ACCOUNT_ID`.
2. `listPermissions(resource_id = biz_, actions = <runtime list + "do not tick" list>)` **with the runtime key**.
   Every runtime permission must be granted. Every "do not tick" permission must be absent. If
   `company:create_child` is missing, Platforms is not enabled for this account (Q1).
3. `retrieveAccountFees`. Print `subaccount_fee_mode` and the `child_markups.payments` row (`adjustable`, `maximum`).
4. If allowed: `updateAccountFees` with `{ "child_markups": { "payments": { "percentage": 8, "fixed": 0 } } }`. Read
   it back. Check that no `payment_methods` or `card_regions` row is `custom`.
5. `listWebhooks`. If none points at our URL: `createWebhook` with our URL, the event list from 6.4,
   `child_resource_events: true`, `api_version_date: "2026-12-09-3"`, title "Meet Conroy subaccounts". Show the
   secret once.
6. `testWebhook` with `{ "event": "payment.succeeded" }`. Expect our 200 (an `ignored`/`mismatch` outcome, since
   there is no matching order).
7. Remind the owner to delete the setup key.

---

## 14. Sandbox test plan (must pass before production)

Run against `https://sandbox-api.whop.com/api/v1` with sandbox keys. The sandbox takes **cards only** and cannot test
payouts.
1. The setup script passes. Then **delete the setup key**, and confirm webhooks still arrive (correction 10).
2. `Api-Version-Date: 2026-12-09-3` is accepted. (An unknown date returns 400. If so, re-check the shapes against SDK
   2.8.1's `2026-11-13-1` before changing the constant.)
3. Create a test seller (email and `external_id`). Repeat the call: the same `biz_` comes back. Open the onboarding
   link.
4. Products at US$9.00 and US$20.00 succeed. US$8.99 → 422 `price_below_minimum`.
5. Buy the US$20.00 product through `purchase_url` with `4242 4242 4242 4242`. Check:
   - `payment.succeeded` arrives and is verified;
   - the order is `paid` and the file downloads;
   - `listPayments` shows `application_fee.amount` = 1.6;
   - financial activity shows no `platform_markup_fee` for that payment.
6. The hidden inline variant is still buyable through `purchase_url`. (If not, drop `visibility` and re-test.)
7. Checkout creation works without `plan:create`. If 403, add it (section 13).
8. Declined card `4000 0000 0000 0002` → `payment.failed`. 3-D Secure card `5385 3083 6013 5181` (password
   `Checkout1!`) → `payment.requires_action`, then success.
9. A full refund, and a partial refund on a second sale. Record `application_fee.amount_refunded` for each. This
   answers Q3.
10. Replay one delivery: the state changes once. Send a tampered body: 401.
11. Same checkout Idempotency-Key twice: one order and one `ch_`.
12. Pause a product: its open checkout link stops working.

Then a production smoke test with the owner's own test seller: one real US$9.00 sale, the hosted pages, one real
payout, then a refund.

---

## 15. Open questions for the owner

The build cannot settle these. Defaults are what the server does until the owner answers.

1. **Is Platforms turned on for your Whop account?** It may still be invite-only. The permission check in section 13
   answers it: `company:create_child` is either granted or not.
2. **Which key is it, and please rotate it.** Is the key you have a sandbox or a production key, and does it belong
   to the platform account? The key pasted in chat must be replaced by two new keys with the lists in section 13.
3. **Is the 8% returned when a sale is refunded or lost in a dispute?** No Whop page says. The sandbox test (14.9)
   shows it, or ask Whop support.
4. **May we set the 8% backstop markup?** It depends on `adjustable` and `maximum` for your account. Default: set it
   if allowed.
5. **Sales made directly in Whop.** Should sellers' Whop teams be view-only (`subaccount_team_view_only`), so every
   sale starts in the app (and the US$9 minimum always holds)? We don't yet know if this also blocks the seller's
   own payout settings in Whop. Default: off.
6. **Negative balances.** Cover sellers' negative balances (`covers_subaccount_negative_balances`)? Once on, only
   Whop can turn it off. Who carries the loss when it is off is not stated. Default: off.
7. **Whop's branding and terms.** No written Whop rule for platforms was found. We never hide Whop's terms. Is that
   your wish too?
8. **Sellers who already use Whop.** We create a new subaccount from the seller's email. Can an existing Whop
   business be attached? Does a new seller get a whop.com login? Unknown. The app's "Connect Whop" wording should
   become "Set up selling with Whop".
9. **Buyer access after a refund or dispute.** Default: a full refund ends downloads; a partial refund keeps them;
   downloads pause during a dispute.
10. **Whop's emails.** Whop emails sellers (verification, payouts) and, with `send_customer_emails: true`, emails
    buyers their receipts. Keep both? Default: yes to both.
11. **Countries.** Which seller countries at launch? No official list was found; sanctioned countries are refused.
12. **Domains.** The production app origin (`APP_ORIGIN`) and the API's address. Both must be https.
13. **Highest price.** Is US$10,000 the right cap?
14. **Partial refunds.** Allow them in v1? Default: yes.
15. **Payout fees.** Who pays withdrawal fees, you (`covered_payout_fees`) or the seller? Default: the seller.
16. **Tax.** Keep sellers responsible (`tax_remitted_by: "none"`, Whop's default for subaccounts)? Default: yes, and
    tell sellers.
17. **When does your 8% become available?** No page says whether it waits for the payment's settlement or holds.
18. **Installed app behaviour.** Whop's hosted pages inside an installed iPhone app (standalone PWA) or in-app
    browsers are untested. They open as full pages; the sandbox and smoke tests will show any problem.
19. **Hosting.** Supabase is recommended (section 11). Please confirm.

---

## 16. Not in v1

- Embedded Whop Elements for verification, payouts or the payments table. These need tokens, and the runtime key
  would then need the payout scopes those tokens carry. Hosted pages avoid that.
- An owner earnings view (`listFinancialActivity`, `company:balance:read`) and the second, platform-level webhook.
- Promo codes, affiliates, invoices, subscriptions.
- MFA (`aal2`) for refunds and payout links. This comes with the PIN and passkey phase.
