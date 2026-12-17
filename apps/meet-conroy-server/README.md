# Meet Conroy server

The server behind selling in Meet Conroy. It gives every seller a Whop subaccount under the owner's Whop
platform account, keeps their products, creates checkout links with Meet Conroy's 3% platform fee, takes signed
webhooks from Whop, and unlocks a buyer's file only after Whop confirms the payment.

Payments, checkout, identity verification and payouts are provided by Whop. This server never sees a card number
or a bank account.

This folder is separate from the app (`../meet-conroy`) so it can never be shipped with the front end. The app
talks to it over HTTPS with the signed-in person's session token. The Whop key lives only in this server's
environment.

- Design: [docs/DESIGN.md](docs/DESIGN.md). Endpoints: [docs/API.md](docs/API.md).
- Plain JavaScript ES modules, no build step, **zero dependencies** (runtime and dev). It uses only `fetch`,
  WebCrypto and `Request`/`Response`, so the same code runs on Node 20+, Supabase Edge Functions (Deno) and
  Cloudflare Workers.

## Fixed rules

| Rule | Where it is enforced |
|---|---|
| Fee = 3% of the price, rounded half-up to the cent: `floor((cents * 3 + 50) / 100)` (the owner's figure since 17 December 2026; it was 8%) | `src/money.js`, and a Postgres check constraint (`fee_is_3_percent`) |
| Whop's processing fee, 2.7% + US$0.30 per payment, is Whop's own: Whop sets it and can change it. It is never part of our fee, and `sellerGetsBeforeWhopFeeCents` is the price minus our 3% only, "before Whop's processing fee" | `src/money.js` computes only Meet Conroy's 3% |
| Lowest price US$9.00, highest US$10,000.00, USD only, integer cents | `src/money.js`, `src/validate.js`, constraints |
| The app never sends a fee; the server computes it | `src/validate.js` refuses unknown fields, so a fee sent by a client is a 400 |
| A file unlocks only from a verified `payment.succeeded` webhook, after re-reading the payment from Whop | `src/webhooks/handle.js` |
| A seller's Whop account (`biz_...`), products, orders and sales come from our records by the signed-in user id, never from the request | every handler in `src/handlers/` |

A price under US$9.00 gets `422 price_below_minimum` with the message "The lowest price is US$9.00."

## Layout

```
src/                 the app: router, handlers, validation, money, Whop client, webhooks, auth, rate limits, logs,
                     client IP (ip.js)
  http/              body cap, errors, CORS and security headers
  auth/jwt.js        session token check (JWKS: ES256/RS256, or HS256) with WebCrypto
  whop/client.js     Whop REST client: pinned Api-Version-Date, Idempotency-Key on every write, timeouts, retries
  webhooks/          Standard Webhooks signature check, event handling
  handlers/          seller, products, checkouts, orders, sales, refunds, tick, health
adapters/
  store-memory.js    in-memory store (tests and local Node runs only; refused in production and on hosted runtimes)
  store-supabase.js  Postgres store through Supabase's REST RPC
  files-memory.js, files-supabase.js   private file storage with short signed links
  sql/schema.sql     the database: private tables, row-level security, append-only hash-chained audit log
  bootstrap.js       builds the app from environment variables (shared by all hosts)
  node/server.mjs    local Node server on 127.0.0.1:8787
  supabase/          config.toml and three Edge Functions: api, whop-webhooks, internal-tick
  cloudflare/        Worker entry and wrangler.example.toml
scripts/
  whop-readonly-check.mjs   read-only live check of a Whop key (never writes)
  verify-audit.mjs          checks the audit log's hash chain in the database
  sync-supabase.mjs         copies src/ into the Supabase functions folder before a deploy
  dev/extract-openapi-subset.mjs   rebuilds the test fixture from Whop's pinned OpenAPI file
test/                node:test suites, a fake Whop that checks every request against the OpenAPI shapes;
                     security-*.test.js is the security regression suite
scripts/whop-permission-actions.json   every permission name in the pinned spec (for the read-only check)
```

## Run the tests

```
npm test
```

Needs Node 20 or later. No network is used: Whop is replaced by a fake that checks every request's method, path,
`Api-Version-Date`, `Authorization`, `Idempotency-Key` and body against the pinned OpenAPI shapes in
`test/fixtures/whop-openapi-subset.json`. Tests use fake keys such as `test_key_not_real`.

`test/store-postgres.test.js` also runs the real `adapters/sql/schema.sql` on a throwaway local PostgreSQL
(16 or later) when one is installed, and is skipped otherwise.

`test/security-*.test.js` is the security regression suite: every attack found in the review (onboarding races,
stolen or anonymous tokens, forged client IPs, discounted or stale payments, double refunds, leaked or weak
secrets, …) is a test named after its finding, and the SQL store runs the same attacks in
`test/store-postgres.test.js` (`sql.security.*`). See docs/DESIGN.md section 12.

## Run locally

```
cp .env.example .env      # fill in values; .env is git-ignored
npm start                 # http://127.0.0.1:8787
```

For a local run use `WHOP_ENV=sandbox`, `STORE=memory` and a sandbox key. Whop cannot reach `127.0.0.1`, so test
webhooks through a tunnel (for example Cloudflare Tunnel) pointed at `/v1/webhooks/whop`.

## Environment variables

Names only are listed in `.env.example`. Values go in the host's secret store, never in the repo.

| Name | Required | Meaning |
|---|---|---|
| `APP_ORIGIN` | yes | The app's exact https origin, for example `https://app.example.com`. The only origin CORS allows; also the base of every return URL. |
| `BASE_PATH` | no | Path prefix to strip. Leave empty: the Supabase functions set their own. |
| `WHOP_ENV` | yes | `sandbox` or `production`. Chooses `sandbox-api.whop.com` or `api.whop.com`. |
| `WHOP_API_KEY` | yes | The runtime Whop key, with exactly the permissions below. |
| `WHOP_PLATFORM_ACCOUNT_ID` | yes | The owner's platform account id (`biz_...`). Every subaccount's parent is checked against it. |
| `WHOP_WEBHOOK_SECRET` | yes | The webhook's signing secret (`ws_...`), shown once by Whop when the webhook is created. |
| `WHOP_WEBHOOK_SECRET_NEXT` | no | The next signing secret, only while rotating. Must differ from the current one. |
| `AUTH_MODE` | no | `jwks` (default) or `hs256`. |
| `AUTH_ISSUER` | yes | The token issuer. Supabase: `https://<project-ref>.supabase.co/auth/v1` |
| `AUTH_AUDIENCE` | yes | The token audience. Supabase: `authenticated` |
| `AUTH_JWKS_URL` | jwks | Supabase: `https://<project-ref>.supabase.co/auth/v1/.well-known/jwks.json` (same host as the issuer) |
| `AUTH_JWT_SECRET` | hs256 | Only for `hs256`: the shared JWT secret, at least 32 bytes. Prefer `jwks`. |
| `STORE` | no | `supabase` (default) or `memory`. `memory` is refused when `WHOP_ENV=production` and on Supabase and Cloudflare in every environment (isolates share no memory). |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | supabase | Injected automatically inside Supabase Edge Functions. Set them yourself only on Node or Cloudflare. |
| `PRODUCT_FILES_BUCKET` | no | The private Storage bucket. Default `product-files` (created by `schema.sql`). Lower-case letters, digits and `-`. The server checks the bucket is private before it signs any link. |
| `CRON_SECRET` | yes | 32 to 512 characters. Authenticates the 10-minute job. Make one with `openssl rand -hex 32`. |
| `IP_HASH_KEY` | yes | At least 32 characters. Keys the IP hashes used by rate limits and logs. `openssl rand -hex 32`. |
| `LOG_LEVEL` | no | `debug`, `info` (default), `warn` or `error`. `debug` is refused in production. |
| `CLIENT_IP_SOURCE` | no | Where the client IP comes from: `x-forwarded-for` (default; the right-most public entry, which the edge appends), `cf-connecting-ip` or `x-real-ip`. Set it after the check in "Client IP on Supabase" below. Cloudflare always uses `CF-Connecting-IP`. |
| `TRUSTED_PROXY_HOPS` | no | `0` (default) to `5`: how many right-most `X-Forwarded-For` entries your own proxies add in front of the server. |

`WHOP_SETUP_API_KEY` must **never** be set on the server: the server refuses to start if it is.

The server also refuses to start, naming the variable but never its value, when a secret you choose
(`WHOP_WEBHOOK_SECRET`, `AUTH_JWT_SECRET`, `CRON_SECRET`, `IP_HASH_KEY`) is short, a placeholder such as
`change-this...`, or one character repeated; when any two secrets are the same value; and, in production, when a
value looks like a test value (`..._not_real`, `fake`, `test_...`). Make each one with `openssl rand -hex 32`.

Session tokens: the server accepts tokens that live at most one hour (Supabase's default JWT expiry, 3600 seconds;
do not raise it), refuses Supabase anonymous users, and checks on every request that the token's session still
exists and the user is not banned. Payout links, onboarding links and refunds also need MFA or a sign-in within the
last 10 minutes; otherwise the app gets `403 reauth_required` and asks the person to sign in again.

## Whop permissions

### Runtime key (goes on the server)

Create it in Whop under Developer, API keys, named "Meet Conroy server". Tick exactly these and nothing else:

| Permission | Why | Whop operation |
|---|---|---|
| `company:create_child` | Create a seller's subaccount | `createAccount` |
| `company:balance:read` | Read a seller's status, capabilities and required actions; find a seller's own subaccount by `external_id` if Whop reports a conflict | `retrieveAccount`, `listAccounts` |
| `access_pass:create` | Create a product on a seller's subaccount | `createProduct` |
| `access_pass:update` | Change a product's title and description | `updateProduct` |
| `checkout_configuration:create` | Create a checkout link with the 3% fee | `createCheckoutConfiguration` |
| `checkout_configuration:delete` | Close open links on pause and expiry | `deleteCheckoutConfiguration` |
| `payment:basic:read` | Re-read payments, read the fee back, reconcile | `retrievePayment`, `listPayments` |
| `payment:manage` | Refund a seller's own sale | `refundPayment` |

- Onboarding and payout links (`createAccountLink`) need no extra permission.
- Add `plan:create` **only** if the sandbox returns 403 when creating a checkout link.

**Do not tick** on the runtime key: any `payout:*` permission, `payment:charge`, `company:update`,
`company:update_child_fees`, `company:delete_child`, `company:suspend_child`, `developer:manage_webhook`,
`developer:manage_api_key`, any `identity:*` or `member:*` permission, or a role such as Owner or Admin.
`npm run whop:check` asks Whop about every one of the 314 permission names in the pinned spec and reports any
granted permission that is not in the table above.

### Setup key (one-time, never on the server)

Only for the one-time setup below. Name it "Meet Conroy setup - delete after use", tick `company:basic:read`,
`company:update_child_fees` and `developer:manage_webhook`, and delete it as soon as setup is done. Skip it
entirely if the Whop dashboard lets you do the same steps there.

## Deploy on Supabase (recommended host)

Supabase gives Postgres with row-level security, sign-in, private file storage, Edge Functions, secrets and
scheduled jobs in one place. There is a no-cost starter tier while building; the Pro plan is about US$25 a month
when the app goes live (check supabase.com/pricing).

1. **Create the project** in the Supabase dashboard. Install the Supabase CLI and sign in (`supabase login`).
2. **Sign-in.** In Authentication, turn on the sign-in method the app uses, and use the asymmetric JWT signing
   keys (so `AUTH_MODE=jwks` works; `hs256` with the legacy secret is the fallback).
3. **Extensions.** In Database, Extensions, turn on `pg_cron` and `pg_net`.
4. **Database.** Run `adapters/sql/schema.sql` in the SQL editor (or `psql -v ON_ERROR_STOP=1 "<connection string>"
   -f adapters/sql/schema.sql`; without `ON_ERROR_STOP=1`, psql keeps going after an error and still reports
   success). It is safe to run again. It creates the private `mc_private` tables, the `mc_api` functions (callable
   by the service role only), the private `product-files` bucket and the nightly housekeeping jobs. If it shows any
   ERROR, nothing was changed: stop and ask before deploying the server.
5. **Expose the API schema.** In Project Settings, Data API, add `mc_api` to "Exposed schemas". Do **not** expose
   `mc_private`.
6. **Secrets.** Set every required variable from the table above except `SUPABASE_URL`,
   `SUPABASE_SERVICE_ROLE_KEY` and `BASE_PATH` (Supabase injects the first two; the functions set the third):

   ```
   supabase secrets set --project-ref <project-ref> --env-file ./supabase.env
   ```

   Keep `supabase.env` outside the repo (or delete it right after), or set each name with
   `supabase secrets set NAME=value`. (`*.env`, `.env*`, `.envrc` and `.dev.vars*` are git-ignored here as a
   safety net, and a test checks it.)
7. **Copy the code and deploy the three functions:**

   ```
   npm run supabase:sync
   supabase --workdir adapters link --project-ref <project-ref>
   supabase --workdir adapters functions deploy api
   supabase --workdir adapters functions deploy whop-webhooks --no-verify-jwt
   supabase --workdir adapters functions deploy internal-tick --no-verify-jwt
   ```

   - `api` keeps Supabase's gateway token check on; the server checks the token again itself.
   - `whop-webhooks` and `internal-tick` turn the gateway check off because Whop and the scheduler carry their own
     secrets (the webhook signature and `CRON_SECRET`), which the server verifies in constant time. Each of
     those functions serves only its own route.
   - If the browser's CORS preflight is ever refused by the gateway on `api`, redeploy `api` with
     `--no-verify-jwt`: every user route still requires a valid token checked by the server.
8. **The 10-minute job.** In the SQL editor (replace the two placeholders; the secret goes into Vault, not into
   the job's text):

   ```sql
   select vault.create_secret('<CRON_SECRET>', 'mc_cron_secret');

   select cron.schedule('mc-tick', '*/10 * * * *', $$
     select net.http_post(
       url := 'https://<project-ref>.supabase.co/functions/v1/internal-tick/v1/internal/tick',
       headers := jsonb_build_object(
         'Content-Type', 'application/json',
         'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'mc_cron_secret')),
       body := '{}'::jsonb,
       timeout_milliseconds := 30000);
   $$);
   ```

9. **Client IP on Supabase** (sandbox, once). Per-IP limits must key on the address the edge saw, not on
   anything a client can write. Temporarily log the three headers in the `api` function (for example
   `console.log(request.headers.get("x-forwarded-for"), request.headers.get("cf-connecting-ip"), request.headers.get("x-real-ip"))`),
   redeploy, then run:

   ```
   curl -H 'X-Forwarded-For: 1.2.3.4' https://<project-ref>.supabase.co/functions/v1/api/v1/health
   ```

   - `1.2.3.4` first and your real IP last in `x-forwarded-for`: keep the default (`CLIENT_IP_SOURCE` unset).
   - Your real IP alone in `cf-connecting-ip` or `x-real-ip`: set `CLIENT_IP_SOURCE` to that header name.
   - More entries after your real IP that belong to proxies you run: set `TRUSTED_PROXY_HOPS` to their count.

   Then remove the log line and redeploy.
10. **Point the app at the API:** `https://<project-ref>.supabase.co/functions/v1/api` followed by the paths in
   `docs/API.md` (for example `.../functions/v1/api/v1/seller`).
11. **Whop setup** (next section), then `npm run whop:check`, then the sandbox test plan in DESIGN.md section 14
    before switching `WHOP_ENV` to `production`.

## Whop setup (once)

### 1. Platform account id

`npm run whop:check` with a key that has `company:basic:read` prints the platform's `biz_...`. Put it in
`WHOP_PLATFORM_ACCOUNT_ID`.

### 2. The webhook

Register one webhook on the platform account:

- **URL (Supabase):** `https://<project-ref>.supabase.co/functions/v1/whop-webhooks/v1/webhooks/whop`
- **URL (Cloudflare or Node):** `https://<api-host>/v1/webhooks/whop`
- **Child resource events:** on (`child_resource_events: true`), so events from every seller's subaccount arrive.
- **API version:** `2026-12-09-3`
- **Events:** `payment.created`, `payment.pending`, `payment.requires_action`, `payment.succeeded`,
  `payment.failed`, `payment.canceled`, `refund.created`, `refund.updated`, `dispute.created`, `dispute.updated`,
  `dispute_alert.created`, `account.updated`, `account.deleted`, `verification.succeeded`,
  `identity_profile.updated`, `identity_profile.approved`, `identity_profile.rejected`,
  `identity_profile.needs_action`, `payout_account.status_updated`

Whop shows the signing secret once: put it in `WHOP_WEBHOOK_SECRET` right away. If the dashboard cannot set
these options, use the setup key once (it is read from the terminal, so it never lands in shell history):

```
read -rs WHOP_SETUP_API_KEY && export WHOP_SETUP_API_KEY
curl -sS https://api.whop.com/api/v1/webhooks \
  -H "Authorization: Bearer $WHOP_SETUP_API_KEY" -H "Api-Version-Date: 2026-12-09-3" \
  -H "Content-Type: application/json" -H "Idempotency-Key: mc:setup:webhook:v1" \
  -d '{"url":"https://<project-ref>.supabase.co/functions/v1/whop-webhooks/v1/webhooks/whop",
       "title":"Meet Conroy subaccounts","child_resource_events":true,"api_version_date":"2026-12-09-3",
       "events":["payment.created","payment.pending","payment.requires_action","payment.succeeded",
         "payment.failed","payment.canceled","refund.created","refund.updated","dispute.created",
         "dispute.updated","dispute_alert.created","account.updated","account.deleted",
         "verification.succeeded","identity_profile.updated","identity_profile.approved",
         "identity_profile.rejected","identity_profile.needs_action","payout_account.status_updated"]}'
```

(Use `sandbox-api.whop.com` for the sandbox.)

### 3. The 3% backstop

Every checkout the server creates already carries the 3% fee (`application_fee_amount`). As a backstop for sales a
seller makes directly in Whop, set the platform's default subaccount markup for **payments only** to 3%
(percentage 3, fixed 0). Whop applies it only to payments that have no checkout application fee, so no sale pays
twice. Do not set the `payment_methods` or `card_regions` rows: they would override it. If it was set to 8% before
17 December 2026, set it again to 3%.

```
curl -sS -X PATCH https://api.whop.com/api/v1/accounts/<biz_platform>/fees \
  -H "Authorization: Bearer $WHOP_SETUP_API_KEY" -H "Api-Version-Date: 2026-12-09-3" \
  -H "Content-Type: application/json" -H "Idempotency-Key: mc:setup:fees:v2" \
  -d '{"child_markups":{"payments":{"percentage":3,"fixed":0}}}'
```

(The Idempotency-Key is new, so Whop can never answer with a saved reply to the earlier 8% request.)

Whop's own processing fee, 2.7% + US$0.30 per payment, comes off the seller's proceeds as well. Whop sets it and
can change it; this markup does not include it.

Then `npm run whop:check` shows the markup and says whether it matches the 3%, and you **delete the setup key** in
Whop and run `unset WHOP_SETUP_API_KEY`.

## Read-only check

```
npm run whop:check                       # reads WHOP_API_KEY (and WHOP_ENV, WHOP_PLATFORM_ACCOUNT_ID) from .env
WHOP_ENV=sandbox npm run whop:check      # the sandbox host
```

It only sends GET requests (`/accounts/me`, `/permissions`, `/accounts/<biz>/fees`) and prints status codes, the
account id and title, the granted permission names (missing runtime permissions and any that should not be
there: it asks about every permission name Whop defines, in batches if needed), and the fee mode and payments
markup. The markup must be 3% (`FEE_PERCENT`) or not set; any other figure, such as the old 8%, needs attention.
It never prints the key and never writes to Whop. A 403 on
`/accounts/me` is expected for the runtime key (it has no `company:basic:read`): set `WHOP_PLATFORM_ACCOUNT_ID`.
It exits with code 2 when something needs attention.

`npm run audit:verify` checks the audit log's hash chain in the database (read-only; needs `SUPABASE_URL` and
`SUPABASE_SERVICE_ROLE_KEY` in `.env`).

## Rotate keys and secrets

**Whop API key** (do this at once if a key was ever pasted anywhere):
1. In Whop, create a new key with exactly the runtime permissions above.
2. `supabase secrets set WHOP_API_KEY=<new key>` (Cloudflare: `wrangler secret put WHOP_API_KEY`).
3. Redeploy the three functions (step 7 above) so they pick it up.
4. Run `npm run whop:check` with the new key.
5. Delete the old key in Whop.

**Webhook signing secret** (no lost events):
1. Set the new secret in `WHOP_WEBHOOK_SECRET_NEXT` and redeploy. Both secrets are now accepted.
2. Rotate the secret in Whop.
3. Move the new value to `WHOP_WEBHOOK_SECRET`, clear `WHOP_WEBHOOK_SECRET_NEXT`, redeploy.

**`CRON_SECRET`:** set the new value with `supabase secrets set`, redeploy `internal-tick`, then update Vault:
`select vault.update_secret((select id from vault.secrets where name = 'mc_cron_secret'), '<new value>');`

**`IP_HASH_KEY`:** set a new value and redeploy. Rate-limit counters start over.

**Supabase service key:** rotate it in the Supabase dashboard (API keys); functions receive the new one
automatically. On Cloudflare or Node, update `SUPABASE_SERVICE_ROLE_KEY` yourself.

## Cloudflare Workers (second target)

1. Copy `adapters/cloudflare/wrangler.example.toml` to `wrangler.toml` and fill in the name and account.
2. Set each secret with `wrangler secret put <NAME>` (including `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`:
   the store is still the Supabase database).
3. `wrangler deploy`. The Worker's cron (`*/10 * * * *`) runs the job directly; there is no HTTP tick route.
4. Register `https://<worker-host>/v1/webhooks/whop` as the webhook URL.

## Security in short

- The Whop key, webhook secret, service key and cron secret exist only in the host's secret store. Logs redact
  them (also URL-encoded or JSON-escaped, before any cut), and emails, bearer and basic credentials, credential-like
  query values and key-shaped strings; clients get generic errors with a request id and never a stack trace
  (`test/secrets.test.js`, `test/repo.test.js`, `test/security-config.test.js`). Weak, placeholder or reused
  secrets stop the server at start-up.
- Every user route needs a valid session token: signature, expiry (at most one hour), audience, issuer, role and a
  UUID subject are checked with WebCrypto; anonymous users are refused; the session must still exist and the user
  must not be banned; money and permission routes need MFA or a recent sign-in (`test/auth.test.js`,
  `test/security-authz.test.js`).
- Per-IP limits use the address the edge saw (the right-most `X-Forwarded-For` entry, or `CF-Connecting-IP`),
  never an entry a client can write.
- One seller can never read, change, refund or get links for another seller's records: ids are looked up within
  the caller's own records, and anything else is 404 (`test/idor.test.js`).
- Webhooks: Standard Webhooks signature with HMAC-SHA256 checked first (no IP block ever stops a signed delivery),
  constant-time compare, a 5-minute window, stored event ids, and a re-read from Whop before any change. Re-reads are
  ordered by Whop's own clock, so an old one never overwrites a newer refund; a revoked file stays revoked; a
  payment with a promo code or a total below the price never unlocks; a fee below the order's 3% holds the file for
  review (`test/webhook-verify.test.js`, `test/webhook-flow.test.js`, `test/security-payments.test.js`).
- One onboarding request at a time per user, one open refund per sale, and a subaccount is linked only if Whop
  shows it is this user's own.
- Strict CORS for `APP_ORIGIN` only, security headers on every response, a 16 KB JSON body cap, strict input
  validation (https URLs only, ids by pattern, unknown fields refused), and rate limits per user and per IP
  (`test/http.test.js`).
- Idempotency-Key on every Whop write, and on our own seller, product, checkout and refund endpoints.
- An append-only, hash-chained audit log of every money and permission action (`test/store-audit-tick.test.js`).
- The database keeps all tables in a private schema with row-level security forced on; only the service role can
  call the API functions (`test/store-postgres.test.js`).

The app must keep Whop's required "Powered by Whop" branding and its terms visible wherever checkout, verification
or payouts appear.
