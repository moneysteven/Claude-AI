# Meet Conroy server API (v1)

Version 1, 12 December 2026. The reasons behind these rules are in [DESIGN.md](DESIGN.md).

Payments, checkout, seller verification and payouts are provided by **Whop**. The app labels every one of these
features "by Whop". Whop's hosted pages show Whop's own branding and terms. The server never asks Whop to hide them.

---

## 1. Conventions

**Base URL.** `https://<api host>/v1`. On Supabase the function prefix is stripped (`BASE_PATH`), so
`https://<project>.supabase.co/functions/v1/api/v1/seller` reaches `/v1/seller`.

**Sign-in.** Every request sends `Authorization: Bearer <access token>`. The token is the one the app's sign-in
(Supabase Auth) issued. Exceptions: `GET /v1/health`, the Whop webhook, and the scheduler's tick.
- The token must live at most one hour (Supabase's default), must not belong to an anonymous Supabase user, and must
  carry its `session_id`. The server checks on every request that this session still exists (not signed out or
  revoked) and that the user is not banned or deleted. Otherwise 401.
- **Recent sign-in for money and permissions.** `POST /v1/seller/onboarding-link`, `POST /v1/seller/payouts-link`
  and `POST /v1/sales/{saleId}/refund` need MFA (`aal2`) or a sign-in within the last 10 minutes (a token refresh
  does not count). Otherwise **403 `reauth_required`**: ask the person to sign in again, then retry.

**Bodies.**
- JSON only, with `Content-Type: application/json`, at most 16 KB.
- **Unknown fields are refused** with 400. Never send a fee, a total, a Whop ID or a URL. The server works those out.
- A POST with nothing to send uses an empty body or `{}`.

**Money.** Integer US cents, in fields that end in `Cents`. `currency` is always `"usd"`.
- `feeCents` is always 3% of `priceCents`, rounded to the nearest cent, half up (2000 → 60, 950 → 29). The owner set
  3% on 17 December 2026; it was 8%.
- `sellerGetsBeforeWhopFeeCents = priceCents − feeCents`. Whop's own processing fee, 2.7% + US$0.30 per payment, comes
  off after that and is not in this figure (Whop sets it and can change it). The app words it "before Whop's
  processing fee".

**IDs.** Our IDs are UUIDs. Whop IDs never go into a request. One appears in a response
(`checkoutConfigurationId`) so the app can mount Whop's embedded checkout.

**Times.** ISO 8601, UTC.

**Lists.** `?limit=` 1–50 (default 20) and `?cursor=` (opaque). The response has `nextCursor`, which is `null` at the
end. Unknown query parameters give 400.

**Idempotency-Key.** Where an endpoint says *required*, send `Idempotency-Key: <16–128 characters of A–Z a–z 0–9 _ ->`
(a UUID is fine). Make one key per user action and reuse it on retries of that action.
- Same key and same body → you get the first response again.
- Same key and a different body → 422 `idempotency_key_reused`.
- Still running → 409 `request_in_progress`.
- Keys last 24 hours. A key reused after that for something else (another product, another sale) never brings back
  the old order or refund; reusing it for the same thing once the old order has expired gives 422
  `idempotency_key_reused`. Make a new key per action and this never happens.

**Response headers.** Every response carries `X-Request-Id` and the security headers listed in DESIGN.md §9.5. A 429
carries `Retry-After` (seconds).

**CORS.** Only the app's own origin (`APP_ORIGIN`) is allowed. Methods `GET, POST, PATCH, OPTIONS`. Headers
`Authorization, Content-Type, Idempotency-Key`. No cookies.

**Not yours = not found.** A product, order or sale that belongs to someone else gives 404, exactly like one that
does not exist.

### 1.1 Errors

Every error has the same shape:

```json
{ "error": { "code": "price_below_minimum", "message": "The lowest price is US$9.00.", "requestId": "6f1c…" } }
```

A 400 `invalid_request` may also list fields. It never echoes what you sent:

```json
{ "error": { "code": "invalid_request", "message": "Some details are missing or not quite right.",
             "fields": [ { "field": "title", "rule": "length_1_to_80" } ], "requestId": "…" } }
```

| HTTP | `code` | Message (calm, short) |
|---|---|---|
| 400 | `invalid_request` | Some details are missing or not quite right. |
| 400 | `idempotency_key_required` | Please try again. |
| 401 | `unauthenticated` | Please sign in again. |
| 403 | `email_not_confirmed` | Please confirm your email first. |
| 403 | `reauth_required` | For your safety, please sign in again to continue. |
| 403 | `forbidden` | You can't do that from here. |
| 404 | `not_found` | We couldn't find that. |
| 405 | `method_not_allowed` | That isn't supported. |
| 409 | `seller_not_ready` | Set up selling with Whop first. |
| 409 | `seller_conflict` | This email is already linked to another seller. Please contact support. |
| 409 | `product_paused` | This product is paused right now. |
| 409 | `product_not_ready` | This product needs its file before it can be sold. |
| 409 | `cannot_buy_own_product` | You can't buy your own product. |
| 409 | `already_owned` | You already have this. You'll find it in Purchases. |
| 409 | `download_locked` | This unlocks after Whop confirms your payment. |
| 409 | `download_unavailable` | This download is no longer available. |
| 409 | `refund_not_possible` | Whop can't refund this sale. |
| 409 | `refund_in_progress` | A refund for this sale is already on its way. |
| 409 | `request_in_progress` | That's still being processed. Please wait a moment. |
| 413 | `payload_too_large` | That's too large to send. |
| 415 | `unsupported_media_type` | Please send JSON. |
| 422 | `price_below_minimum` | The lowest price is US$9.00. |
| 422 | `price_above_maximum` | The highest price is US$10,000.00. |
| 422 | `refund_amount_too_high` | That's more than is left to refund. |
| 422 | `idempotency_key_reused` | Please try again. |
| 429 | `rate_limited` | Too many tries. Please wait a moment. |
| 500 | `internal_error` | Something went wrong on our side. Please try again. |
| 502 | `upstream_rejected` | We couldn't set this up with Whop. Please try again later. |
| 503 | `upstream_unavailable` | Whop isn't answering right now. Please try again in a minute. |
| 503 | `service_unavailable` | Please try again in a minute. |

### 1.2 States and the app's words

The server returns state codes. The app owns the words and their translations. Suggested English:

| Order / sale `status` | App copy |
|---|---|
| `created` | Checkout open |
| `waiting` | Waiting for Whop to confirm |
| `paid` | Paid · confirmed by Whop |
| `partly_refunded` | Partly refunded · by Whop |
| `refunded` | Refunded · by Whop |
| `disputed` | Disputed · Whop is reviewing |
| `dispute_lost` | Dispute closed · returned to the buyer |
| `failed` | Payment didn't go through |
| `expired` | Checkout link expired |

| Seller `state` | App copy |
|---|---|
| `not_set_up` | Set up selling with Whop |
| `not_started` | Verify your identity with Whop |
| `in_progress` | Whop is checking your details |
| `needs_action` | Whop needs more information |
| `verified` | Verified by Whop |
| `rejected` | Whop couldn't verify you |
| `disconnected` | Your Whop seller account is closed |

### 1.3 App pages the server links to

These must be real https paths on the app's host (not `#hash` routes), each opening the right screen in the app:

| Path | Opened by | What the app does |
|---|---|---|
| `/whop/return?order=<orderId>` | Whop, after checkout. Whop may add `payment=` and `status=`. | Show "Waiting for Whop to confirm" and poll `GET /v1/orders/{orderId}`. Never unlock from this visit. |
| `/whop/onboarding-return` | Whop's verification page | Call `GET /v1/seller`. Arriving here does not mean verified. |
| `/whop/onboarding-refresh` | Whop, when a link expired | Call `POST /v1/seller/onboarding-link` again and open the new URL. |
| `/whop/payouts-return` | Whop's payouts portal | Call `GET /v1/seller`. |
| `/whop/payouts-refresh` | Whop, when a link expired | Call `POST /v1/seller/payouts-link` again. |

---

## 2. Endpoint index

| Method and path | Who | Idempotency-Key | Whop calls (operationId) |
|---|---|---|---|
| `GET /v1/health` | anyone | — | none |
| `POST /v1/seller` | signed-in user | required | `createAccount` (first time only), `retrieveAccount`, `listAccounts` (only after Whop's 409) |
| `GET /v1/seller` | signed-in user | — | `retrieveAccount` |
| `POST /v1/seller/onboarding-link` | seller, recent sign-in or MFA | — | `createAccountLink` |
| `POST /v1/seller/payouts-link` | seller, recent sign-in or MFA | — | `createAccountLink` |
| `GET /v1/products` | seller | — | none |
| `POST /v1/products` | seller | required | `createProduct` |
| `PATCH /v1/products/{productId}` | the product's seller | — | `updateProduct` (title or description only), `deleteCheckoutConfiguration` (each open link, on a price change) |
| `POST /v1/products/{productId}/pause` | the product's seller | — | `deleteCheckoutConfiguration` (each open link) |
| `POST /v1/products/{productId}/resume` | the product's seller | — | none |
| `POST /v1/products/{productId}/file-upload-url` | the product's seller | — | none (file storage) |
| `POST /v1/products/{productId}/file-confirm` | the product's seller | — | none (file storage) |
| `POST /v1/products/{productId}/file-download` | the product's seller | — | none (file storage) |
| `POST /v1/checkouts` | signed-in buyer | required | `createCheckoutConfiguration` (`deleteCheckoutConfiguration` if Whop's answer is refused) |
| `GET /v1/orders/{orderId}` | the order's buyer | — | none |
| `POST /v1/orders/{orderId}/download` | the order's buyer | — | none (file storage) |
| `GET /v1/sales` | seller | — | none |
| `POST /v1/sales/{saleId}/refund` | the sale's seller, recent sign-in or MFA | required | `retrievePayment`, `refundPayment` |
| `POST /v1/webhooks/whop` | Whop (signed) | — | `retrievePayment`, `listPayments`, `retrieveAccount`, `refundPayment` (a duplicate payment only) |
| `POST /v1/internal/tick` | the scheduler | — | `deleteCheckoutConfiguration`, `listPayments`, `retrievePayment` |

"Seller" means a signed-in user who has a Whop subaccount in our records. Otherwise the answer is 409
`seller_not_ready`.

---

## 3. Health

### `GET /v1/health`

- **Auth:** none. **Rate limit:** per IP.
- **200:** `{ "status": "ok" }`. No version, host or dependency details.

---

## 4. Seller (Whop subaccount)

### The seller object

```json
{
  "seller": {
    "state": "needs_action",
    "canAcceptPayments": true,
    "canWithdraw": false,
    "requiredActions": [
      { "action": "verify_identity", "status": "required",
        "title": "Complete your identity verification",
        "description": "Complete verification to withdraw your earnings." }
    ],
    "checkedAt": "2026-12-12T18:00:00Z"
  }
}
```

How the server fills it from `retrieveAccount` (`GET /accounts/{biz}`):
- `state`, from `verification.individual` / `verification.business` and `required_actions`, first match wins:
  - either one `approved` → `verified`;
  - either one `rejected` → `rejected`;
  - a required action with `status: "required"` → `needs_action`;
  - either one `pending` or `manual_review` → `in_progress`;
  - otherwise → `not_started`.
- Our record says `disconnected` (after `account.deleted`) → `disconnected`. No subaccount yet → `not_set_up`, with
  no Whop call.
- `canAcceptPayments`: `capabilities.accept_card_payments == "active"` and `status != "suspended"`.
- `canWithdraw`: `capabilities.standard_payout == "active"`.
- `requiredActions`: `action` (an unknown value becomes `"other"`), `status`, `title`, `description`. Whop's `cta`
  link is **not** passed on. The app uses the onboarding and payouts links below instead.

### `POST /v1/seller` — set up selling with Whop

Creates the seller's Whop subaccount the first time. After that it just returns the status.

- **Auth:** signed-in user whose email is confirmed. The email comes from our records, never from the request.
- **Idempotency-Key:** required. **Rate limit:** 5 per hour.
- **Body:**

| Field | Type | Rules |
|---|---|---|
| `consent` | boolean | Required. Must be `true`: the person agreed that their email and country go to Whop. Recorded in the audit log. |
| `country` | string | Optional. Two capital letters (ISO 3166-1 alpha-2), e.g. `"JM"`. Whop defaults to the platform's country. |
| `displayName` | string | Optional. 1–80 characters. Sent to Whop as the account `title`. Default `"Meet Conroy seller"`. |

- **201** (just created) or **200** (already existed): the seller object.
- **Whop calls:**
  - `createAccount` — `POST /accounts`, scope `company:create_child`, `Idempotency-Key: mc:seller:v1:<userId>`.
    Body `{ email, title, external_id: <userId>, metadata: { mc_user_id }, country?, send_customer_emails: true }`.
    Never `reassign_external_id`, never a parent field.
  - The response must have `parent_account.id == WHOP_PLATFORM_ACCOUNT_ID`, and `external_id` and
    `metadata.mc_user_id` equal to the caller's user ID. Otherwise 502 `upstream_rejected` and nothing is stored.
  - Then `retrieveAccount` for the status.
  - On Whop's 409 for a different email: `listAccounts` — `GET /accounts?external_id=<userId>`, scope
    `company:balance:read`. Exactly one subaccount that is the caller's own is linked (200).
- **One at a time:** while one set-up request for this user is talking to Whop, another (even with a different
  Idempotency-Key, such as a double tap) gets 409 `request_in_progress` and should simply retry a moment later.
- **Errors:** 400 `invalid_request`, 401, 403 `email_not_confirmed`, 409 `seller_conflict` (Whop's 409: same
  `external_id`, different email, and no subaccount of this user's could be found; retrying later runs the same
  recovery), 409 `request_in_progress` (another set-up request is running, or Whop is still processing the first),
  422 `idempotency_key_reused`, 429, 502, 503.

### `GET /v1/seller` — seller status

- **Auth:** signed-in user. **Rate limit:** 60 per minute.
- **200:** the seller object, read live from Whop. The result is also saved as the seller's cached state.
- **Whop call:** `retrieveAccount` — `GET /accounts/{biz}`, scope `company:balance:read`. `capabilities` and
  `required_actions` are only filled in for that scope. The account must still be the caller's own subaccount of our
  platform (502 `upstream_rejected` otherwise).
- **Errors:** 401, 429, 502, 503.

### `POST /v1/seller/onboarding-link` — open Whop's verification page

- **Auth:** seller, signed in within the last 10 minutes or with MFA. **Body:** empty. **Rate limit:** 20 per hour.
- **200:** `{ "url": "https://whop.com/…", "expiresAt": "2026-12-12T18:05:00Z" }`
- **Rules:**
  - A new link every time. The server never stores it.
  - Open it as a full page (top-level navigation), not in a frame.
  - The URL is checked to be https on a Whop host before it is returned.
- **Whop call:** `createAccountLink` — `POST /account_links`. All four fields are required:
  `{ account_id: <biz from our records>, use_case: "account_onboarding", return_url: "<APP_ORIGIN>/whop/onboarding-return", refresh_url: "<APP_ORIGIN>/whop/onboarding-refresh" }`.
  No scope beyond an API key.
- **Errors:** 401, 403 `reauth_required`, 409 `seller_not_ready`, 429, 502, 503.

### `POST /v1/seller/payouts-link` — open Whop's payouts portal

Same as above, with `use_case: "payouts_portal"`, `return_url: "<APP_ORIGIN>/whop/payouts-return"` and
`refresh_url: "<APP_ORIGIN>/whop/payouts-refresh"`. Withdrawals happen on Whop's page. Our server never moves money.
It needs the same recent sign-in (403 `reauth_required` otherwise).

---

## 5. Products

### The product object

```json
{
  "product": {
    "id": "0b7c…uuid",
    "title": "Braid care basics",
    "description": "A 12-page guide…",
    "priceCents": 2000,
    "feeCents": 60,
    "sellerGetsBeforeWhopFeeCents": 1940,
    "currency": "usd",
    "status": "active",
    "hasFile": true,
    "createdAt": "2026-12-12T18:00:00Z",
    "updatedAt": "2026-12-12T18:00:00Z"
  }
}
```

Prices are one-time payments only. There are no subscriptions and no trial periods.

### `GET /v1/products` — your products

- **Auth:** seller. **Query:** `status` = `active` | `paused` | `all` (default `all`), `limit`, `cursor`.
- **200:** `{ "products": [ …product… ], "nextCursor": null }`
- **Whop calls:** none.

### `POST /v1/products` — add a product

- **Auth:** seller. **Idempotency-Key:** required. **Rate limit:** 60 per hour.
- **Body:**

| Field | Type | Rules |
|---|---|---|
| `title` | string | Required. 1–80 characters. |
| `description` | string | Optional. 0–1,500 characters. Newlines allowed. |
| `priceCents` | integer | Required. 900–1,000,000. Below 900 → 422 `price_below_minimum`. |

- **201:** the product object. `status` is `active`, but checkouts are refused until a file is attached
  (`hasFile: true`).
- **Whop call:** `createProduct` — `POST /products`, scope `access_pass:create`,
  `Idempotency-Key: mc:product:v1:<productId>`. Body `{ account_id: <biz>, title, description }`. No price is sent
  here: the price goes to Whop on each checkout.
- **Errors:** 400, 401, 409 `seller_not_ready`, 409 `request_in_progress`, 422 `price_below_minimum`,
  422 `price_above_maximum`, 422 `idempotency_key_reused`, 429, 502, 503.

### `PATCH /v1/products/{productId}` — edit a product

- **Auth:** the product's seller. **Body:** at least one of `title`, `description`, `priceCents` (same rules as
  above).
- **200:** the product object.
- A price change applies to new checkouts only. Every open, unpaid checkout link at the old price is deleted at once
  (as on pause), so the next tap makes a link at the new price.
- **Whop calls:** `updateProduct` — `PATCH /products/{prod}`, scope `access_pass:update`, only when `title` or
  `description` changed; `deleteCheckoutConfiguration` once per open link when `priceCents` changed.
- **Errors:** 400, 401, 404, 422 `price_below_minimum`, 422 `price_above_maximum`, 429, 502, 503.

### `POST /v1/products/{productId}/pause`

- **Auth:** the product's seller. **Body:** empty.
- **200:** the product object with `status: "paused"`. Pausing a paused product changes nothing.
- New checkouts are refused (409 `product_paused`). Every open, unpaid checkout link for the product is deleted.
- Buyers who already paid keep their downloads.
- **Whop call:** `deleteCheckoutConfiguration` — `DELETE /checkout_configurations/{ch}`, scope
  `checkout_configuration:delete`, once per open link. A 404 from Whop counts as done.
- **Errors:** 401, 404, 429, 503.

### `POST /v1/products/{productId}/resume`

- **Auth:** the product's seller. **Body:** empty. **200:** the product object with `status: "active"`.
- **Whop calls:** none.

### `POST /v1/products/{productId}/file-upload-url` — get a place to upload the file

- **Auth:** the product's seller. **Rate limit:** 20 per hour.
- **Body:**
  - `contentType`: one of `application/pdf`, `application/epub+zip`, `application/zip`, `audio/mpeg`, `video/mp4`,
    `image/png`, `image/jpeg`;
  - `sizeBytes`: an integer from 1 to 209,715,200 (200 MB).
- **200:** `{ "uploadUrl": "https://…", "expiresAt": "…", "maxBytes": 209715200 }`
- The file goes to a **private** bucket under a server-made name. Upload with a plain PUT to `uploadUrl`, then call
  `file-confirm`.
- **Errors:** 400, 401, 404, 409 `seller_not_ready` (no Whop account, or it was removed), 429, 503.

### `POST /v1/products/{productId}/file-confirm`

- **Auth:** the product's seller. **Body:** empty.
- **200:** the product object with `hasFile: true`, once the server has checked the upload exists.
- **Errors:** 404, 409 `product_not_ready` (nothing uploaded yet), 409 `seller_not_ready`.

### `POST /v1/products/{productId}/file-download` — the seller's own copy

- **Auth:** the product's seller. Sellers can always download their own files, even after their Whop account was
  removed.
- **200:** `{ "url": "https://…", "expiresAt": "…" }`. The link works for 60 seconds.

---

## 6. Buying

### `POST /v1/checkouts` — create a checkout link with the 3% fee

- **Auth:** signed-in buyer. **Idempotency-Key:** required. **Rate limit:** 20 per 10 minutes.
- **Body:** `{ "productId": "<uuid>" }`. Nothing else is accepted: no price, fee, quantity or URL.
- **201:**

```json
{
  "orderId": "5d1e…uuid",
  "checkoutConfigurationId": "ch_…",
  "purchaseUrl": "https://whop.com/checkout/…",
  "priceCents": 2000,
  "currency": "usd",
  "expiresAt": "2026-12-13T18:00:00Z"
}
```

- If this buyer already has an open order for this product at the same price, made in the last hour, that order is
  returned with **200** instead of a new one.
- The order belongs to this product only: the order ID is derived from the buyer, the Idempotency-Key and the
  product.
- The app either redirects to `purchaseUrl` or mounts Whop's embedded checkout with `checkoutConfigurationId` (no
  token is needed). Either way it then shows "Waiting for Whop to confirm".
- **Whop call:** `createCheckoutConfiguration` — `POST /checkout_configurations`, scope
  `checkout_configuration:create`, `Idempotency-Key: mc:checkout:v1:<orderId>`:

```json
{
  "account_id": "<seller biz_, from our records>",
  "mode": "payment",
  "variant": {
    "force_create_new_plan": true,
    "currency": "usd",
    "billing_type": "one_time",
    "initial_price": 20,
    "application_fee_amount": 0.6,
    "product_id": "<prod_, from our records>",
    "title": "<product title>",
    "visibility": "hidden",
    "unlimited_stock": true
  },
  "redirect_url": "<APP_ORIGIN>/whop/return?order=<orderId>",
  "metadata": { "mc_order_id": "<orderId>", "mc_product_id": "<productId>" }
}
```

  `initial_price` and `application_fee_amount` are in dollars, as Whop expects ("5.00 means $5.00 for USD"). They are
  converted from the order's cents at this boundary only. The answer's `variant` must be exactly this (one-time, this
  price, no trial, no renewal price, `buy_now`, hidden); otherwise the configuration is deleted and the buyer gets
  502 `upstream_rejected`.
- **Errors:** 400, 401, 404 `not_found`, 409 `product_paused`, 409 `product_not_ready`, 409 `cannot_buy_own_product`,
  409 `already_owned`, 409 `seller_not_ready` (the seller is disconnected or cannot take payments),
  409 `request_in_progress` (also when the seller changed the price while the link was being made: tap again),
  422 `idempotency_key_reused` (the key was used before for an order that is no longer open), 429, 502, 503.

### `GET /v1/orders/{orderId}` — order status for the buyer

- **Auth:** the order's buyer. **Rate limit:** 120 per minute (the return page polls this).
- **200:**

```json
{
  "order": {
    "id": "5d1e…uuid",
    "productId": "0b7c…uuid",
    "productTitle": "Braid care basics",
    "status": "paid",
    "priceCents": 2000,
    "currency": "usd",
    "paidAt": "2026-12-12T18:03:10Z",
    "canDownload": true
  }
}
```

- The status comes from our records. Only verified Whop webhooks change them. Nothing the app sends can.
- **Whop calls:** none.
- **Errors:** 401, 404, 429.

### `POST /v1/orders/{orderId}/download` — download a bought file

- **Auth:** the order's buyer. **Body:** empty. **Rate limit:** 30 per 10 minutes.
- **200:** `{ "url": "https://…", "expiresAt": "…" }`. The link works for 60 seconds. Ask again for a new one.
- Works only while the order's entitlement is active:
  - granted by a verified `payment.succeeded`;
  - paused during a dispute;
  - ended by a full refund or a lost dispute.
- **Errors:** 401, 404, 409 `download_locked` (not confirmed yet, or paused), 409 `download_unavailable` (refunded or
  dispute lost), 429.

---

## 7. Sales and refunds

### `GET /v1/sales` — your sales

- **Auth:** seller. **Query:** `status` = `paid` | `waiting` | `refunded` | `disputed` | `all` (default `all`; it
  leaves out `created`, `expired` and `failed`), `limit`, `cursor`.
- **200:**

```json
{
  "sales": [
    {
      "saleId": "5d1e…uuid",
      "source": "app",
      "productId": "0b7c…uuid",
      "productTitle": "Braid care basics",
      "priceCents": 2000,
      "feeCents": 60,
      "sellerGetsBeforeWhopFeeCents": 1940,
      "refundedCents": 0,
      "status": "paid",
      "createdAt": "2026-12-18T18:00:00Z",
      "paidAt": "2026-12-18T18:03:10Z",
      "canRefund": true
    },
    {
      "saleId": "pay_…",
      "source": "whop",
      "productId": null,
      "productTitle": null,
      "priceCents": 1500,
      "feeCents": null,
      "sellerGetsBeforeWhopFeeCents": null,
      "refundedCents": 0,
      "status": "paid",
      "createdAt": "…",
      "paidAt": "…",
      "canRefund": false
    }
  ],
  "nextCursor": null
}
```

- `source: "app"` is a sale made through Meet Conroy. `source: "whop"` is a sale the seller made directly in Whop.
  For those, the 3% comes from the platform markup, so its exact cents are Whop's (`feeCents: null`).
- `feeCents` is the fee that sale was charged, as saved on the order: 3% since 17 December 2026, 8% for a sale made
  before then. `sellerGetsBeforeWhopFeeCents` is `priceCents - feeCents`.
- Read from our records, which the webhooks keep current. No Whop call at request time.
- **Errors:** 400, 401, 409 `seller_not_ready`, 429.

### `POST /v1/sales/{saleId}/refund` — refund one of your sales

- **Auth:** the sale's seller only, signed in within the last 10 minutes or with MFA (403 `reauth_required`
  otherwise). A buyer, or another seller, gets 404.
