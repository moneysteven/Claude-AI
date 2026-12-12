// WhopClient: a thin fetch client, one method per operation the server uses (docs/DESIGN.md
// sections 2 and 7.4). Every method builds its JSON body from an allow-list of fields.
//
// - Base URL comes from WHOP_ENV only. There is no base-URL setting, so the key can never be sent
//   anywhere but api.whop.com / sandbox-api.whop.com.
// - Headers on every call: Authorization: Bearer <key>, Api-Version-Date (pinned), Accept, User-Agent;
//   Idempotency-Key on every POST, PATCH and DELETE (a write without one is a programming error).
// - Path parameters are checked against their ID pattern, then encodeURIComponent-ed.
// - Timeouts per attempt: 8 s on user requests, 3 s on the webhook path. Overall deadline.
// - Retries: at most 2 (none on the webhook path), only on network errors, 408, 429, 500, 502, 503, 504.
//   Backoff 300 ms * 3^n with full jitter. Retry-After honoured up to 5 s.
// - Redirects are never followed (a 3xx is an error), so the Authorization header cannot leak.
// - Errors become WhopError { status, type, requestId, operationId }. Whop's message is kept for the
//   (redacting) server log only and never reaches a client.

import { centsToWhopAmount } from "../money.js";
import { UUID_RE, WHOP_ID_RE } from "../validate.js";

export const API_VERSION_DATE = "2026-12-09-3";
export const WHOP_BASE_URLS = Object.freeze({
  production: "https://api.whop.com/api/v1",
  sandbox: "https://sandbox-api.whop.com/api/v1",
});
const USER_AGENT = "meet-conroy-server/1";
const RETRY_STATUSES = new Set([408, 429, 500, 502, 503, 504]);
const MAX_RESPONSE_BYTES = 1024 * 1024;

export class WhopError extends Error {
  constructor({ status, type, requestId, operationId, upstreamMessage, retryAfter, network }) {
    super(`whop_${operationId}_${status || (network ? "network" : "error")}`);
    this.name = "WhopError";
    this.status = status || 0;
    this.type = type || null;
    this.requestId = requestId || null;
    this.operationId = operationId;
    this.upstreamMessage = upstreamMessage || null; // server logs only, after redaction
    this.retryAfter = retryAfter || null;
    this.network = !!network;
  }
}

function checkId(type, value, operationId) {
  if (typeof value !== "string" || !WHOP_ID_RE[type].test(value)) {
    throw new WhopError({ status: 0, type: "invalid_local_id", operationId });
  }
  return encodeURIComponent(value);
}

/** True for https URLs on whop.com or a subdomain of it. */
export function isWhopUrl(value) {
  if (typeof value !== "string" || value.length > 4096) return false;
  try {
    const u = new URL(value);
    return u.protocol === "https:" && !u.username && !u.password && (u.hostname === "whop.com" || u.hostname.endsWith(".whop.com"));
  } catch {
    return false;
  }
}

/** Reads a response body as UTF-8, stopping at 1 MB so an oversized answer cannot exhaust memory. */
async function readCapped(res) {
  if (!res.body) return "";
  const declared = Number(res.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > MAX_RESPONSE_BYTES) {
    await res.body.cancel().catch(() => {});
    throw new Error("response_too_large");
  }
  const reader = res.body.getReader();
  const chunks = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_RESPONSE_BYTES) {
      await reader.cancel().catch(() => {});
      throw new Error("response_too_large");
    }
    chunks.push(value);
  }
  const all = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) {
    all.set(c, off);
    off += c.byteLength;
  }
  return new TextDecoder("utf-8").decode(all);
}

/**
 * Low-level transport. Used by the runtime client below and by the owner's scripts.
 * @param {{ env: string, apiKey: string, fetchFn?: typeof fetch, sleep?: (ms:number)=>Promise<void>,
 *           random?: () => number, now?: () => number }} opts
 */
