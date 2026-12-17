# Owner checklist: Whop, hosting and keys

Plain steps for the owner, 12 December 2026, updated 17 December 2026 (your fee is now 3%). The technical detail is
in [../README.md](../README.md), [DESIGN.md](DESIGN.md) and [API.md](API.md).

Payments, checkout, seller verification and payouts are provided by Whop. Meet Conroy keeps 3% of each sale (it was
8% until 17 December 2026), rounded to the nearest cent. The lowest price is US$9.00. Neither rule can be changed
from the app.

Whop also takes its own processing fee, 2.7% + US$0.30 per payment. Whop sets it and can change it. On a
US$9.00 sale the seller gets US$8.73 after your 3%, and about US$8.19 after Whop's fee as well. The app shows sellers
the first figure, worded "before Whop's processing fee".

## Where things stand

- The server is built. All 154 automatic tests pass. A full practice sale (set up a seller, list a US$20 product,
  buy it, unlock the file, refund it) works against a stand-in for Whop.
- **The Whop key saved in this Claude workspace does not work.** Whop answered "Authentication failed" (401). The
  key may be wrong, revoked or a sandbox key, or it may have been saved without the word `Bearer` in front. Whop
  reached no data with it. Step 1.2 below replaces it.
- **Replace the key you pasted in chat.** It sits in a chat log in plain text. Delete it in Whop once the new key
  works (step 1.7).

Never paste a key or secret into a chat, an email or a document. Put it straight into the host's secret store.

---

## 1. In Whop

Do every step in the **sandbox** first (sandbox.whop.com, with sandbox keys). Do it again in production only after
the sandbox test plan passes (step 1.8).

### 1.1 Check that Platforms is on

Meet Conroy gives every seller a Whop **subaccount** under your business. Whop calls this Platforms. It may still be
invite-only.
- After step 1.2, run the read-only check (section 5). If it lists `company:create_child` as missing, Platforms is
  not on for your account.
- If so, ask Whop support (or sales@whop.com) to turn on Platforms (subaccounts) for your business.

### 1.2 Create the server key (production "Account API key")

In the Whop dashboard, open Developer → API keys and create a new key named **Meet Conroy server**. Tick exactly
these 8 permissions and nothing else:

| Permission | What it lets the server do |
|---|---|
| `company:create_child` | Create a seller's Whop subaccount |
| `company:balance:read` | Read a seller's verification status and what Whop still needs from them |
| `access_pass:create` | Create a product on a seller's subaccount |
| `access_pass:update` | Change a product's title or description |
| `checkout_configuration:create` | Create a checkout link with the 3% fee on it |
| `checkout_configuration:delete` | Close old checkout links (on pause, price change and expiry) |
| `payment:basic:read` | Read a payment back from Whop before unlocking a file, and check the 3% arrived |
| `payment:manage` | Let a seller refund their own sale |

- Add `plan:create` **only** if the sandbox refuses to create a checkout link (403).
- **Do not tick** any `payout:*` permission, `payment:charge`, `company:update`, `company:update_child_fees`,
  `company:delete_child`, `company:suspend_child`, `developer:manage_webhook`, `developer:manage_api_key`, any
  `identity:*` or `member:*` permission, or a role such as Owner or Admin. With this list, a leaked server key
  cannot move money out, change fees or change webhooks.
- Copy the key once, straight into the host's secret store as `WHOP_API_KEY` (section 3).

### 1.3 Create a one-time setup key (deleted in step 1.7)

Name it **Meet Conroy setup - delete after use**. Tick only `company:basic:read`, `company:update_child_fees` and
`developer:manage_webhook`. It is never put on the server; the server refuses to start if it sees one. Skip this key
if the Whop dashboard lets you do steps 1.4 to 1.6 yourself.

### 1.4 Note your platform account id

It starts with `biz_`. The read-only check prints it when run with the setup key, or find it in the Whop dashboard.
Save it as `WHOP_PLATFORM_ACCOUNT_ID`.

### 1.5 Set up the webhook