- **Idempotency-Key:** required. **Rate limit:** 10 per hour.
- **Body:** `{ "amountCents": 500 }` for a partial refund, or `{}` to refund everything that is left.
  `amountCents` is an integer of at least 1.
- **202:**

```json
{ "refund": { "id": "9a0f…uuid", "saleId": "5d1e…uuid", "amountCents": null, "status": "requested" } }
```

  The final result arrives from Whop by webhook. `GET /v1/sales` then shows `refunded` or `partly_refunded`. Whop
  emails the buyer.
- **Server checks before calling Whop:**
  - the sale is an app sale of this seller;
  - the re-read payment's `account_id` is the seller's `biz_`;
  - `refundable` is true and the payment is not disputed;
  - `amountCents` ≤ what is left;
  - no other refund for this sale is still on its way (one at a time, whatever the Idempotency-Key);
  - the seller's Whop account was not removed.
- **Whop calls:**
  - `retrievePayment` — `GET /payments/{pay}`, scope `payment:basic:read`;
  - `refundPayment` — `POST /payments/{pay}/refund`, scope `payment:manage`,
    `Idempotency-Key: mc:refund:v1:<refundId>`. Body `{ partial_amount?: <dollars>, metadata: { mc_refund_id, mc_order_id } }`.
    `partial_amount` is left out for a full refund.