export function createWhopTransport(opts) {
  const base = WHOP_BASE_URLS[opts.env];
  if (!base) throw new Error("WHOP_ENV must be production or sandbox");
  if (typeof opts.apiKey !== "string" || opts.apiKey.length < 8) throw new Error("WHOP_API_KEY missing");
  const apiKey = opts.apiKey;
  const fetchFn = opts.fetchFn || ((...a) => fetch(...a));
  const sleep = opts.sleep || ((ms) => new Promise((r) => setTimeout(r, ms)));
  const random = opts.random || Math.random;
  const now = opts.now || (() => Date.now());

  /**
   * @param {{ operationId: string, method: "GET"|"POST"|"PATCH"|"DELETE", path: string,
   *           query?: Record<string, string|number|boolean|undefined>, body?: object,
   *           idempotencyKey?: string, path_kind?: "user"|"webhook", deadlineMs?: number }} req
   */
  async function request(req) {
    const { operationId, method, path } = req;
    const write = method !== "GET";
    if (write && (typeof req.idempotencyKey !== "string" || req.idempotencyKey.length < 8 || req.idempotencyKey.length > 255)) {
      throw new Error(`Idempotency-Key required for ${operationId}`);
    }
    const url = new URL(base + path);
    if (url.origin + url.pathname.slice(0, 7) !== new URL(base).origin + "/api/v1") throw new Error("whop path");
    for (const [k, v] of Object.entries(req.query || {})) if (v !== undefined && v !== null) url.searchParams.set(k, String(v));

    const headers = {
      Authorization: `Bearer ${apiKey}`,
      "Api-Version-Date": API_VERSION_DATE,
      Accept: "application/json",
      "User-Agent": USER_AGENT,
    };
    let body;
    if (req.body !== undefined) {
      headers["Content-Type"] = "application/json";
      body = JSON.stringify(req.body);
    }
    if (write) headers["Idempotency-Key"] = req.idempotencyKey;

    const webhookPath = req.path_kind === "webhook";
    const attemptTimeout = webhookPath ? 3000 : 8000;
    const maxRetries = webhookPath ? 0 : 2;
    const started = now();
    const deadline = started + (req.deadlineMs || (webhookPath ? 3500 : 20000));

    for (let attempt = 0; ; attempt++) {
      const remaining = deadline - now();
      let res;
      let networkError = null;
      try {
        res = await fetchFn(url.href, {
          method,
          headers,
          body,
          redirect: "manual",
          signal: AbortSignal.timeout(Math.max(1, Math.min(attemptTimeout, remaining))),
        });
      } catch (err) {
        networkError = err;
      }

      let retryAfterMs = null;
      if (res) {
        if (res.status >= 200 && res.status < 300) {
          let text;
          try {
            text = await readCapped(res);
          } catch {
            throw new WhopError({ status: res.status, type: "unreadable_response", operationId, requestId: res.headers.get("x-request-id") });
          }
          if (!text) return {};
          try {
            return JSON.parse(text);
          } catch {
            throw new WhopError({ status: res.status, type: "invalid_json", operationId, requestId: res.headers.get("x-request-id") });
          }
        }
        const ra = res.headers.get("retry-after");
        if (ra && /^\d{1,6}$/.test(ra)) retryAfterMs = Number(ra) * 1000;
        if (!RETRY_STATUSES.has(res.status) || attempt >= maxRetries) {
          let type = null;
          let upstreamMessage = null;
          try {
            const parsed = JSON.parse(await readCapped(res));
            type = parsed && parsed.error && typeof parsed.error.type === "string" ? parsed.error.type.slice(0, 64) : null;
            // The key is cut out of Whop's text BEFORE it is shortened, so a cut can never leave half a key
            // that the logger's exact-value redaction would then miss.
            upstreamMessage = parsed && parsed.error && typeof parsed.error.message === "string"
              ? parsed.error.message.split(apiKey).join("[REDACTED]").slice(0, 2048)
              : null;
          } catch {
            // ignore unreadable error bodies
          }
          throw new WhopError({
            status: res.status,
            type,
            upstreamMessage,
            operationId,
            requestId: res.headers.get("x-request-id"),
            retryAfter: retryAfterMs ? Math.ceil(retryAfterMs / 1000) : null,
          });
        }
        try {
          await res.body?.cancel();
        } catch {
          // ignore
        }
      } else if (attempt >= maxRetries) {
        throw new WhopError({ status: 0, type: networkError && networkError.name === "TimeoutError" ? "timeout" : "network", operationId, network: true });
      }

      // Back off, honouring Retry-After up to 5 s and the overall deadline.
      if (retryAfterMs !== null && retryAfterMs > 5000) {
        throw new WhopError({ status: res.status, type: "rate_limited", operationId, retryAfter: Math.ceil(retryAfterMs / 1000) });
      }
      const backoff = retryAfterMs !== null ? retryAfterMs : Math.floor(random() * 300 * 3 ** attempt);
      if (now() + backoff >= deadline) {
        throw new WhopError({ status: res ? res.status : 0, type: "deadline", operationId, network: !res });
      }
      await sleep(backoff);
    }
  }

  return { request, baseUrl: base };
}

