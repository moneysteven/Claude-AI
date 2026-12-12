# Meet Conroy and Whop: architecture brief

Draft for the build team, 12 December 2026.

Two rules never change:
- Meet Conroy's platform fee is 8% of the price.
- The minimum product price is US$9.00.

Every fact below has its source URL after it. "Unclear" means no official page confirmed it, so a safe default is given instead.

## 0. Sources, versions and confidence

- The research session could not open docs.whop.com, whop.com or whop.mintlify.app. Facts from those sites come from search-engine snippets only, so they are marked "likely" or "unclear".
- Confirmed facts come from Whop's own published code:
  - the TypeScript SDK repo (GitHub main, built 12 Dec 2026);
  - the npm package @whop/sdk 2.8.1;
  - the pinned OpenAPI copy in whopio/whop-mcp-server (12 Dec 2026);
  - Whop's skills repo (whop-platforms v0.5.0, 13 Nov 2026);
  - @whop/elements 1.10.0 (10 Nov 2026).
- **Use @whop/sdk 2.8.1.** It is npm "latest" and sends `Api-Version-Date: 2026-11-13-1`. Version 2.9.0 is only on GitHub. It returns 404 on npm, so `npm install @whop/sdk@2.9.0` fails. (https://registry.npmjs.org/@whop/sdk)
- 2.8.1 has every method this brief uses: `accounts.create`, `accounts.fees.retrieve/update`, `accountLinks.create`, `accessTokens.create`, `checkoutConfigurations.create` (with `application_fee_amount` on the inline variant), `webhooks.create`, and `payments.list` with `include_subaccounts`. (https://registry.npmjs.org/@whop/sdk)
- Most field details were read on GitHub main. If a 2.8.1 type is missing a field, check the 2.8.1 `reference.md` before widening a type.
- Raw HTTP calls (not through the SDK) must send `Api-Version-Date: 2026-11-13-1`. Without it, Whop answers in the old 2025-01-01 shapes: `plan`/`company_id` instead of `variant`/`account_id`. (https://github.com/whopio/skills/blob/main/skills/whop-api/references/versioning.md)
- Whop renamed several things recently. Ignore blog posts that use the old names:
  - companies are now accounts (IDs start `biz_`);
  - plans are now variants (IDs still start `plan_`);
  - "connected accounts" are now "subaccounts" (from API version 2026-11-03-1);
  - `company_id` is now `account_id`.
  (https://raw.githubusercontent.com/whopio/skills/main/skills/whop-migrate/references/legacy-map.md)
- Base URLs:
  - production: `https://api.whop.com/api/v1`
  - sandbox: `https://sandbox-api.whop.com/api/v1`
  - auth header: `Authorization: Bearer <key>`
  (https://github.com/whopio/whopsdk-typescript/blob/main/src/environments.ts)

## 1. How Whop platforms work, in five lines

1. The owner's Whop business is the platform (parent) account, with an ID `biz_...`. Its Account API key works on the platform and on every subaccount. (https://github.com/whopio/skills/blob/main/skills/whop-api/references/credentials.md)
2. Each Meet Conroy seller gets a subaccount. Our server creates it with `POST /accounts` and the platform key. No parent field is sent, because the key implies the parent. (https://github.com/whopio/whopsdk-typescript/blob/main/src/api/resources/accounts/client/requests/CreateAccountsRequest.ts)
3. To act for a seller, our server passes the seller's `account_id` (`biz_...`) on normal endpoints. There is no "act as" header. (https://github.com/whopio/whopsdk-typescript/blob/main/reference.md)
4. A buyer pays on a checkout created on the seller's subaccount (a "direct charge"):
   - Whop is merchant of record.
   - The seller pays Whop's fees and owns refunds and disputes.
   - Meet Conroy's cut rides on the checkout as `application_fee_amount`.
   (https://github.com/whopio/skills/blob/main/skills/whop-platforms/references/collect-payments.md, https://github.com/whopio/whopsdk-typescript/blob/main/src/api/types/Account.ts)
5. Sellers verify their identity and withdraw money in one of two ways:
   - Whop-hosted pages, reached through "account links";
   - embedded Whop Elements, using short-lived tokens that our server mints.
   The browser never sees the API key. (https://github.com/whopio/skills/blob/main/skills/whop-platforms/references/elements.md)

**Unclear: is the Platforms feature open to everyone?** An older docs page says it is invite-only and tells you to contact sales@whop.com (https://whop.mintlify.app/supported-business-models/platforms). Current guides describe self-serve: create an Account API key, then call `POST /accounts` (https://docs.whop.com/developer/platforms/enroll-connected-accounts). **Safe default:** run the read-only permission check in section 8 before building anything that depends on it.

## 2. Money flow for one US$20 sale

| Step | Amount | Notes |
|---|---|---|
| Buyer pays | US$20.00 | Charged on the seller's subaccount. Whop is merchant of record and the buyer's card statement starts `WHOP*`. (https://github.com/whopio/whopsdk-typescript/blob/main/src/api/types/Account.ts) |
| Meet Conroy's 8% | −US$1.60 | `application_fee_amount: 1.60`. Paid to the owner's platform account "alongside other processing fees". (https://raw.githubusercontent.com/whopio/whopsdk-typescript/main/src/api/resources/checkoutConfigurations/client/requests/CreateCheckoutConfigurationsRequest.ts) |
| Whop's processing fee (US card) | about −US$0.84 | 2.7% + US$0.30 (0.54 + 0.30). Likely; from a docs snippet only. (https://docs.whop.com/fees) |
| Seller's balance from the sale | about US$17.56 | Direct charge, so the seller carries Whop's fees. (https://github.com/whopio/skills/blob/main/skills/whop-platforms/references/collect-payments.md) |
| International card | about US$17.26 | Whop adds 1.5% (+0.30). Currency conversion adds another 1% (+0.20), giving about US$17.06. Likely. (https://docs.whop.com/fees) |
| When the seller withdraws | e.g. −US$2.50 | Charged per payout, not per sale (next-day ACH). Unclear. (https://docs.whop.com/fees) |

- The store's current copy, "You get US$18.40 before Whop's processing fee" (20.00 − 1.60), is correct. Keep it.
- At the US$9.00 minimum: the fee is 0.72, Whop takes about 0.54, and the seller keeps about 7.74. Whop's own rounding of its fee is not documented.

**The field and its unit.** Use `application_fee_amount` on the **inline `variant`** of `POST /checkout_configurations`. It is not a top-level field.
- It is a number in **major currency units**: 1.60 means US$1.60. It is a fixed amount per unit, not a percentage.
- It must be positive and below the price.
- It only works on a subaccount that has a parent.
- Whop cannot collect more than what remains of the payment.
- On recurring variants it also applies to renewals.
(https://raw.githubusercontent.com/whopio/whopsdk-typescript/main/src/api/resources/checkoutConfigurations/client/requests/CreateCheckoutConfigurationsRequest.ts)

`POST /variants` has no fee field. The fee can only be set at checkout, payment or invoice time. (https://raw.githubusercontent.com/whopio/whopsdk-typescript/main/src/api/resources/variants/client/requests/CreateVariantsRequest.ts)

**Rounding rule.** The fee is 8% of the price, rounded to the nearest cent. Compute it in whole cents on the server only:

```js
const MIN_PRICE_CENTS = 900;            // US$9.00, never change
function platformFeeCents(priceCents) { // 8%, never change
  if (!Number.isInteger(priceCents) || priceCents < MIN_PRICE_CENTS) throw new Error("PRICE_BELOW_MINIMUM");
  return Math.round(priceCents * 8 / 100);
}
const toMajor = (cents) => Number((cents / 100).toFixed(2)); // 160 -> 1.6
```

- Examples: 9.00 gives 0.72; 9.99 gives 0.80; 20.00 gives 1.60; 49.00 gives 3.92.
- A tie (an exact half cent) cannot happen with whole-cent prices, so every rounding mode gives the same answer.
- Whop's own price floor is 1.00 (https://raw.githubusercontent.com/whopio/whopsdk-typescript/main/src/api/resources/variants/client/requests/CreateVariantsRequest.ts). Our US$9 minimum must be enforced by our server.

**Optional backstop for sales made outside the app (owner decides, see Q4).**
- Call `PATCH /accounts/{platform_biz}/fees` with `{ child_markups: { payments: { percentage: 8, fixed: 0 } } }`. `8` means 8%. This needs the permission `company:update_child_fees`. (https://raw.githubusercontent.com/whopio/whopsdk-typescript/main/src/api/types/AccountFeeMarkups.ts)
- The markup applies only to subaccount payments **without** a checkout application fee, so it never stacks with `application_fee_amount`. A payment never pays 16%.
- It catches sales a seller creates directly inside Whop.
- Change it only if `GET /accounts/{platform_biz}/fees` shows `adjustable: true` and a `maximum` of at least 8.
- Whop still takes its full fee on top of the markup. (https://docs.whop.com/developer/platforms/fee-markups, likely)
- How the markup rounds each payment is unclear.

**Where the 8% shows after a sale.**
- `GET /payments` list items have `application_fee { id, amount, amount_captured, amount_refunded, currency, created_at }`. (https://raw.githubusercontent.com/whopio/whopsdk-typescript/main/src/api/types/PaymentListItem.ts)
- `GET /payments/{id}/fees` shows it as a line with `origin: "application_fee"`. (https://raw.githubusercontent.com/whopio/whopsdk-typescript/main/src/api/types/PaymentFee.ts)
- `GET /financial_activity` has the line types `application_fee` and `platform_markup_fee`. (https://raw.githubusercontent.com/whopio/whopsdk-typescript/main/src/api/resources/financialActivity/client/Client.ts)
- The full Payment object, which is also the `payment.*` webhook payload, has **no** `application_fee` field. Reconcile the 8% from the list endpoint, not the webhook. (https://raw.githubusercontent.com/whopio/whopsdk-typescript/main/src/api/types/PaymentListItem.ts)

**Unclear: is the 8% returned on a refund or dispute?** `amount_refunded` exists on the fee object, but no page states the rule. (https://raw.githubusercontent.com/whopio/whopsdk-typescript/main/src/api/types/PaymentListItem.ts)

**Tax.** New subaccounts start with `tax_remitted_by: "none"`, which means the seller is responsible for tax. (https://github.com/whopio/whopsdk-typescript/blob/main/src/api/types/Account.ts)

## 3. Server endpoints Meet Conroy needs

**Meet Conroy needs a backend first.** The app is a static PWA with no server. The API key must never be in the PWA, so the build needs a small backend (serverless functions are fine) on an https host, plus a database.

**Environment variables (server only):**

| Variable | Purpose |
|---|---|
| `WHOP_API_KEY` | The owner's Account API key |
| `WHOP_ENV` | `sandbox` or `production` |
| `WHOP_PLATFORM_ACCOUNT_ID` | The platform's `biz_` ID, from `GET /accounts/me` |
| `WHOP_WEBHOOK_SECRET_SUBACCOUNTS`, `WHOP_WEBHOOK_SECRET_PLATFORM` | Webhook signing secrets |
| `APP_PUBLIC_URL` | The app's https base URL |

Sandbox and production keys look identical, so store them under separate names. (https://docs.whop.com/developer/guides/sandbox)

**Client setup:**

```js
import { WhopClient, WhopEnvironment } from "@whop/sdk"; // 2.8.1
const whop = new WhopClient({
  token: process.env.WHOP_API_KEY,
  ...(process.env.WHOP_ENV === "sandbox" ? { environment: WhopEnvironment.Sandbox } : {}),
});
```

(https://github.com/whopio/whopsdk-typescript/blob/main/README.md)

Switch environments with `environment`, not `baseUrl`. A `baseUrl` override sends every call to one host, which breaks calls that need the card-vault host. (https://github.com/whopio/whopsdk-typescript/blob/main/src/environments.ts)

**What the database keeps:**
- `users`: our user ID → `whop_account_id` (`biz_`).
- `products`: `price_cents`, `whop_product_id` (`prod_`), `status` (active or paused), the file reference.
- `orders`: `order_id`, buyer, product, `price_cents`, `fee_cents`, `checkout_configuration_id` (`ch_`), `payment_id` (`pay_`), `status`.
- `whop_events`: the webhook event ID, with a unique constraint.

### 3.0 One-time owner setup script (runs on the server, not a public endpoint)

1. `GET /accounts/me` (`whop.accounts.me()`). This returns the key's own `biz_` ID; save it as `WHOP_PLATFORM_ACCOUNT_ID`. (https://github.com/whopio/skills/blob/main/skills/whop-api/references/credentials.md)
2. Check the key's permissions (section 8).
3. `GET /accounts/{biz}/fees`. Read `child_markups.payments` (`adjustable`, `maximum`) and `subaccount_fee_mode`. (https://raw.githubusercontent.com/whopio/whopsdk-typescript/main/src/api/types/AccountSubaccountFeeMode.ts)
4. Create two webhooks with `POST /webhooks` (permission `developer:manage_webhook`):
   - one with `child_resource_events: true` for seller events;
   - one with `child_resource_events: false` for the platform's own events.
   Pin `api_version_date: "2026-11-13-1"` on both. Save each `webhook_secret`; Whop returns it only in the create response. (https://github.com/whopio/whopsdk-typescript/blob/main/src/api/resources/webhooks/client/requests/CreateWebhooksRequest.ts, https://github.com/whopio/whopsdk-typescript/blob/main/src/api/types/Webhook.ts)
   - Why two: per the field docs, `child_resource_events: true` sends events **only** from subaccounts. The need for the second webhook is an inference.
5. Only if the owner chooses (Q4): `PATCH /accounts/{biz}/fees` with the 8% child markup.
6. Only if the owner chooses (Q6, Q9): `PATCH /accounts/{biz}/preferences`.
   - `subaccount_notifications` and `subaccount_team_view_only` need `company:update`.
   - `covers_subaccount_negative_balances` needs `payout:account:update`. Once it is on, only Whop can turn it off.
   (https://github.com/whopio/whopsdk-typescript/blob/main/src/api/resources/accounts/resources/preferences/client/requests/UpdatePreferencesRequest.ts)

### 3.1 `POST /api/whop/seller`: create the seller's Whop sub-account

- **Caller:** a signed-in seller who has agreed to share their details with Whop.
- **Input:** optional `country` (ISO 3166-1 alpha-2) and display name. The email comes from our user record, never from the request.
- **Whop call:** `POST /accounts` (`whop.accounts.create`) with `{ email, title, external_id: <our user id>, metadata: { app_user_id } , country? }` and `Idempotency-Key: seller:<userId>`. Permission: `company:create_child`. (https://github.com/whopio/whopsdk-typescript/blob/main/src/api/resources/accounts/client/requests/CreateAccountsRequest.ts, https://github.com/whopio/whop-mcp-server/blob/main/packages/server/inputs/openapi.json)
- **Output:** `{ whopAccountId: "biz_...", verificationStatus, requiredActions }`.
- **Rules:**
  - If our database already has a `biz_` for this user, return it without calling Whop.
  - The same email plus `external_id` returns the existing account.
  - A different email with the same `external_id` returns 409. Show "contact support" and do not send `reassign_external_id`.
  - Never send `parent_account_id`; it returns 400.
  - `country` defaults to the parent's country. (https://github.com/whopio/whopsdk-typescript/blob/main/src/api/resources/accounts/client/requests/CreateAccountsRequest.ts, https://github.com/whopio/skills/blob/main/skills/whop-platforms/SKILL.md)

### 3.2 `GET /api/whop/seller`: seller status

- **Whop calls:**
  - `GET /accounts/{biz}`, which has `verification`, `capabilities`, `required_actions` and `merchant_of_record`;
  - `GET /verifications?account_id={biz}` (permission `identity:read`).
  (https://github.com/whopio/whopsdk-typescript/blob/main/reference.md)
- **Output:** `{ verificationStatus, canAcceptPayments, canWithdraw, requiredActions[] }`.
- **Verification statuses:** `not_started`, `pending`, `processing`, `action_required`, `manual_review`, `approved`, `rejected`. (https://github.com/whopio/skills/blob/main/skills/whop-platforms/SKILL.md)
- **Required actions** include `accept_payout_terms`, `verify_identity`, `submit_information_request` and `update_payout_method`. (https://registry.npmjs.org/@whop/sdk/-/sdk-2.8.1.tgz)

### 3.3 `POST /api/whop/seller/link`: start or resume verification, or open the payouts portal

- **Input:** `{ purpose: "onboarding" | "payouts" }`.
- **Whop call:** `POST /account_links` (`whop.accountLinks.create`) with `{ account_id, use_case: "account_onboarding" | "payouts_portal", return_url, refresh_url }`.
- **Output:** `{ url, expiresAt }`.
- 2.8.1 has only these two use cases; `cards_portal` exists only on GitHub main. (https://registry.npmjs.org/@whop/sdk)
- **Rules:**
  - Create a new link on every click and never store it.
  - `return_url` and `refresh_url` must be https.
  - Reaching `return_url` does not mean verification succeeded. Re-read 3.2.
  - Use real paths: `${APP_PUBLIC_URL}/whop/onboarding-return`, and a refresh path that calls this endpoint again.
  (https://github.com/whopio/whopsdk-typescript/blob/main/src/api/resources/accountLinks/client/requests/CreateAccountLinksRequest.ts, https://github.com/whopio/skills/blob/main/skills/whop-platforms/SKILL.md)

### 3.4 `POST /api/whop/element-token`: mint tokens for embedded components

- **Input:** `{ set: "kyc" | "dashboard" | "wallet" }`. Never accept scopes from the client.
- **Whop call:** `POST /access_tokens` (`whop.accessTokens.create`) with `{ account_id: <seller biz>, scoped_actions: SCOPES[set], expires_at? }`.
- **Output:** `{ token, expiresAt }`.
- **Lifetime:** 1 hour by default, 3 hours at most.
- **If `scoped_actions` is empty or missing, the token inherits ALL of the key's permissions.** Always send the list. (https://raw.githubusercontent.com/whopio/whopsdk-typescript/main/src/api/resources/accessTokens/client/requests/CreateAccessTokensRequest.ts)

```js
const SCOPES = {
  kyc:       ["identity:read", "identity:write"],
  dashboard: ["payment:basic:read", "payout:account:read", "identity:write"],
  wallet:    ["company:balance:read", "payout:withdraw_funds", "payout:destination:read", "payout:create_destination"],
};
```

- Scope sources: https://github.com/whopio/skills/blob/main/skills/whop-platforms/references/elements.md and https://registry.npmjs.org/@whop/elements/-/elements-1.10.0.tgz.
- The wallet scopes come from the Elements README only.
- Unclear: which permission the parent key needs in order to mint a token for a child account.

### 3.5 `POST /api/whop/products`: create a product with its price

- **Input:** `{ title (max 80 chars), description (max 1,500 chars), priceCents (integer), fileRef }`.
- **Server checks:**
  - Refuse `priceCents < 900` with 422 `PRICE_BELOW_MINIMUM`.
  - Refuse prices that are not whole cents.
  - Refuse sellers who have no `biz_`.
- **Whop call:** `POST /products` with `{ account_id, title, description }`. (https://github.com/whopio/whopsdk-typescript/blob/main/src/api/resources/products/client/requests/CreateProductsRequest.ts)
  - The permission is `access_pass:create` per the OpenAPI copy, or `product:create` per another report. This is unclear, so check both in section 8. (https://github.com/whop/whop-mcp-server/blob/main/packages/server/inputs/openapi.json)
- **Price:** store it in our database only. Do not create a standalone variant, because a variant made with `POST /variants` cannot carry the fee. The price goes to Whop on each checkout (3.7).
- **Output:** `{ productId, whopProductId, priceCents, feeCents, sellerGetsBeforeWhopFeeCents }`.
- **Do not send** `trial_period_days` (the research records a no-free-trials rule) or `global_affiliate_*` in v1.

### 3.6 `PATCH /api/whop/products/:id`, and `POST /api/whop/products/:id/pause` or `/resume`

- **Update text:** `PATCH /products/{id}` with `{ title, description }`.
- **Change price:** update our database only; new checkouts use the new price. Refuse anything under 900 cents.
- **Pause:** set `status = paused` in our database, so 3.7 refuses new checkouts. Also call `POST /products/{id}/unpublish`. **Resume:** call `POST /products/{id}/publish`.
  - The exact buyer-facing effect of unpublish is unclear. Our database flag is the real gate. (https://github.com/whopio/whopsdk-typescript/blob/main/reference.md)
- **Prefer pausing to deleting.** `DELETE /products/{id}` only works when the product has no memberships, entries, reviews or invoices. (https://github.com/whopio/whopsdk-typescript/blob/main/src/api/resources/products/client/requests/CreateProductsRequest.ts)

### 3.7 `POST /api/whop/checkout`: create the checkout link with the 8% fee

- **Input:** `{ productId }`.
- **Server checks:**
  - Load the product.
  - Refuse it if it is paused or priced under 900 cents.
  - Create an order with status `pending`.
  - Compute `feeCents`.
- **Whop call** (permission `checkout_configuration:create`; https://github.com/whopio/whop-mcp-server/blob/main/packages/server/inputs/openapi.json):

```js
const ch = await whop.checkoutConfigurations.create({
  account_id: seller.whopAccountId,             // from our DB, never from the client
  variant: {
    currency: "usd",
    billing_type: "one_time",
    initial_price: toMajor(order.priceCents),       // 20
    application_fee_amount: toMajor(order.feeCents), // 1.6
    product_id: product.whopProductId,
    title: product.title,
  },
  redirect_url: `${process.env.APP_PUBLIC_URL}/whop/return?order=${order.id}`,
  metadata: { order_id: order.id, product_id: product.id },
}, { idempotencyKey: `checkout:${order.id}` });
// ch.id = "ch_...", ch.purchase_url = hosted Whop checkout
```

(https://raw.githubusercontent.com/whopio/whopsdk-typescript/main/src/api/resources/checkoutConfigurations/client/requests/CreateCheckoutConfigurationsRequest.ts, https://raw.githubusercontent.com/whopio/whopsdk-typescript/main/src/api/resources/checkoutConfigurations/client/Client.ts)

- **Output:** `{ orderId, checkoutConfigurationId: "ch_...", purchaseUrl }`.
- **Rules:**
  - `metadata` is copied to payments and memberships; use it to match webhooks.
  - The amount cannot be set from the browser; the plan or configuration defines it. (https://registry.npmjs.org/@whop/elements/-/elements-1.10.0.tgz)
  - v1 sells one-time products only.
  - Optionally delete abandoned configurations with `DELETE /checkout_configurations/{id}`.

### 3.8 `GET /api/whop/orders/:orderId`: order status for the buyer

- **Caller:** the buyer who owns the order.
- **How it works:** read our database, which webhooks update (section 5). If a webhook is late, re-read `GET /payments/{id}`.
- **Output:** `{ status: "pending" | "paid" | "failed" | "refunded" | "disputed", label }`.

### 3.9 `GET /api/whop/sales`: list the seller's sales

- **Whop call:** `GET /payments?account_id={seller biz}&first=50&after={cursor}` (permission `payment:basic:read`). Paging uses `page_info.end_cursor` and `has_next_page`. (https://github.com/whopio/whopsdk-typescript/blob/main/src/core/fetcher/requestWithRetries.ts, https://github.com/whopio/whop-mcp-server/blob/main/packages/server/inputs/openapi.json)
- **Output:** a list of `{ paymentId, status, total, refundedAmount, applicationFee, paidAt, orderId (from metadata) }`, plus `nextCursor`.
- **Money values** are decimal strings in major units, for example `{ amount: "10.00", currency, ... }`. Convert them to cents with string arithmetic, not floats. (https://github.com/whopio/whopsdk-typescript/blob/main/src/environments.ts)
- **Owner-only earnings view:** `GET /api/admin/whop/earnings` calls:
  - `GET /payments?account_id={platform biz}&include_subaccounts=true`;
  - `GET /financial_activity?account_id={platform biz}&line_types=application_fee,platform_markup_fee`.
  (https://raw.githubusercontent.com/whopio/whopsdk-typescript/main/src/api/resources/financialActivity/client/Client.ts)

### 3.10 `POST /api/whop/refunds`: refund a sale

- **Input:** `{ paymentId, amountCents? }`.
- **Server checks:** call `GET /payments/{id}`. Refuse unless:
  - `account_id` equals the caller's `biz_`;
  - the payment is `refundable`;
  - the payment is not disputed.
- **Whop call:** `POST /payments/{id}/refund` with `{ partial_amount?, metadata? }` and `Idempotency-Key: refund:<paymentId>:<clientRequestId>`. Permission: `payment:manage`.
  - Leave out `partial_amount` to refund whatever remains. (https://raw.githubusercontent.com/whopio/whopsdk-typescript/main/src/api/resources/payments/client/Client.ts)
- **Facts:**
  - Whop emails the buyer.
  - A disputed payment cannot be refunded.
  - On a direct charge, the seller's subaccount carries the refund.
  - Whether the 8% comes back is unclear.
  (https://github.com/whopio/skills/blob/main/skills/whop-platforms/references/collect-payments.md)

### 3.11 `POST /api/whop/webhooks/subaccounts` and `POST /api/whop/webhooks/platform`: webhook receivers

- **No user auth.** The signature is the only check. Each path has its own secret.

```js
import { unwrapWebhook, WebhookVerificationError } from "@whop/sdk/helpers";
// rawBody must be the exact request text (e.g. express.text({ type: "*/*" })), never re-serialised JSON
const event = unwrapWebhook(rawBody, { headers: req.headers, key: process.env.WHOP_WEBHOOK_SECRET_SUBACCOUNTS });
```

(https://github.com/whopio/whopsdk-typescript/blob/main/src/helpers/verifyWebhook.ts)

- **The secret:** pass the `ws_...` secret unchanged. Do not base64-decode it or strip the prefix.
- **Do not use the generic library:** plain `new Webhook(secret)` from `standardwebhooks` fails on these secrets.
- **Headers read:** `webhook-id`, `webhook-timestamp`, `webhook-signature`.
- **Handler order:**
  1. Verify the signature. Answer 400 on `WebhookVerificationError`.
  2. Insert the event `id` into `whop_events`. If it is a duplicate, answer 200 and stop.
  3. Queue the work.
  4. Answer 2xx within 5 seconds.
- **Whop's retries:** 12 retries over about 71 hours (likely). (https://github.com/whopio/skills/blob/main/skills/whop-webhooks/SKILL.md)
- **Payload envelope:** `{ id, type, api_version, api_version_date, timestamp, account_id, data }`. Branch on `type`. (https://github.com/whopio/skills/blob/main/skills/whop-webhooks/references/events.md)

## 4. Front-end features to embed, each labelled "by Whop"

**Labelling rule:**
- Every Whop-powered section shows a small text label, for example "Checkout by Whop".
- One shared info sheet explains: "Selling on Meet Conroy runs on Whop. Whop handles checkout, payments, seller verification and payouts, and is the merchant of record. Meet Conroy keeps 8% of each sale."
- Use plain text. Do not copy Whop's logo or styling. Whop's own elements show the Whop wordmark themselves.
- On payable checkouts, the full checkout element prints a terms line naming Whop as merchant of record. (https://raw.githubusercontent.com/whopio/elements/main/packages/elements/CHANGELOG.md)
- If we ever use the individual payment fields instead of the full checkout, the `branding` element ("Powered by Whop", with terms and privacy links) is **required**. Without it the fields never finish loading. (https://raw.githubusercontent.com/whopio/elements/main/packages/elements/CHANGELOG.md)
- Change the current "Connect Whop" copy. The API creates a new Whop subaccount from the seller's email; it does not sign in to an existing Whop account. Use "Set up selling with Whop" instead. Linking an existing Whop business is unknown (Q10).

### 4.1 Features for v1

| Feature (label) | Whop UI used | Fallback | Server endpoint |
|---|---|---|---|
| Set up selling ("Seller account by Whop") | Our own screen over the API. Tell the seller their email and country go to Whop. | — | 3.1 |
| Verify identity ("Verification by Whop") | Embedded `KycElement` via `whop.verifications.create({ accountId, kind: "individual", getToken })`. Events: onStatusChanged, onCompleted, onActionRequired, onLoadFailed. Also the `rfi` element for Whop's follow-up questions. | Hosted page: account link `account_onboarding`, opened as top-level navigation | 3.4 (`kyc`), 3.3 |
| Action needed banner ("by Whop") | Embedded `required-actions` element on `whop.dashboard.create({ accountId, accessToken })` | Our banner built from 3.2 | 3.4 (`dashboard`) |
| Products and prices ("Prices and payments by Whop") | Our own screen over the API. Whop has no product-editor embed. Show the 8% and "You get US$X before Whop's processing fee". Block prices under US$9. | — | 3.5, 3.6 |
| Buy button ("Secure checkout by Whop") | Embedded Elements checkout: `whop.checkout.create({ checkoutConfiguration: "ch_...", returnUrl, onComplete })`, then `.create("checkout", { buyerEmail }).mount("#whop-checkout")`. No token needed. | Hosted page: redirect to `purchase_url`. Always use this in sandbox. | 3.7 |
| Order status ("Paid · confirmed by Whop") | Our own screen, driven by webhooks | — | 3.8 |
| Sales ("Sales by Whop") | Embedded `paymentsTable` and `paymentDetail` elements on the dashboard handle | Our own list over 3.9 | 3.4 (`dashboard`), 3.9 |
| Refund button ("Refund through Whop") | Our own button. `paymentDetail` raises a refund event and our app performs the action. | — | 3.10 |
| Balance and payouts ("Payouts by Whop") | Embedded wallet: `whop.wallet.create({ accountId, accessToken, currency: "usd" })` with the `withdraw` element and the `balances` sub-handle | Hosted page: account link `payouts_portal` | 3.4 (`wallet`), 3.3 |

Sources: https://registry.npmjs.org/@whop/elements/-/elements-1.10.0.tgz, https://github.com/whopio/skills/blob/main/skills/whop-platforms/references/elements.md, https://github.com/whopio/skills/blob/main/skills/whop-payouts/references/payout-portal.md

**Elements setup for the plain-JS PWA:**
- **Loading:**
  - Load `<script src="https://cdn.whop.com/elements/amber/elements.js" data-whop-elements async></script>`.
  - After it loads, call `const whop = window.WhopElements({ locale: "en", skipPixel: true })`.
  - Each element handle is mounted with `.create(name, props).mount(target)` and removed with `.destroy()`.
  - Refresh a token before it expires with `handle.update({ accessToken })`.
  - Keep tokens in memory only, never in localStorage.
  (https://registry.npmjs.org/@whop/elements/-/elements-1.10.0.tgz)
- **Privacy:** by default Elements loads Whop's ads pixel on the host page. Set `skipPixel: true` as the default, or disclose the pixel in our privacy notice. (https://registry.npmjs.org/@whop/elements/-/elements-1.10.0.tgz)
- **Content Security Policy:** the app has none today. If one is added, it needs `frame-src https://cdn.whop.com`, `script-src https://cdn.whop.com` and `connect-src https://api.whop.com`. Add `https://t.whop.tw` only if the pixel is on. Wallet buttons and bank linking need more hosts; `contentSecurityPolicy()` in `@whop/elements` lists them. (https://registry.npmjs.org/@whop/elements/-/elements-1.10.0.tgz)
- **Service worker:** keep `sw.js` returning early for cross-origin requests. Never cache Whop responses or tokens.
- **Return page:**
  - `returnUrl` must be https. Whop redirects the whole tab to it and appends `payment=pay_...` and `status=succeeded|failed|canceled`.
  - Branch on `status`. Never unlock anything from this visit or from `onComplete`; webhooks decide.
  - Point it at a real path such as `/whop/return`, which then routes into the app. Whether Whop keeps a `#hash` route is not documented.
  (https://registry.npmjs.org/@whop/elements/-/elements-1.10.0.tgz)
- **Unclear:** how account links and Elements behave inside an installed iOS standalone PWA, an Android TWA or in-app browsers. **Safe default:** open account links with top-level navigation, not in an iframe, and keep the hosted `purchase_url` fallback behind a config flag (`checkoutMode: "embedded" | "hosted"`).
- **Apple Pay and Google Pay:** the buttons stay hidden until the app's domain is registered with `POST /domains` `{ domain, apple_pay: {} }`. (https://registry.npmjs.org/@whop/elements/-/elements-1.10.0.tgz)

### 4.2 Later phases (the API supports these; we would build our own screens)

| Feature | Whop endpoints | Embed? |
|---|---|---|
| Promo codes | `POST /promo_codes` (`account_id` required), `/activate`, `/deactivate`. The checkout accepts `promoCode`. (https://github.com/whopio/whopsdk-typescript/blob/main/src/api/resources/promoCodes/client/requests/CreatePromoCodesRequest.ts) | No management embed |
| Affiliates | `POST /affiliates` and overrides. Checkout accepts `affiliate_code`. (https://github.com/whopio/whopsdk-typescript/blob/main/reference.md) | No |
| Disputes | `GET /disputes`, `POST /disputes/{id}/submit`, `/accept`, `/upload_evidence` (permission `payment:dispute`). (https://github.com/whopio/whopsdk-typescript/blob/main/reference.md) | No |
| Invoices | `POST /invoices`, `/send`, `/void`. Line items can carry `application_fee_amount`. (https://github.com/whopio/whopsdk-typescript/blob/main/src/api/resources/invoices/client/requests/CreateInvoicesRequest.ts) | No |
| Analytics | `GET /stats/{metric}/time_series` and `GET /payments/summary`. (https://github.com/whopio/whopsdk-typescript/blob/main/reference.md) | Partly: wallet reports and payments table |
| Courses and forums | `experiences`, `courses`, `course_lessons`, `forum_posts`. Buyers open them on Whop. (https://github.com/whopio/skills/blob/main/skills/whop-communities/references/forums-and-courses.md) | No. The label must say "opens on Whop". |
| Chat | `channels` and `messages`. Elements `chat` is new in 1.10.0; whether it accepts our tokens on the web is unclear. (https://github.com/whopio/skills/blob/main/skills/whop-communities/SKILL.md) | Unclear |

**No API found, so these are likely Whop-dashboard-only (unclear):**
- the Files app;
- replying to reviews;
- Discord and Telegram setup;
- changing team roles;
- push notifications without a registered Whop app.
(https://github.com/whopio/whopsdk-typescript/blob/main/reference.md)

## 5. Webhook events and what each changes in the app

Delivery order is not guaranteed. For anything that matters, re-read the resource from the API. There is no `payment.refunded` event and no `payout.completed` event. (https://github.com/whopio/whopsdk-typescript/blob/main/src/api/types/WebhookEvent.ts, https://github.com/whopio/skills/blob/main/skills/whop-webhooks/references/events.md)

| Event | What the app does |
|---|---|
| `payment.succeeded` | Find the order by `data.metadata.order_id` (or by `checkout_configuration_id`). Re-read `GET /payments/{data.id}` and check: `status: "paid"`, `account_id` = the seller's `biz_`, total = the order price, currency `usd`. Then set the order to "Paid · confirmed by Whop", **unlock the buyer's file**, and notify the seller. Fulfil only from this event. (https://github.com/whopio/skills/blob/main/skills/whop-platforms/SKILL.md) |
| `payment.pending` | Order shows "Processing · Whop". The file stays locked. |
| `payment.requires_action` | Order shows "Waiting for buyer (Whop)". The file stays locked. |
| `payment.failed` | Order shows "Payment failed". The file stays locked. |
| `refund.created`, `refund.updated` | Re-read the payment. If `refunded_amount` equals `total`, show "Refunded · by Whop" and stop new downloads (safe default, Q13). For a partial refund, show "Partly refunded" and keep access. |
| `dispute.created`, `dispute.updated` | Order shows "Disputed · Whop". Pause downloads (safe default). Alert the seller and the owner. A disputed payment cannot be refunded. |
| `dispute_alert.created` | Warn the seller early. |
| `identity_profile.updated` | Re-read `GET /verifications?account_id=` and update the seller's badge. This event fires on every change. |
| `identity_profile.approved`, `verification.succeeded` | Show "Verified by Whop" and turn on the payouts UI. |
| `identity_profile.needs_action` | Show "Whop needs more information" and open the KYC or RFI element. |
| `identity_profile.rejected` | Show "Whop could not verify you" with a support link. |
| `account.updated` | Re-read `GET /accounts/{id}` (capabilities, required actions, merchant of record). |
| `payout_account.status_updated`, `payout_method.created` | Refresh the seller's payout status. |
| `payout.created`, `payout.updated`, `payout.reversed` | Update the seller's payout history. Use `payout.updated` with status `completed` to mean "paid out". |
| `account.deleted` | Mark the seller as disconnected and hide their products. |
| `membership.*` | Not needed in v1, because there are no subscriptions. |
| Platform webhook: `financial_activity.funds_available` | Optional: refresh the owner's earnings view. |

Sources for the event list: https://github.com/whopio/whopsdk-typescript/blob/main/src/api/resources/webhooks/client/requests/CreateWebhooksRequest.ts, https://github.com/whopio/whopsdk-typescript/blob/main/reference.md

- Assumed: in a subaccount delivery, the envelope's `account_id` is the seller's `biz_`. This is not confirmed, so use `data.account_id` on payments. (https://github.com/whopio/skills/blob/main/skills/whop-webhooks/references/events.md)
- Payment statuses: `draft`, `open`, `authorized`, `paid`, `pending`, `uncollectible`, `unresolved`, `void`. (https://github.com/whopio/skills/blob/main/skills/whop-webhooks/references/events.md)

## 6. Answers found for the owner, and open questions

### 6.1 Answers found

**Whop's own fees.** All are "likely": they come from docs snippets, not a page we could open.
- Card processing: 2.7% + US$0.30 per successful domestic card payment; +1.5% for international cards; +1% when currency is converted. (https://docs.whop.com/fees)
- ACH: 1.5%, capped at US$5. Crypto: 1.5%. A returned ACH payment costs US$10. (https://docs.whop.com/payments-and-billing/local-payment-methods)
- A dispute costs US$15 plus the disputed amount. (https://docs.whop.com/payments-and-billing/local-payment-methods)
- Some third-party sites mention a separate 3% fee on app-gated sales. Official snippets show none. Unclear. (https://docs.whop.com/fees)
- The exact rates for the owner's account come from `GET /accounts/{biz}/fees`. (https://raw.githubusercontent.com/whopio/whopsdk-typescript/main/src/api/types/AccountSubaccountFeeMode.ts)

**Payout schedule** (likely; https://docs.whop.com/manage-your-business/manage-payouts/payout-methods):
- Sellers withdraw by hand or set automatic withdrawals (daily, weekly or monthly) and keep a minimum balance.
- Standard payouts take up to 5 business days.
- Instant payouts arrive in minutes and can use funds that have not settled yet.
- Payouts go to a bank, PayPal or Venmo, or crypto, in 200+ countries.

**Payout fees** (unclear; https://docs.whop.com/fees):
- next-day ACH US$2.50;
- instant (RTP) 4% + US$2.50 (one source says 4% + US$1);
- wire US$23;
- crypto 5% + US$1;
- Venmo 5% + US$2.50.
`POST /payouts/quotes` returns the exact fee before each payout. (https://raw.githubusercontent.com/whopio/whopsdk-typescript/main/src/api/resources/payouts/client/Client.ts)

**Other answers:**
- Sellers must pass Whop's identity check before any payout. They can take payments without it until they reach US$5,000 (likely). (https://github.com/whopio/skills/blob/main/skills/whop-platforms/SKILL.md)
- Whop is merchant of record and buyers' statements show `WHOP*` (confirmed). (https://github.com/whopio/whopsdk-typescript/blob/main/src/api/types/Account.ts)
- Sellers are responsible for their own tax by default (confirmed). (https://github.com/whopio/whopsdk-typescript/blob/main/src/api/types/Account.ts)

### 6.2 Open questions for the owner

1. **Is Platforms turned on for your Whop account?** It may still be invite-only. The permission check in section 8 answers this: `company:create_child` is either granted or not.
2. **Which key is it?** Is it a production or a sandbox key? Does it belong to the parent account, and does it hold the permissions listed in section 8? Whether the Admin role covers `company:create_child` is not stated.
3. **Please rotate the key you pasted in chat.** It now sits in a chat log in plain text. Create a new key in the Whop dashboard (Developer > Account API Keys) and put it only into the server secret. API keys cannot manage other API keys. (https://github.com/whopio/whopsdk-typescript/blob/main/reference.md)
4. **Sales made outside the app.** Should we also set the 8% child markup, so sales a seller creates inside Whop are covered too? Or should sellers' Whop teams be view-only (`subaccount_team_view_only: true`)? Default: set the markup if it is adjustable and allows 8%.
5. **Refunds and disputes.** Is the 8% returned when a sale is refunded or disputed? This is unknown. We will test it in sandbox; you may want to ask Whop support too.
6. **Negative balances.** Should you cover sellers' negative balances (`covers_subaccount_negative_balances`)? This cannot be undone by you. Default: off. Who carries the loss when it is off is not stated.
7. **Payout fees.** Who pays withdrawal fees: you (`covered_payout_fees`) or the seller? Default: the seller.
8. **Tax.** Keep sellers responsible (`tax_remitted_by: "none"`), or have Whop remit tax (an extra fee applies)? Default: `none`, and tell sellers.
9. **Whop emails.** Keep Whop's emails to sellers (default), or turn them off (`subaccount_notifications: false`) and send our own?
10. **Sellers who already use Whop.** Can an existing Whop business be attached? Does a new subaccount seller get a whop.com login or invite? Both are unknown. The answer decides whether we can send sellers to Whop for dashboard-only tasks.
11. **Countries.** Which seller countries do you want at launch? No official country list was found; sanctioned countries are refused.
12. **Buyer access after a refund or dispute.** After a full refund, should the buyer lose future downloads? While a dispute is open, should downloads pause? Default: yes to both.
13. **Buyers signing in.** Must buyers be signed in to Meet Conroy to buy? Default: yes, so the file is tied to their account.
14. **Whop's ads pixel.** Turn it off (default) or disclose it?
15. **Production domain.** Which domain will the app use in production? It is needed for Apple Pay registration and for https return URLs.
16. **Hosting.** Where should the backend and database live? Any https serverless host works.

## 7. Security rules

1. **The key stays on the server.**
   - It lives in a server environment variable only. Never put it in the PWA, the repo, the service worker cache, logs, or error messages sent to the browser.
   - Keep `.env` files out of git.
   - Do not enable SDK request logging in production.
   - The browser only ever receives scoped, short-lived tokens. (https://github.com/whopio/skills/blob/main/skills/whop-platforms/references/elements.md)
2. **Each seller can only touch their own account.**
   - The server works out the seller's `biz_` from the signed-in session. It never takes `account_id`, product IDs or payment IDs from the client on trust.
   - Before every update, refund or token, check that the resource belongs to that seller.
   - The platform key can reach every subaccount, so this check is the only thing stopping one seller from acting on another's account. (https://github.com/whopio/whopsdk-typescript/blob/main/reference.md)
3. **Token scopes.**
   - Always send a non-empty `scoped_actions` from the server-side allow-list in 3.4.
   - Keep the shortest lifetime (1 hour by default).
   - Issue one token per element set. (https://raw.githubusercontent.com/whopio/whopsdk-typescript/main/src/api/resources/accessTokens/client/requests/CreateAccessTokensRequest.ts)
4. **Money is decided on the server only.** The server sets the price, the 8% fee and the US$9 minimum. Never read amounts from the client. (https://registry.npmjs.org/@whop/elements/-/elements-1.10.0.tgz)
5. **Webhook verification.**
   - Verify every webhook with `unwrapWebhook` on the raw body, and reject failures.
   - The SDK helper does not state a timestamp tolerance. Five minutes is the default of the underlying standardwebhooks library (likely).
   - Unlock files only after re-reading the payment from the API.
   - Never trust `returnUrl` visits or `onComplete`.
   (https://github.com/whopio/whopsdk-typescript/blob/main/src/helpers/verifyWebhook.ts)
6. **Idempotency.**
   - Send an `Idempotency-Key` on every POST that creates something or moves money: accounts, checkout configurations, refunds, payments, transfers, payouts.
   - Build keys from our own IDs, for example `checkout:<orderId>` or `refund:<paymentId>:<requestId>`.
   - Keys last 24 hours.
   - The same key with a different request returns 400 `idempotency_key_mismatch`. A retry while the first call is still running returns 409 (likely). (https://github.com/whopio/skills/blob/main/skills/whop-api/references/requests.md)
   - The SDK retries 408, 429 and 5xx twice and never generates keys itself. (https://github.com/whopio/whopsdk-typescript/blob/main/src/core/fetcher/requestWithRetries.ts)
   - Deduplicate webhooks with a unique constraint on the event `id`.
7. **Rate limits.** Whop allows 600 requests per minute per operation per credential. On 429, back off. (https://docs.whop.com/developer/troubleshooting, likely)
8. **Webhook URLs** must be public https. Whop refuses localhost and private IPs. (https://docs.whop.com/developer/guides/webhooks)

## 8. Testing

**Sandbox.**
- The sandbox is a separate Whop: its own dashboard (sandbox.whop.com), keys, webhooks, secrets and data. API: `https://sandbox-api.whop.com/api/v1`. (https://docs.whop.com/developer/guides/sandbox)
- It supports cards only. (https://raw.githubusercontent.com/whopio/skills/main/skills/whop-checkout/references/testing.md)
- Payouts cannot be tested there.
- Elements has no generally available sandbox yet, so test checkout in sandbox through the hosted `purchase_url`. (https://registry.npmjs.org/@whop/elements/-/elements-1.10.0.tgz)
- Subaccounts can be created in sandbox with a test email and `external_id`. (https://github.com/whopio/skills/blob/main/skills/whop-platforms/SKILL.md)

**Test cards** (any future expiry, any CVC; https://raw.githubusercontent.com/whopio/skills/main/skills/whop-checkout/references/testing.md):

| Card | Result |
|---|---|
| `4242 4242 4242 4242` | Succeeds |
| `4000 0000 0000 0002` | Declined |
| `4000 0000 0000 0341` | Saves, then later charges fail |
| `5385 3083 6013 5181` | 3-D Secure; password `Checkout1!` |

**Check the key's permissions with read-only calls first. Make no POST calls until these pass.**
1. `GET /accounts/me` (`whop.accounts.me()`) against both the production and sandbox hosts. The host that answers tells you the key's environment and its `biz_` ID. (https://github.com/whopio/skills/blob/main/skills/whop-api/references/credentials.md)
2. `whop.permissions.list({ resource_id: "biz_...", actions: "company:create_child,company:update_child_fees,checkout_configuration:create,access_pass:create,product:create,plan:create,payment:basic:read,payment:manage,payment:dispute,developer:manage_webhook,identity:read,identity:write,payout:account:read,company:balance:read,payout:withdraw_funds,payout:destination:read,payout:create_destination" })`. It returns `granted` for each action.
   - The raw HTTP path for this call is unclear; use the SDK method.
   - If `company:create_child` is not granted, Platforms is not enabled for this key. (https://github.com/whopio/skills/blob/main/skills/whop-api/references/credentials.md)
3. `GET /accounts/{biz}/fees`: check the markup's `adjustable` and `maximum`. (https://raw.githubusercontent.com/whopio/whopsdk-typescript/main/src/api/types/AccountFeeMarkups.ts)
4. `GET /accounts?parent_account_id={biz}` (needs `payout:account:read`) shows existing subaccounts. `GET /webhooks` shows existing webhooks. (https://github.com/whopio/whop-mcp-server/blob/main/packages/server/inputs/openapi.json)

**Sandbox test plan:**
1. Run the setup script (3.0) against sandbox.
2. Create a test seller (3.1). Run hosted onboarding (3.3).
3. Create products at US$9.00, US$20.00 and US$8.99. The US$8.99 product must be refused with 422.
4. Buy the US$20.00 product through `purchase_url` with 4242. Then check:
   - `payment.succeeded` arrives on the subaccount webhook;
   - the order shows "Paid · confirmed by Whop" and the file unlocks;
   - `GET /payments` shows `application_fee.amount` = 1.60;
   - `GET /payments/{id}/fees` shows an `application_fee` line.
5. Refund it fully, then do a partial refund on a second sale. Record `application_fee.amount_refunded`; this answers Q5.
6. Use the declined card and check `payment.failed`. Use the 3DS card and check `payment.requires_action`.
7. Test webhooks:
   - send a sample with `POST /webhooks/{id}/test` with `{ event: "payment.succeeded" }`;
   - send a tampered signature with `send-test-event.mjs --tamper` from whopio/skills, and expect rejection;
   - replay a delivery and check it is not processed twice;
   - check results with `GET /webhooks/{id}/deliveries`.
   (https://github.com/whopio/whopsdk-typescript/blob/main/src/api/resources/webhooks/client/Client.ts, https://github.com/whopio/skills/blob/main/skills/whop-webhooks/SKILL.md)
8. Send the same checkout twice with the same Idempotency-Key and confirm only one checkout configuration is created.
9. For local development, expose the webhook URL through a tunnel such as ngrok or Cloudflare Tunnel, because Whop refuses localhost. (https://github.com/whopio/skills/blob/main/skills/whop-webhooks/SKILL.md)

**Production smoke test** (after sandbox passes): use the owner's own test seller and one real US$9.00 sale to check:
- the embedded checkout;
- the KYC element;
- the dashboard and wallet elements;
- a real payout.
These cannot be tested in sandbox. Refund the sale afterwards.