- **Errors:** 400, 401, 403 `reauth_required`, 404, 409 `refund_not_possible` (not refundable, disputed, already
  fully refunded, or a `source: "whop"` sale — refund those in Whop), 409 `refund_in_progress` (another refund for
  this sale is still on its way: wait for it), 409 `seller_not_ready` (the seller's Whop account was removed),
  409 `request_in_progress`, 422 `refund_amount_too_high`, 422 `idempotency_key_reused` (the key was used for another
  sale), 429, 502, 503.

---

## 8. Whop webhook

### `POST /v1/webhooks/whop`

- **Caller:** Whop only. There is no user sign-in. The signature is the check. No CORS headers.
- **Headers read:** `webhook-id`, `webhook-timestamp`, `webhook-signature`. Body at most 256 KB, read as raw bytes.
- **Verification:** Standard Webhooks.
  - HMAC-SHA256 over `"<id>.<timestamp>."` plus the raw body bytes.
  - The key is the UTF-8 bytes of the whole `ws_…` secret.
  - Only `v1,<base64>` entries count, compared in constant time.
  - The timestamp must be within ±300 seconds.
  - The signature is checked before any IP limit: a correctly signed delivery is never blocked by IP. Only posts
    whose signature failed count towards the per-IP block (30 in 10 minutes block that IP's unsigned posts for
    15 minutes, 429).
  - Details in DESIGN.md §6.2.
- **Answers:**

| HTTP | When | Whop then |
|---|---|---|
| 200 `{"ok":true}` | Applied, already processed, ignored type, or a mismatch that was recorded | Stops |
| 401 (generic body) | Missing headers, bad signature, timestamp out of range | Retries. Retrying cannot help. |
| 413 | Body over 256 KB | Retries |
| 429 | An unsigned post from an IP that sent too many bad signatures | Retries |
| 503 | Our Whop re-read or database failed; or a `payment.succeeded` whose re-read does not show `paid` yet; or the re-read was older than one already applied; or the automatic refund of a duplicate payment failed. Nothing was recorded. | Retries later (same `webhook-id`) |

- **Events** (subscribed by the setup script, on the platform account with `child_resource_events: true`):
  `payment.created`, `payment.pending`, `payment.requires_action`, `payment.succeeded`, `payment.failed`,
  `payment.canceled`, `refund.created`, `refund.updated`, `dispute.created`, `dispute.updated`,
  `dispute_alert.created`, `account.updated`, `account.deleted`, `verification.succeeded`, `identity_profile.updated`,
  `identity_profile.approved`, `identity_profile.rejected`, `identity_profile.needs_action`,
  `payout_account.status_updated`. What each one changes is in DESIGN.md §6.4.
- **Whop calls:**
  - `retrievePayment` — the re-read before any state change;
  - `refundPayment` — only to refund, in full, a second paid payment for an order that is already paid
    (`Idempotency-Key: mc:refund-dup:v1:<payId>`, metadata `{ mc_order_id, mc_reason: "duplicate_payment" }`);
  - `listPayments` with `query = pay_…` — to read back `application_fee.amount` after a paid order;
  - `retrieveAccount` — for account and verification events.
  - All have a 3-second timeout and no retries on this path.

---

## 9. Scheduler

### `POST /v1/internal/tick`

- **Caller:** the host's scheduler, every 10 minutes. `Authorization: Bearer <CRON_SECRET>`, compared in constant
  time. On Supabase it is served only by the `internal-tick` function
  (`https://<project-ref>.supabase.co/functions/v1/internal-tick/v1/internal/tick`), never by `api`. Not routed at all
  on Cloudflare, where the cron calls the Worker's `scheduled` handler directly.
- **Work:**
  - expire open orders past `expiresAt` and delete their checkout links (`deleteCheckoutConfiguration`);
  - reconcile `created` and `waiting` orders older than 15 minutes (`listPayments`, then `retrievePayment`);
  - re-run failed fee checks.
- **200:** `{ "ok": true, "expired": 3, "reconciled": 1 }`
- **Errors:** 401 (wrong or missing secret), 503.

---

## 10. Whop calls by operation (pinned spec, `Api-Version-Date: 2026-12-09-3`)

| operationId | Method and path | Scope | Our endpoints | Whop Idempotency-Key |
|---|---|---|---|---|
| `createAccount` | `POST /accounts` | `company:create_child` | `POST /v1/seller` | `mc:seller:v1:<userId>` |
| `retrieveAccount` | `GET /accounts/{id}` | `company:balance:read` | `GET /v1/seller`, `POST /v1/seller`, webhook | — |
| `listAccounts` | `GET /accounts?external_id=<userId>&first=2` | `company:balance:read` | `POST /v1/seller` (recovery after Whop's 409) | — |
| `createAccountLink` | `POST /account_links` | API key only | onboarding and payouts links | `mc:link:v1:<uuid>` |
| `createProduct` | `POST /products` | `access_pass:create` | `POST /v1/products` | `mc:product:v1:<productId>` |
| `updateProduct` | `PATCH /products/{id}` | `access_pass:update` | `PATCH /v1/products/{id}` | `mc:product-update:v1:<uuid>` |
| `createCheckoutConfiguration` | `POST /checkout_configurations` | `checkout_configuration:create` | `POST /v1/checkouts` | `mc:checkout:v1:<orderId>` |
| `deleteCheckoutConfiguration` | `DELETE /checkout_configurations/{id}` | `checkout_configuration:delete` | pause, price change, tick, a refused checkout answer | `mc:checkout-delete:v1:<uuid>` |
| `retrievePayment` | `GET /payments/{id}` | `payment:basic:read` | refunds, webhook, tick | — |
| `listPayments` | `GET /payments` | `payment:basic:read` | webhook (fee read-back), tick | — |
| `refundPayment` | `POST /payments/{id}/refund` | `payment:manage` | `POST /v1/sales/{id}/refund`; webhook (duplicate payment) | `mc:refund:v1:<refundId>`; `mc:refund-dup:v1:<payId>` |

Every Whop call sends `Authorization: Bearer <WHOP_API_KEY>` and `Api-Version-Date: 2026-12-09-3`, and goes only to
`https://api.whop.com/api/v1` or `https://sandbox-api.whop.com/api/v1`, chosen by `WHOP_ENV`.