/**
 * The runtime client: exactly the operations the runtime key is allowed (docs/DESIGN.md section 13).
 * @param {ReturnType<typeof createWhopTransport>} transport
 */
export function createWhopClient(transport) {
  const r = transport.request;
  return {
    /** createAccount: POST /accounts (company:create_child) */
    createAccount({ email, title, externalId, metadata, country }, { idempotencyKey }) {
      const body = { email, title, external_id: externalId, metadata, send_customer_emails: true };
      if (country) body.country = country;
      return r({ operationId: "createAccount", method: "POST", path: "/accounts", body, idempotencyKey });
    },

    /**
     * listAccounts: GET /accounts?external_id= (company:balance:read). Used only to find the subaccount we
     * made for one user (external_id = our user UUID, matched exactly). parent_account_id is never sent: it
     * needs payout:account:read, which the runtime key does not have.
     */
    listAccounts({ externalId, first = 2 }, { pathKind = "user" } = {}) {
      if (typeof externalId !== "string" || !UUID_RE.test(externalId)) throw new WhopError({ status: 0, type: "invalid_local_id", operationId: "listAccounts" });
      return r({ operationId: "listAccounts", method: "GET", path: "/accounts", query: { external_id: externalId, first: Math.min(10, Math.max(1, first)) }, path_kind: pathKind });
    },

    /** retrieveAccount: GET /accounts/{id} (company:balance:read) */
    retrieveAccount(bizId, { pathKind = "user" } = {}) {
      return r({ operationId: "retrieveAccount", method: "GET", path: `/accounts/${checkId("biz", bizId, "retrieveAccount")}`, path_kind: pathKind });
    },

    /** createAccountLink: POST /account_links (API key only) */
    createAccountLink({ accountId, useCase, returnUrl, refreshUrl }, { idempotencyKey }) {
      checkId("biz", accountId, "createAccountLink");
      if (useCase !== "account_onboarding" && useCase !== "payouts_portal") throw new Error("use_case");
      const body = { account_id: accountId, use_case: useCase, return_url: returnUrl, refresh_url: refreshUrl };
      return r({ operationId: "createAccountLink", method: "POST", path: "/account_links", body, idempotencyKey });
    },

    /** createProduct: POST /products (access_pass:create) */
    createProduct({ accountId, title, description }, { idempotencyKey }) {
      checkId("biz", accountId, "createProduct");
      const body = { account_id: accountId, title, description: description || "" };
      return r({ operationId: "createProduct", method: "POST", path: "/products", body, idempotencyKey });
    },

    /** updateProduct: PATCH /products/{id} (access_pass:update). Title and description only. */
    updateProduct(prodId, { title, description }, { idempotencyKey }) {
      const body = {};
      if (title !== undefined) body.title = title;
      if (description !== undefined) body.description = description;
      return r({ operationId: "updateProduct", method: "PATCH", path: `/products/${checkId("prod", prodId, "updateProduct")}`, body, idempotencyKey });
    },

    /**
     * createCheckoutConfiguration: POST /checkout_configurations (checkout_configuration:create).
     * Money arrives in integer cents and is converted to Whop's dollars here, at the boundary.
     */
    createCheckoutConfiguration({ accountId, productId, title, priceCents, feeCents, redirectUrl, metadata }, { idempotencyKey }) {
      checkId("biz", accountId, "createCheckoutConfiguration");
      checkId("prod", productId, "createCheckoutConfiguration");
      if (!(feeCents > 0 && feeCents < priceCents)) throw new Error("fee must be positive and below the price");
      const body = {
        account_id: accountId,
        mode: "payment",
        variant: {
          // Always a NEW hidden one-time plan: Whop's inline variant otherwise "creates or finds" one, and a
          // found plan could be recurring, carry a trial or have another price.
          force_create_new_plan: true,
          currency: "usd",
          billing_type: "one_time",
          initial_price: centsToWhopAmount(priceCents),
          application_fee_amount: centsToWhopAmount(feeCents),
          product_id: productId,
          title,
          visibility: "hidden",
          unlimited_stock: true,
        },
        redirect_url: redirectUrl,
        metadata,
      };
      return r({ operationId: "createCheckoutConfiguration", method: "POST", path: "/checkout_configurations", body, idempotencyKey });
    },

    /** deleteCheckoutConfiguration: DELETE /checkout_configurations/{id} (checkout_configuration:delete) */
    deleteCheckoutConfiguration(chId, { idempotencyKey }) {
      return r({ operationId: "deleteCheckoutConfiguration", method: "DELETE", path: `/checkout_configurations/${checkId("ch", chId, "deleteCheckoutConfiguration")}`, idempotencyKey });
    },

    /** retrievePayment: GET /payments/{id} (payment:basic:read) */
    retrievePayment(payId, { pathKind = "user" } = {}) {
      return r({ operationId: "retrievePayment", method: "GET", path: `/payments/${checkId("pay", payId, "retrievePayment")}`, path_kind: pathKind });
    },

    /** listPayments: GET /payments (payment:basic:read) */
    listPayments({ accountId, query, productId, createdAfter, first = 20 }, { pathKind = "user" } = {}) {
      checkId("biz", accountId, "listPayments");
      if (query !== undefined) checkId("pay", query, "listPayments");
      if (productId !== undefined) checkId("prod", productId, "listPayments");
      return r({
        operationId: "listPayments",
        method: "GET",
        path: "/payments",
        query: { account_id: accountId, query, product_id: productId, created_after: createdAfter, first: Math.min(100, Math.max(1, first)) },
        path_kind: pathKind,
      });
    },

    /** refundPayment: POST /payments/{id}/refund (payment:manage). partialAmountCents omitted = the rest. */
    refundPayment(payId, { partialAmountCents, metadata }, { idempotencyKey, pathKind = "user" }) {
      const body = { metadata };
      if (partialAmountCents !== undefined && partialAmountCents !== null) body.partial_amount = centsToWhopAmount(partialAmountCents);
      return r({ operationId: "refundPayment", method: "POST", path: `/payments/${checkId("pay", payId, "refundPayment")}/refund`, body, idempotencyKey, path_kind: pathKind });
    },
  };
}

/** The scope each runtime operation needs (pinned spec, bearerAuth), for owner alerts on 401/403. */
export const OPERATION_SCOPES = Object.freeze({
  createAccount: "company:create_child",
  retrieveAccount: "company:balance:read",
  listAccounts: "company:balance:read",
  createAccountLink: "(API key only)",
  createProduct: "access_pass:create",
  updateProduct: "access_pass:update",
  createCheckoutConfiguration: "checkout_configuration:create",
  deleteCheckoutConfiguration: "checkout_configuration:delete",
  retrievePayment: "payment:basic:read",
  listPayments: "payment:basic:read",
  refundPayment: "payment:manage",
});