One webhook on your platform account:
- **URL:** `https://<your-project-ref>.supabase.co/functions/v1/whop-webhooks/v1/webhooks/whop`
- **Child resource events:** on (so events from every seller's subaccount arrive)
- **API version:** `2026-12-09-3`
- **Events (19):** `payment.created`, `payment.pending`, `payment.requires_action`, `payment.succeeded`,
  `payment.failed`, `payment.canceled`, `refund.created`, `refund.updated`, `dispute.created`, `dispute.updated`,
  `dispute_alert.created`, `account.updated`, `account.deleted`, `verification.succeeded`,
  `identity_profile.updated`, `identity_profile.approved`, `identity_profile.rejected`,
  `identity_profile.needs_action`, `payout_account.status_updated`

Whop shows the signing secret (`ws_...`) **once**. Put it straight into `WHOP_WEBHOOK_SECRET`. If the dashboard
cannot set these options, the README ("Whop setup", step 2) has the exact command, run once with the setup key.

### 1.6 Set the 3% backstop markup

Every checkout the app makes already carries the 3% fee. The markup also covers any sale a seller makes directly
inside Whop. Whop applies it only to payments that have no app fee, so no sale ever pays 3% twice.
- Set the default subaccount markup for **payments** to **3%, fixed 0**.
- If you already set it to 8% before 17 December 2026, set it again to **3%**.
- Do it only if Whop shows that row as adjustable with a maximum of at least 3%. If not, the app's own 3% still
  applies to every app sale (see question 4).
- The markup is only your 3%. Whop's processing fee (2.7% + US$0.30) is Whop's own and is not set here.
- Do not set the `payment_methods` or `card_regions` rows: they would override it.
- The README ("Whop setup", step 3) has the command if the dashboard cannot do it.

### 1.7 Clean up

- Delete the setup key.
- Delete the key you pasted in chat, and any other old key.
- Run the read-only check again (section 5): it must say `Result: OK`.

### 1.8 Sandbox test plan, then production

Run the 15 checks in [DESIGN.md](DESIGN.md) section 14 in the sandbox (cards only; payouts cannot be tested
there). Then repeat steps 1.2 to 1.7 in production, set `WHOP_ENV=production`, and make one real US$9.00 sale with
your own test seller: open the hosted pages, make one real payout, then refund the sale.

---

## 2. Hosting: Supabase (recommended)

**Why:** one bill and one dashboard for the database, sign-in, private file storage, the server functions, secrets
and the 10-minute job. The starter tier costs nothing while building; the Pro plan is about US$25 a month at launch
(check supabase.com/pricing). The same sign-in will serve the later PIN, passkey and CRM phases.

Steps (each one is spelled out in the README, "Deploy on Supabase"):
1. Create a Supabase project and install the Supabase command-line tool.
2. Authentication: turn on the sign-in method the app uses and use the **asymmetric JWT signing keys**. Keep the
   access-token lifetime at the default **3600 seconds** (the server refuses longer tokens).
3. Database → Extensions: turn on `pg_cron` and `pg_net`.
4. Run `adapters/sql/schema.sql` in the SQL editor. It is safe to run again. If it shows any ERROR, nothing was
   changed: stop and ask before deploying the server.
5. Project Settings → Data API: add `mc_api` to the exposed schemas. **Do not** expose `mc_private`.
6. Set the secrets from section 3 (`supabase secrets set ...`).
7. Deploy the three functions: `api`, `whop-webhooks` and `internal-tick` (README step 7).
8. Schedule the 10-minute job (README step 8). Its secret goes into Supabase Vault, not into the job text.
9. Once, in the sandbox: check which header carries the visitor's real IP (README step 9), then set
   `CLIENT_IP_SOURCE` if needed.
10. Point the app at `https://<project-ref>.supabase.co/functions/v1/api`.

Cloudflare Workers is a supported second choice. It still needs Supabase (or another database and sign-in) behind it.

---

## 3. Environment variables (server only)

Set these in the Supabase secret store (`supabase secrets set NAME=value`). Never in the app, the repo or a chat.
Make every secret you choose yourself with `openssl rand -hex 32`, a different one each time. The server refuses to
start, naming the variable but never its value, if a secret is short, a placeholder, reused, or a test value in
production.

| Name | What to put in it |
|---|---|
| `APP_ORIGIN` | The app's exact https address, e.g. `https://app.example.com` (question 12) |
| `WHOP_ENV` | `sandbox` first, then `production` |
| `WHOP_API_KEY` | The server key from step 1.2 |
| `WHOP_PLATFORM_ACCOUNT_ID` | Your `biz_...` id from step 1.4 |
| `WHOP_WEBHOOK_SECRET` | The `ws_...` secret from step 1.5 |
| `WHOP_WEBHOOK_SECRET_NEXT` | Empty. Only used while changing the webhook secret (section 4) |
| `AUTH_MODE` | `jwks` |
| `AUTH_ISSUER` | `https://<project-ref>.supabase.co/auth/v1` |
| `AUTH_AUDIENCE` | `authenticated` |
| `AUTH_JWKS_URL` | `https://<project-ref>.supabase.co/auth/v1/.well-known/jwks.json` |
| `CRON_SECRET` | `openssl rand -hex 32` (also stored in Vault for the job) |
| `IP_HASH_KEY` | `openssl rand -hex 32` |
| `LOG_LEVEL` | `info` (or leave empty) |
| `CLIENT_IP_SOURCE`, `TRUSTED_PROXY_HOPS` | Leave empty unless the check in section 2, step 9 says otherwise |
| `STORE`, `PRODUCT_FILES_BUCKET`, `BASE_PATH` | Leave empty (the defaults are right on Supabase) |

Do not set `SUPABASE_URL` or `SUPABASE_SERVICE_ROLE_KEY` on Supabase: Supabase fills them in itself. Set them
yourself only on Cloudflare. **Never** set `WHOP_SETUP_API_KEY` or `AUTH_JWT_SECRET` on the server.

---

## 4. Changing (rotating) the Whop key

Do this now (because of the pasted key), and at once whenever a key may have been seen by anyone.
1. In Whop, create a new server key with exactly the 8 permissions in step 1.2.
2. `supabase secrets set WHOP_API_KEY=<new key>`
3. Redeploy the three functions so they pick it up.
4. Run the read-only check (section 5) with the new key. It must say `Result: OK`.
5. Delete the old key in Whop.

**Webhook secret, with no lost events:** put the new secret in `WHOP_WEBHOOK_SECRET_NEXT` and redeploy; change the
secret in Whop; move the new value into `WHOP_WEBHOOK_SECRET`, empty `WHOP_WEBHOOK_SECRET_NEXT`, redeploy.

`CRON_SECRET`, `IP_HASH_KEY` and the Supabase service key: see the README, "Rotate keys and secrets".

---

## 5. Check that the key is right (read-only)

```
npm run whop:check
```

It only reads from Whop and never prints the key. A good result shows:
- `GET /accounts/me -> 403` for the server key. That is expected (it has no `company:basic:read`): set
  `WHOP_PLATFORM_ACCOUNT_ID` and it carries on.
- `missing runtime permissions: none` and `granted but should NOT be on the runtime key: none`.
- With a key that can read fees: `backstop markup: 3%, matches Meet Conroy's fee` (or `not set`). Any other figure,
  such as the old 8%, means step 1.6 needs doing again. So does `backstop fixed markup is set`: the fixed part must
  be 0 (Whop's US$0.30 is Whop's own fee, not yours).
- `Result: OK`.

A `401` means Whop does not accept the key at all: wrong, revoked, or a sandbox key used against production (try
`WHOP_ENV=sandbox npm run whop:check`).

To let Claude run this check in this workspace, save the new key as the network secret for `api.whop.com`, header
`Authorization`, with the prefix `Bearer`.

---

## 6. Open questions

**Your decisions** (the server's default is in brackets):
1. Is Platforms on for your Whop account? (Step 1.1 answers it.)
2. Is the 3% backstop markup allowed on your account? [set it if allowed]
3. Should sellers' Whop teams be view-only, so every sale starts in the app and the US$9 minimum always holds? [no]
4. Cover sellers' negative balances? Once on, only Whop can turn it off. [no]
5. Buyer access after a full refund or a dispute. [a full refund ends downloads; a partial refund keeps them;
   downloads pause during a dispute]
6. Partial refunds of 90% or more are flagged to you. Should access end above some share instead? [flag only]
7. If Whop ever loses a payment message, may the 10-minute job unlock the file when Whop's own records say paid?
   [no: only the signed message unlocks]
8. Whop's emails to sellers and receipts to buyers. [keep both]
9. Who pays withdrawal fees? [the seller]
10. Tax: keep sellers responsible, Whop's default for subaccounts? [yes, and tell sellers]
11. Which seller countries at launch?
12. The production web address of the app (`APP_ORIGIN`) and of the API. Both must be https.
13. Is US$10,000 the right highest price?
14. Supabase as the host? [recommended]
15. Keep Whop's terms and "Powered by Whop" notice visible everywhere? [yes; Whop requires its branding on payment
    forms]

**Things only the sandbox or Whop can answer:**
- Whether Whop gives the 3% back when a sale is refunded or lost in a dispute (sandbox test 9, or ask Whop).
- Whether Whop accepts API version `2026-12-09-3` (sandbox test 2).
- Whether checkout links work without `plan:create` (sandbox test 7).
- Which header Supabase uses for the visitor's real IP (section 2, step 9).
- Whether a buyer who retries after a declined card gets a new Whop payment or a new attempt on the same one (the
  server handles both; sandbox test 14).
- Whether Supabase's gateway lets the browser's pre-check (CORS preflight) through on `api` (if not, redeploy `api`
  with `--no-verify-jwt`; the server still checks every token itself).
- Whether a new seller gets a whop.com login, and whether an existing Whop business can be attached.
- When your 3% becomes available in your Whop balance.
- How Whop's hosted pages behave inside an installed iPhone app or in-app browsers (production smoke test).
